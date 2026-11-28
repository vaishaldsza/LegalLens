import json
import os
import time
import traceback
from pathlib import Path
from typing import Any, Dict, List, Optional
from dotenv import load_dotenv

# Load local environment variables from .env
load_dotenv()

from fastapi import FastAPI, Query, File, UploadFile, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from backend.mock import (
    RISKS_METADATA,
    MOCK_NOTICE,
    get_mock_map,
    get_mock_search,
    get_mock_eval,
    get_mock_faithfulness,
)
from backend.contract_parser import (
    extract_text_from_pdf,
    extract_text_from_docx,
    extract_text_from_txt,
    segment_into_clauses,
    analyze_contract_clauses,
    check_ocr_availability,
)
from backend.gemini_service import (
    ask_legal_gemini,
    resolve_gemini_api_key,
    CANDIDATE_MODELS as GEMINI_MODELS,
)
from backend.groq_service import (
    ask_legal_groq,
    resolve_groq_api_key,
    CANDIDATE_MODELS as GROQ_MODELS,
)

app = FastAPI(
    title="LegalLens Backend",
    version="2.3.0",
    description="Steerable Semantic Space for Contract Risk Exploration and Dual-Provider Intelligence (Google & Groq)",
)

# Robust CORS Configuration supporting dev servers and configurable origins
allowed_origins_env = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000",
)
allowed_origins = [orig.strip() for orig in allowed_origins_env.split(",") if orig.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins if "*" not in allowed_origins else ["*"],
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1):(5173|3000|8000).*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

MAX_FILE_SIZE = 25 * 1024 * 1024  # 25 MB max document upload size

STATE = {
    "mode": "mock",
    "mock_reason": None,
    "missing": [],
    "df": None,
    "embeddings": None,
    "directions": None,
    "probes": None,
    "encoder": None,
    "projectors": {},
    "points_2d": {},
    "distortion": {},
}


def compute_distortion(embs, pts_2d):
    import numpy as np
    pts = pts_2d[:, :2] if (pts_2d.ndim == 2 and pts_2d.shape[1] >= 2) else pts_2d
    sims = embs @ embs.T
    np.fill_diagonal(sims, -np.inf)
    nn_high = np.argsort(-sims, axis=1)[:, :10]

    sq = np.sum(pts ** 2, axis=1, keepdims=True)
    d2 = np.maximum(sq + sq.T - 2.0 * (pts @ pts.T), 0.0)
    np.fill_diagonal(d2, np.inf)
    nn_2d = np.argsort(d2, axis=1)[:, :10]

    dists = np.zeros(len(embs), dtype=np.float32)
    for i in range(len(embs)):
        inter = len(set(nn_high[i]) & set(nn_2d[i]))
        dists[i] = 1.0 - inter / (20 - inter)
    return dists


def load_real_artifacts():
    missing = []
    p_map = {
        "clauses.parquet": Path("clauses.parquet"),
        "embeddings.npy": Path("embeddings_all-MiniLM-L6-v2.npy") if Path("embeddings_all-MiniLM-L6-v2.npy").exists() else Path("embeddings.npy"),
        "directions.npy": Path("directions.npy"),
        "results/probes.joblib": Path("results/probes.joblib"),
    }
    for name, path in p_map.items():
        if not path.exists():
            missing.append(name)

    try:
        import numpy as np
        import pandas as pd
        import joblib
        from sklearn.decomposition import PCA
        from sentence_transformers import SentenceTransformer
    except ImportError as e:
        missing.append(f"library:{e.name}")

    if missing:
        reason = f"Missing: {', '.join(missing)}"
        STATE["mode"], STATE["missing"], STATE["mock_reason"] = "mock", missing, reason
        print(f"[LegalLens] Running in mock mode: {reason}")
        return

    try:
        df = pd.read_parquet(p_map["clauses.parquet"])
        test_mask = (df["split"] == "test").values
        test_indices = np.where(test_mask)[0]
        rng = np.random.default_rng(0)
        sampled_indices = rng.choice(test_indices, size=min(2000, len(test_indices)), replace=False)

        sub_df = df.iloc[sampled_indices].reset_index(drop=True)
        embs = np.load(p_map["embeddings.npy"])[sampled_indices]
        directions = np.load(p_map["directions.npy"], allow_pickle=True).item()
        probes = joblib.load(p_map["results/probes.joblib"])

        pca = PCA(n_components=3, random_state=0)
        STATE["projectors"]["pca"] = pca
        pts_pca = pca.fit_transform(embs)
        STATE["points_2d"]["pca"] = pts_pca
        STATE["distortion"]["pca"] = compute_distortion(embs, pts_pca)

        try:
            import umap
            umap_p = umap.UMAP(n_components=3, n_neighbors=15, random_state=0)
            STATE["projectors"]["umap"] = umap_p
            pts_umap = umap_p.fit_transform(embs)
            STATE["points_2d"]["umap"] = pts_umap
            STATE["distortion"]["umap"] = compute_distortion(embs, pts_umap)
        except Exception:
            pass

        STATE["encoder"] = SentenceTransformer("all-MiniLM-L6-v2")
        STATE.update({
            "df": sub_df,
            "embeddings": embs,
            "directions": directions,
            "probes": probes,
            "mode": "real",
            "mock_reason": None,
        })

        # Warm-up: encode query, run steered search, transform query point with projectors
        t_w0 = time.time()
        q_warm = STATE["encoder"].encode("commercial contract termination clause", normalize_embeddings=True)
        first_risk = next(iter(directions.keys())) if directions else "termination"
        v_warm = directions.get(first_risk, np.zeros_like(q_warm))
        q_steered = q_warm + 0.5 * v_warm
        q_steered /= max(float(np.linalg.norm(q_steered)), 1e-12)
        sims = embs @ q_steered
        top_idx = np.argsort(-sims)[:10]
        if len(top_idx) > 0 and probes:
            for p in probes.values():
                _ = p.predict_proba(embs[top_idx[0]].reshape(1, -1))
        for p_name in ["umap", "pca"]:
            if p_name in STATE["projectors"]:
                _ = STATE["projectors"][p_name].transform(q_warm.reshape(1, -1))
                _ = STATE["projectors"][p_name].transform(q_steered.reshape(1, -1))
        t_w1 = time.time()
        print(f"[LegalLens] Real artifacts loaded & warm-up finished in {t_w1 - t_w0:.3f}s")
    except Exception as e:
        traceback.print_exc()
        reason = f"{type(e).__name__}: {str(e)}"
        STATE["mode"], STATE["missing"], STATE["mock_reason"] = "mock", [reason], reason


@app.on_event("startup")
def startup():
    load_real_artifacts()


class SearchRequest(BaseModel):
    query: str
    steer: Dict[str, float] = Field(default_factory=dict)
    k: int = 10
    method: str = "pca"


class LegalAIChatRequest(BaseModel):
    message: str
    history: List[Dict[str, str]] = Field(default_factory=list)
    api_key: Optional[str] = None
    provider: Optional[str] = "google"  # Defaults to google, supports "google" and "groq"
    model: Optional[str] = None
    contract_context: Optional[str] = None


def sanitize_floats(obj):
    import math
    if isinstance(obj, float):
        return None if (math.isnan(obj) or math.isinf(obj)) else obj
    if isinstance(obj, dict):
        return {k: sanitize_floats(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [sanitize_floats(v) for v in obj]
    return obj


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "mode": STATE["mode"],
        "mock_reason": STATE["mock_reason"],
        "missing": STATE["missing"],
        "mock": STATE["mode"] == "mock",
        "mock_notice": MOCK_NOTICE if STATE["mode"] == "mock" else None,
        "ocr_available": check_ocr_availability(),
        "google_configured": bool(resolve_gemini_api_key()),
        "groq_configured": bool(resolve_groq_api_key()),
        "default_chat_provider": "google",
    }


@app.get("/api/risks")
def risks():
    return {
        "risks": RISKS_METADATA,
        "mock": STATE["mode"] == "mock",
        "mock_notice": MOCK_NOTICE if STATE["mode"] == "mock" else None,
    }


@app.get("/api/map")
def get_map(method: str = Query("pca", pattern="^(pca|umap)$")):
    if STATE["mode"] == "mock":
        return get_mock_map(method)

    method_used = method if method in STATE["points_2d"] else "pca"
    method_note = "UMAP unavailable, showing PCA" if (method == "umap" and method_used == "pca") else None
    pts, df = STATE["points_2d"][method_used], STATE["df"]
    dist = STATE["distortion"].get(method_used)
    risk_cols = [r["id"] for r in RISKS_METADATA]
    points = [{
        "id": i,
        "x": round(float(pts[i, 0]), 4),
        "y": round(float(pts[i, 1]), 4),
        "z": round(float(pts[i, 2]), 4) if pts.shape[1] >= 3 else 0.0,
        "contract": str(row["contract"]),
        "snippet": str(row["text"])[:200],
        "labels": {r: int(row[r]) for r in risk_cols if r in row},
        "distortion": round(float(dist[i]), 4) if dist is not None else None,
    } for i, row in df.iterrows()]
    return {
        "points": points,
        "method": method,
        "method_used": method_used,
        "method_note": method_note,
        "mock": False,
        "mock_notice": None,
    }


@app.post("/api/search")
def search(req: SearchRequest):
    if STATE["mode"] == "mock":
        return get_mock_search(req.query, req.steer, req.k, req.method)

    import numpy as np
    encoder, embs, df, directions, probes = (
        STATE["encoder"],
        STATE["embeddings"],
        STATE["df"],
        STATE["directions"],
        STATE["probes"],
    )
    method_used = req.method if req.method in STATE["projectors"] else "pca"
    method_note = "UMAP unavailable, showing PCA" if (req.method == "umap" and method_used == "pca") else None
    proj = STATE["projectors"][method_used]

    q_raw = encoder.encode(req.query, normalize_embeddings=True)
    steer_sum = sum((float(a) * directions[r] for r, a in req.steer.items() if r in directions), np.zeros_like(q_raw))
    total_alpha = sum(abs(float(a)) for a in req.steer.values())
    q_steered = q_raw + steer_sum
    q_steered /= max(float(np.linalg.norm(q_steered)), 1e-12)

    def rank_q(q):
        sims = embs @ q
        idx = np.argsort(-sims)[:req.k]
        return [int(i) for i in idx], sims[idx]

    orig_ids, orig_sims = rank_q(q_raw)
    steer_ids, steer_sims = rank_q(q_steered)

    def build_items(ids, sims, other_ids):
        items = []
        for rank, (cid, score) in enumerate(zip(ids, sims)):
            row, c_emb = df.iloc[cid], embs[cid].reshape(1, -1)
            p_scores = {
                r["id"]: round(float(probes[r["id"]].predict_proba(c_emb)[0, 1]), 4)
                if r["id"] in probes
                else None
                for r in RISKS_METADATA
            }
            items.append({
                "id": cid,
                "text": str(row["text"]),
                "contract": str(row["contract"]),
                "cosine_score": round(float(score), 4),
                "rank": rank + 1,
                "risk_probe_scores": p_scores,
                "rank_change": (other_ids.index(cid) - rank) if cid in other_ids else None,
            })
        return items

    return {
        "original": build_items(orig_ids, orig_sims, steer_ids),
        "steered": build_items(steer_ids, steer_sims, orig_ids),
        "query_point_before": [round(x, 4) for x in proj.transform(q_raw.reshape(1, -1))[0].tolist()],
        "query_point_after": [round(x, 4) for x in proj.transform(q_steered.reshape(1, -1))[0].tolist()],
        "lost": [i for i in orig_ids if i not in steer_ids],
        "gained": [i for i in steer_ids if i not in orig_ids],
        "overlap_at_k": round(len(set(orig_ids) & set(steer_ids)) / max(1, len(set(orig_ids) | set(steer_ids))), 4),
        "warning": "large steering strength, quality may degrade" if total_alpha > 1.5 else None,
        "method_used": method_used,
        "method_note": method_note,
        "mock": False,
        "mock_notice": None,
    }


@app.post("/api/upload")
@app.post("/api/analyze-contract")
async def upload_and_analyze_contract(file: UploadFile = File(...)):
    """
    Contract Upload and Risk Intelligence Analysis Endpoint.
    """
    filename = file.filename or "uploaded_contract"
    ext = Path(filename).suffix.lower()

    if ext not in [".pdf", ".docx", ".doc", ".txt"]:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file format '{ext}'. Supported formats are: PDF (.pdf), Word (.docx, .doc), Text (.txt)",
        )

    file_bytes = await file.read()
    if len(file_bytes) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    if len(file_bytes) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds maximum allowed size of 25 MB ({len(file_bytes) / (1024 * 1024):.1f} MB uploaded).",
        )

    try:
        if ext == ".pdf":
            pages_data, metadata = extract_text_from_pdf(file_bytes)
        elif ext in [".docx", ".doc"]:
            pages_data, metadata = extract_text_from_docx(file_bytes)
        else:
            pages_data, metadata = extract_text_from_txt(file_bytes)
    except ValueError as ve:
        err_str = str(ve)
        if "SCANNED_PDF_NO_OCR" in err_str:
            raise HTTPException(
                status_code=422,
                detail={
                    "error_type": "SCANNED_PDF_NO_OCR",
                    "message": "Scanned document detected with no selectable digital text. Optical Character Recognition (OCR) is unavailable on this host server. Please upload a digital PDF or a Word document with selectable text.",
                    "ocr_available": False,
                },
            )
        raise HTTPException(status_code=422, detail=f"Document parsing error: {err_str}")
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Failed to parse document: {str(e)}")

    try:
        clauses = segment_into_clauses(pages_data)
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Failed to segment clauses: {str(e)}")

    if STATE["mode"] != "real" or STATE["encoder"] is None:
        load_real_artifacts()

    if STATE["mode"] != "real" or STATE["encoder"] is None:
        raise HTTPException(
            status_code=503,
            detail=f"ML Engine is unavailable. Reason: {STATE.get('mock_reason', 'Models not initialized')}",
        )

    try:
        t0 = time.time()
        results = analyze_contract_clauses(
            filename=filename,
            clauses=clauses,
            metadata=metadata,
            encoder=STATE["encoder"],
            directions=STATE["directions"],
            probes=STATE["probes"],
        )
        t_elapsed = round(time.time() - t0, 3)
        results["processing_time_seconds"] = t_elapsed
        results["mock"] = False
        results["mock_notice"] = None
        return sanitize_floats(results)
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"ML analysis error: {str(e)}")


# ─────────────────────────────────────────────────────────────────────────────
# Dual-Provider Legal AI Assistant Endpoints (Google Gemini API & Groq API)
# ─────────────────────────────────────────────────────────────────────────────

@app.get("/api/legal-ai/status")
def get_legal_ai_status(
    api_key: Optional[str] = Query(None),
    provider: Optional[str] = Query("google"),
):
    """
    Returns the operational status of the Legal AI Consultant service
    for both Google Gemini (default) and Groq.
    """
    google_key = resolve_gemini_api_key(provided_key=api_key if provider in ["google", "gemini"] else None)
    groq_key = resolve_groq_api_key(provided_key=api_key if provider == "groq" else None)

    return {
        "status": "ok",
        "default_provider": "google",
        "active_provider": provider if provider in ["google", "groq", "gemini"] else "google",
        "providers": {
            "google": {
                "name": "Google Gemini",
                "has_key": bool(google_key),
                "has_server_key": bool(os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")),
                "default_model": "gemini-3.5-flash",
                "candidate_models": GEMINI_MODELS,
            },
            "groq": {
                "name": "Groq Llama",
                "has_key": bool(groq_key),
                "has_server_key": bool(os.getenv("GROQ_API_KEY")),
                "default_model": "openai/gpt-oss-20b",
                "candidate_models": GROQ_MODELS,
            },
        },
    }


@app.post("/api/legal-ai/chat")
async def legal_ai_chat(
    req: LegalAIChatRequest,
    x_gemini_api_key: Optional[str] = Header(None, alias="X-Gemini-Api-Key"),
    x_groq_api_key: Optional[str] = Header(None, alias="X-Groq-Api-Key"),
):
    """
    Dual-Provider Legal AI Chat Endpoint:
    - Default: Google Gemini API (gemini-2.5-flash)
    - Also supports: Groq API (llama-3.3-70b-versatile)
    """
    provider = (req.provider or "google").lower()

    if provider in ["google", "gemini"]:
        key = resolve_gemini_api_key(provided_key=req.api_key, header_key=x_gemini_api_key)
        if not key:
            raise HTTPException(
                status_code=400,
                detail={
                    "error_type": "GEMINI_API_KEY_REQUIRED",
                    "provider": "google",
                    "message": (
                        "Google Gemini API Key is required. "
                        "Please enter your key in the Legal AI settings or set GEMINI_API_KEY in the .env file."
                    ),
                },
            )

        try:
            response_data = ask_legal_gemini(
                message=req.message,
                history=req.history,
                api_key=key,
                model_name=req.model,
                contract_context=req.contract_context,
            )
            return {
                "status": "ok",
                "provider": "google",
                "reply": response_data["reply"],
                "model": response_data["model"],
            }
        except ValueError as ve:
            raise HTTPException(status_code=400, detail=str(ve))
        except Exception as e:
            traceback.print_exc()
            raise HTTPException(status_code=502, detail=f"Google Gemini API Error: {str(e)}")

    elif provider == "groq":
        key = resolve_groq_api_key(provided_key=req.api_key, header_key=x_groq_api_key)
        if not key:
            raise HTTPException(
                status_code=400,
                detail={
                    "error_type": "GROQ_API_KEY_REQUIRED",
                    "provider": "groq",
                    "message": (
                        "Groq API Key is required. "
                        "Please enter your Groq key in the Legal AI settings or set GROQ_API_KEY in the .env file."
                    ),
                },
            )

        try:
            response_data = ask_legal_groq(
                message=req.message,
                history=req.history,
                api_key=key,
                model_name=req.model,
                contract_context=req.contract_context,
            )
            return {
                "status": "ok",
                "provider": "groq",
                "reply": response_data["reply"],
                "model": response_data["model"],
            }
        except ValueError as ve:
            raise HTTPException(status_code=400, detail=str(ve))
        except Exception as e:
            traceback.print_exc()
            raise HTTPException(status_code=502, detail=f"Groq API Error: {str(e)}")

    else:
        raise HTTPException(
            status_code=400,
            detail=f"Unknown provider '{provider}'. Supported providers are 'google' and 'groq'.",
        )


@app.get("/api/eval")
def get_eval():
    if STATE["mode"] == "mock":
        return get_mock_eval()
    res_dir = Path("results")
    out, missing = {}, []
    for fname in ["metrics.json", "retrieval_metrics.json", "faithfulness_metrics.json", "stsb_metrics.json"]:
        fpath = res_dir / fname
        if fpath.exists():
            with open(fpath, "r") as f:
                out[fname] = json.load(f)
        else:
            missing.append(fname)
    if missing:
        out["note"] = f"Missing files: {', '.join(missing)}"
    out["mock"], out["mock_notice"] = False, None
    return sanitize_floats(out)


@app.get("/api/faithfulness")
def get_faithfulness():
    if STATE["mode"] == "mock":
        return get_mock_faithfulness()
    fpath = Path("results/faithfulness_metrics.json")
    if fpath.exists():
        with open(fpath, "r") as f:
            data = json.load(f)
        data["mock"], data["mock_notice"] = False, None
        return sanitize_floats(data)
    return {"note": "faithfulness_metrics.json not found", "mock": False, "mock_notice": None}


# ─────────────────────────────────────────────────────────────────────────────
# Resurrect 2026 Problem Statement 1: Rapid Knowledge Internalization Endpoints
# ─────────────────────────────────────────────────────────────────────────────

class GroundedAskRequest(BaseModel):
    query: str
    clauses: List[Dict[str, Any]] = Field(default_factory=list)
    provider: Optional[str] = "google"
    api_key: Optional[str] = None
    model: Optional[str] = None


@app.post("/api/knowledge/ask")
def grounded_knowledge_ask(
    req: GroundedAskRequest,
    x_gemini_api_key: Optional[str] = Header(None, alias="X-Gemini-Api-Key"),
    x_groq_api_key: Optional[str] = Header(None, alias="X-Groq-Api-Key"),
):
    """
    Evidence-Based AI Assistant:
    Answers user questions strictly grounded in original contract clauses with exact page references.
    """
    from backend.knowledge_engine import answer_evidence_grounded_question

    provider = (req.provider or "google").lower()
    api_key = req.api_key
    if not api_key:
        if provider in ["google", "gemini"]:
            api_key = resolve_gemini_api_key(header_key=x_gemini_api_key)
        elif provider == "groq":
            api_key = resolve_groq_api_key(header_key=x_groq_api_key)

    try:
        ans = answer_evidence_grounded_question(
            query=req.query,
            clauses=req.clauses,
            encoder=STATE.get("encoder"),
            provider=provider,
            api_key=api_key,
            model=req.model,
        )
        return sanitize_floats(ans)
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Grounded Q&A failed: {str(e)}")


class EvaluationRequest(BaseModel):
    clauses: List[Dict[str, Any]] = Field(default_factory=list)
    obligations: List[Dict[str, Any]] = Field(default_factory=list)
    relationships: Dict[str, Any] = Field(default_factory=dict)


@app.post("/api/knowledge/evaluate")
def evaluate_internalization(req: EvaluationRequest):
    """
    Evaluation framework:
    Returns actual measured ML metrics, published literature baselines,
    and contract-grounded comprehension test suite.
    """
    from backend.knowledge_engine import compute_rapid_internalization_evaluation

    try:
        eval_res = compute_rapid_internalization_evaluation(
            clauses=req.clauses,
            obligations=req.obligations,
            relationships=req.relationships,
        )
        return sanitize_floats(eval_res)
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Evaluation failed: {str(e)}")


class StudyTrialSubmission(BaseModel):
    condition: str = "legallens"  # "legallens" | "conventional_summary" | "raw_document"
    answers: Dict[str, int] = Field(default_factory=dict)
    test_questions: List[Dict[str, Any]] = Field(default_factory=list)
    elapsed_seconds: float = 60.0
    nasa_tlx_input: Dict[str, float] = Field(default_factory=dict)
    participant_id: Optional[str] = None


@app.post("/api/knowledge/study/submit")
def submit_study_trial(sub: StudyTrialSubmission):
    """
    Records an empirical user study trial with auto-graded comprehension,
    decision quality score, exact timer, and NASA-TLX 6-factor assessment.
    """
    from backend.evaluation_protocol import record_study_trial

    try:
        trial = record_study_trial(
            condition=sub.condition,
            answers=sub.answers,
            test_questions=sub.test_questions,
            elapsed_seconds=sub.elapsed_seconds,
            nasa_tlx_input=sub.nasa_tlx_input,
            participant_id=sub.participant_id,
        )
        return sanitize_floats(trial)
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Failed to record study trial: {str(e)}")


@app.get("/api/knowledge/study/aggregates")
def get_study_aggregates():
    """
    Retrieves empirical aggregations across all recorded user study trials.
    """
    from backend.evaluation_protocol import get_aggregate_study_results

    try:
        return sanitize_floats(get_aggregate_study_results())
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Failed to retrieve study aggregates: {str(e)}")


