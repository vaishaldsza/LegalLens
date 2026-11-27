import json, time, traceback
from pathlib import Path
from typing import Dict, List, Optional
from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from backend.mock import RISKS_METADATA, MOCK_NOTICE, get_mock_map, get_mock_search, get_mock_eval, get_mock_faithfulness

app = FastAPI(title="LegalLens Backend", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"],
)

STATE = {
    "mode": "mock", "mock_reason": None, "missing": [], "df": None, "embeddings": None,
    "directions": None, "probes": None, "encoder": None, "projectors": {},
    "points_2d": {}, "distortion": {},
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
        if not path.exists(): missing.append(name)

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
        STATE.update({"df": sub_df, "embeddings": embs, "directions": directions, "probes": probes, "mode": "real", "mock_reason": None})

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
        print(f"[LegalLens] Warm-up finished in {t_w1 - t_w0:.3f}s")
    except Exception as e:
        traceback.print_exc()
        reason = f"{type(e).__name__}: {str(e)}"
        STATE["mode"], STATE["missing"], STATE["mock_reason"] = "mock", [reason], reason


@app.on_event("startup")
def startup(): load_real_artifacts()


class SearchRequest(BaseModel):
    query: str
    steer: Dict[str, float] = Field(default_factory=dict)
    k: int = 10
    method: str = "pca"


@app.get("/api/health")
def health():
    return {
        "status": "ok", "mode": STATE["mode"], "mock_reason": STATE["mock_reason"],
        "missing": STATE["missing"], "mock": STATE["mode"] == "mock",
        "mock_notice": MOCK_NOTICE if STATE["mode"] == "mock" else None,
    }


@app.get("/api/risks")
def risks():
    return {"risks": RISKS_METADATA, "mock": STATE["mode"] == "mock", "mock_notice": MOCK_NOTICE if STATE["mode"] == "mock" else None}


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
        "id": i, "x": round(float(pts[i, 0]), 4), "y": round(float(pts[i, 1]), 4),
        "z": round(float(pts[i, 2]), 4) if pts.shape[1] >= 3 else 0.0,
        "contract": str(row["contract"]), "snippet": str(row["text"])[:200],
        "labels": {r: int(row[r]) for r in risk_cols if r in row},
        "distortion": round(float(dist[i]), 4) if dist is not None else None,
    } for i, row in df.iterrows()]
    return {
        "points": points, "method": method, "method_used": method_used,
        "method_note": method_note, "mock": False, "mock_notice": None,
    }


@app.post("/api/search")
def search(req: SearchRequest):
    if STATE["mode"] == "mock":
        return get_mock_search(req.query, req.steer, req.k, req.method)

    import numpy as np
    encoder, embs, df, directions, probes = STATE["encoder"], STATE["embeddings"], STATE["df"], STATE["directions"], STATE["probes"]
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
            p_scores = {r["id"]: round(float(probes[r["id"]].predict_proba(c_emb)[0, 1]), 4) if r["id"] in probes else None for r in RISKS_METADATA}
            items.append({
                "id": cid, "text": str(row["text"]), "contract": str(row["contract"]),
                "cosine_score": round(float(score), 4), "rank": rank + 1,
                "risk_probe_scores": p_scores, "rank_change": (other_ids.index(cid) - rank) if cid in other_ids else None,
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
        "method_used": method_used, "method_note": method_note,
        "mock": False, "mock_notice": None,
    }


def sanitize_floats(obj):
    import math
    if isinstance(obj, float):
        return None if (math.isnan(obj) or math.isinf(obj)) else obj
    if isinstance(obj, dict):
        return {k: sanitize_floats(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [sanitize_floats(v) for v in obj]
    return obj


@app.get("/api/eval")
def get_eval():
    if STATE["mode"] == "mock": return get_mock_eval()
    res_dir = Path("results")
    out, missing = {}, []
    for fname in ["metrics.json", "retrieval_metrics.json", "faithfulness_metrics.json", "stsb_metrics.json"]:
        fpath = res_dir / fname
        if fpath.exists():
            with open(fpath, "r") as f: out[fname] = json.load(f)
        else: missing.append(fname)
    if missing: out["note"] = f"Missing files: {', '.join(missing)}"
    out["mock"], out["mock_notice"] = False, None
    return sanitize_floats(out)


@app.get("/api/faithfulness")
def get_faithfulness():
    if STATE["mode"] == "mock": return get_mock_faithfulness()
    fpath = Path("results/faithfulness_metrics.json")
    if fpath.exists():
        with open(fpath, "r") as f: data = json.load(f)
        data["mock"], data["mock_notice"] = False, None
        return sanitize_floats(data)
    return {"note": "faithfulness_metrics.json not found", "mock": False, "mock_notice": None}
