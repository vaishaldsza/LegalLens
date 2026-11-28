"""
LegalLens Contract Parser and Risk Intelligence Engine
Handles document ingestion (PDF, DOCX, TXT), page-aware clause segmentation,
vector embedding projection, risk probe scoring, and legal risk synthesis.
"""

import io
import re
import shutil
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import numpy as np

# Metadata for the 5 core legal-risk dimensions
RISKS_METADATA = [
    {
        "id": "auto_renewal",
        "name": "Auto-Renewal",
        "description": "Contracts extending automatically without proactive notice or with strict opt-out windows.",
        "icon": "🔄",
    },
    {
        "id": "termination",
        "name": "Termination",
        "description": "Unilateral convenience termination, punitive termination fees, or burdensome post-termination survival obligations.",
        "icon": "🚪",
    },
    {
        "id": "liability",
        "name": "Liability",
        "description": "Uncapped liabilities, disproportionate indemnity obligations, or disclaimers of consequential loss.",
        "icon": "🛡️",
    },
    {
        "id": "penalty",
        "name": "Penalty",
        "description": "Disproportionate liquidated damages, default interest charges, and punitive financial default clauses.",
        "icon": "⚠️",
    },
    {
        "id": "lock_in",
        "name": "Lock-In",
        "description": "Exclusivity covenants, restrictive non-compete clauses, and burdensome minimum volume/spend commitments.",
        "icon": "🔒",
    },
]

RISK_NAMES = {r["id"]: r["name"] for r in RISKS_METADATA}


def check_ocr_availability() -> bool:
    """Checks whether Tesseract OCR is installed and available in the system PATH."""
    return shutil.which("tesseract") is not None


def extract_text_from_pdf(file_bytes: bytes) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    """
    Extracts text page-by-page from a PDF document using PyMuPDF (fitz) with fallback.
    Detects scanned PDFs and handles or reports OCR availability.
    """
    pages_data = []
    ocr_applied = False
    ocr_available = check_ocr_availability()

    try:
        import pymupdf as fitz
    except ImportError:
        import fitz  # Fallback to fitz

    doc = fitz.open(stream=file_bytes, filetype="pdf")
    total_pages = len(doc)
    total_chars = 0

    for page_idx in range(total_pages):
        page = doc[page_idx]
        text = page.get_text("text") or ""
        total_chars += len(text.strip())
        pages_data.append({
            "page": page_idx + 1,
            "text": text,
            "char_count": len(text.strip()),
        })

    # Check for scanned PDF (< 50 characters across entire document)
    if total_chars < 50 and total_pages > 0:
        if ocr_available:
            try:
                import pytesseract
                from PIL import Image

                ocr_pages = []
                for page_idx in range(total_pages):
                    page = doc[page_idx]
                    pix = page.get_pixmap(dpi=150)
                    img = Image.open(io.BytesIO(pix.tobytes("png")))
                    ocr_text = pytesseract.image_to_string(img)
                    ocr_pages.append({
                        "page": page_idx + 1,
                        "text": ocr_text,
                        "char_count": len(ocr_text.strip()),
                    })
                pages_data = ocr_pages
                ocr_applied = True
            except Exception as e:
                raise ValueError(
                    f"Scanned PDF detected, but OCR processing failed: {str(e)}"
                )
        else:
            raise ValueError(
                "SCANNED_PDF_NO_OCR: Scanned PDF detected with no selectable digital text. "
                "Optical Character Recognition (OCR) engine (Tesseract) is unavailable on the server host. "
                "Please upload a digitally formatted PDF or a DOCX document."
            )

    doc.close()
    metadata = {
        "file_type": "pdf",
        "total_pages": total_pages,
        "total_chars": total_chars,
        "ocr_applied": ocr_applied,
        "ocr_available": ocr_available,
    }
    return pages_data, metadata


def extract_text_from_docx(file_bytes: bytes) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    """
    Extracts text from a DOCX document using python-docx.
    Structures paragraphs and tables with estimated page numbers.
    """
    import docx

    doc = docx.Document(io.BytesIO(file_bytes))
    paragraphs = []
    
    # Extract body paragraphs
    for p in doc.paragraphs:
        t = p.text.strip()
        if t:
            paragraphs.append(t)
            
    # Extract text from tables
    for table in doc.tables:
        for row in table.rows:
            row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
            if row_text:
                paragraphs.append(row_text)

    # Approximate page breaks (~350 words or 2200 characters per page)
    pages_data = []
    current_page = 1
    current_page_text = []
    current_char_count = 0

    for p in paragraphs:
        current_page_text.append(p)
        current_char_count += len(p)
        if current_char_count >= 2200:
            pages_data.append({
                "page": current_page,
                "text": "\n\n".join(current_page_text),
                "char_count": current_char_count,
            })
            current_page += 1
            current_page_text = []
            current_char_count = 0

    if current_page_text:
        pages_data.append({
            "page": current_page,
            "text": "\n\n".join(current_page_text),
            "char_count": current_char_count,
        })

    metadata = {
        "file_type": "docx",
        "total_pages": len(pages_data),
        "total_chars": sum(p["char_count"] for p in pages_data),
        "ocr_applied": False,
        "ocr_available": check_ocr_availability(),
    }
    return pages_data, metadata


def extract_text_from_txt(file_bytes: bytes) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    """Extracts text from plain text file."""
    try:
        text = file_bytes.decode("utf-8")
    except UnicodeDecodeError:
        text = file_bytes.decode("latin-1")

    pages_data = [{
        "page": 1,
        "text": text,
        "char_count": len(text.strip()),
    }]
    metadata = {
        "file_type": "txt",
        "total_pages": 1,
        "total_chars": len(text.strip()),
        "ocr_applied": False,
        "ocr_available": check_ocr_availability(),
    }
    return pages_data, metadata


def chunk_long_clause(text: str, max_chars: int = 1000) -> List[str]:
    """
    Subdivides long clauses (>1000 chars) at natural sentence boundaries (. , ; , :)
    preserving contract meaning without arbitrary truncation.
    """
    if len(text) <= max_chars:
        return [text]

    chunks = []
    cur, n = 0, len(text)
    while cur < n:
        rem = n - cur
        if rem <= max_chars:
            if rem < 40 and chunks:
                chunks[-1] = chunks[-1] + " " + text[cur:]
            else:
                chunks.append(text[cur:])
            break

        window = text[cur : cur + max_chars]
        idx_dot = window.rfind(". ")
        idx_semi = window.rfind("; ")
        idx_colon = window.rfind(":\n")
        best_idx = max(idx_dot, idx_semi, idx_colon)
        if best_idx != -1 and (best_idx + 2) >= 40:
            cut = cur + best_idx + 2
        else:
            cut = cur + max_chars

        chunks.append(text[cur:cut].strip())
        cur = cut

    return [c for c in chunks if len(c.strip()) >= 30]


def segment_into_clauses(pages_data: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Segments document page text into meaningful contractual clauses.
    Preserves exact page references and indices.
    """
    clauses = []
    clause_id = 0

    # Pattern to identify headings or numbered sections
    # e.g., "1.1", "Section 2", "Article IV", "(a)", "12."
    section_pattern = re.compile(
        r"(?=(?:^|\n\s*)(?:(?:Section|ARTICLE|Clause)\s+\d+[\.\d]*|\d+[\.\)]\s+[A-Z]|\([a-z0-9]+\)\s+[A-Z]))",
        re.IGNORECASE,
    )

    for page_item in pages_data:
        page_num = page_item["page"]
        raw_text = page_item["text"]

        # Split on double newlines or numbered sections
        raw_paragraphs = [p.strip() for p in re.split(r"\n\s*\n", raw_text) if p.strip()]

        for para in raw_paragraphs:
            # Further split if numbered sub-clauses are bundled together
            sub_sections = section_pattern.split(para) if len(para) > 400 else [para]
            for sec in sub_sections:
                sec_clean = re.sub(r"\s+", " ", sec).strip()
                if len(sec_clean) < 35:
                    continue

                if len(sec_clean) > 1000:
                    for chunk in chunk_long_clause(sec_clean):
                        clauses.append({
                            "id": clause_id,
                            "clause_index": clause_id + 1,
                            "page": page_num,
                            "text": chunk,
                            "snippet": chunk[:200] + ("..." if len(chunk) > 200 else ""),
                            "char_count": len(chunk),
                        })
                        clause_id += 1
                else:
                    clauses.append({
                        "id": clause_id,
                        "clause_index": clause_id + 1,
                        "page": page_num,
                        "text": sec_clean,
                        "snippet": sec_clean[:200] + ("..." if len(sec_clean) > 200 else ""),
                        "char_count": len(sec_clean),
                    })
                    clause_id += 1

    return clauses


def generate_clause_explanation(dominant_risk: str, score: float, text: str) -> str:
    """
    Generates a concise, informative plain-English risk explanation
    describing the identified legal trap or risk marker.
    """
    lower = text.lower()
    if dominant_risk == "auto_renewal":
        if "notice" in lower or "day" in lower:
            return "Specifies automatic renewal conditions tied to a restrictive advance notice window."
        return "Contract contains automatic term rollover or perpetual extension language."
    elif dominant_risk == "termination":
        if "convenience" in lower or "sole discretion" in lower:
            return "Unilateral termination for convenience clause without reciprocal rights."
        if "surviv" in lower:
            return "Imposes burdensome ongoing survival obligations following contract termination."
        return "Defines restrictive termination conditions or post-termination liabilities."
    elif dominant_risk == "liability":
        if "uncapped" in lower or "unlimited" in lower or "notwithstanding" in lower:
            return "Potential uncapped liability or broad indemnification carve-out detected."
        if "consequential" in lower or "indirect" in lower or "punitive" in lower:
            return "Exclusion or redistribution of consequential, indirect, or incidental damages."
        return "Defines liability limitations, indemnity covenants, or damage disclaimer caps."
    elif dominant_risk == "penalty":
        if "liquidated" in lower:
            return "Explicit liquidated damages provision; assess proportionality under governing contract law."
        return "Stipulates financial default penalties or forfeiture charges upon breach."
    elif dominant_risk == "lock_in":
        if "exclusiv" in lower:
            return "Exclusivity restriction preventing engagement with competing vendors or partners."
        if "non-compete" in lower or "not compete" in lower:
            return "Restrictive covenant limiting business, trade, or professional mobility."
        return "Imposes minimum purchase/spend commitments or restrictive vendor lock-in terms."
    return "Standard contractual provision with moderate semantic risk indicators."


def analyze_contract_clauses(
    filename: str,
    clauses: List[Dict[str, Any]],
    metadata: Dict[str, Any],
    encoder: Any,
    directions: Dict[str, np.ndarray],
    probes: Dict[str, Any],
    projectors: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Executes the real ML intelligence pipeline on extracted contract clauses:
    - Encodes clauses with Sentence Transformer (all-MiniLM-L6-v2)
    - Evaluates 5 independent logistic regression risk probes
    - Projects embeddings along learned steering directions
    - Computes overall document risk profile and calibrated health score
    """
    if not clauses:
        return {
            "document_name": filename,
            "metadata": metadata,
            "overall_summary": {
                "health_score": 100,
                "risk_label": "No Text Found",
                "total_clauses": 0,
                "high_risk_clauses": 0,
                "dominant_risk": None,
                "executive_summary": "No readable contract text could be extracted from this document.",
            },
            "risk_categories": [],
            "clauses": [],
            "disclaimer": "No clauses extracted.",
        }

    texts = [c["text"] for c in clauses]
    # Sentence Transformer embedding (projected to unit hypersphere)
    embs = encoder.encode(texts, normalize_embeddings=True, show_progress_bar=False)

    points_2d = {}
    if projectors:
        for p_name, proj in projectors.items():
            try:
                points_2d[p_name] = proj.transform(embs)
            except Exception:
                pass

    risk_keys = [r["id"] for r in RISKS_METADATA]
    clause_results = []
    category_clause_map = {r: [] for r in risk_keys}

    for idx, c in enumerate(clauses):
        c_emb = embs[idx].reshape(1, -1)
        probe_scores = {}
        steering_alignments = {}

        for r in risk_keys:
            # Independent risk probe probability: P(Y_r = 1 | e)
            if r in probes:
                p_prob = float(probes[r].predict_proba(c_emb)[0, 1])
            else:
                p_prob = 0.0
            probe_scores[r] = round(p_prob, 4)

            # Steering vector alignment: cosine projection e . v_r
            if r in directions:
                align = float(embs[idx] @ directions[r])
            else:
                align = 0.0
            steering_alignments[r] = round(align, 4)

        # Dominant risk for this clause
        max_risk = max(probe_scores, key=probe_scores.get)
        max_score = probe_scores[max_risk]
        is_triggered = max_score >= 0.50
        is_moderate = 0.28 <= max_score < 0.50

        if is_triggered:
            severity = "High Risk"
        elif is_moderate:
            severity = "Moderate"
        else:
            severity = "Low"

        explanation = generate_clause_explanation(max_risk, max_score, c["text"])

        # Projection coordinates for 2D/3D semantic map
        pts_coords = {}
        for p_name, pts in points_2d.items():
            if idx < len(pts):
                pts_coords[p_name] = {
                    "x": round(float(pts[idx, 0]), 4),
                    "y": round(float(pts[idx, 1]), 4),
                    "z": round(float(pts[idx, 2]), 4) if pts.shape[1] >= 3 else 0.0,
                }

        clause_item = {
            "id": c["id"],
            "clause_index": c["clause_index"],
            "page": c["page"],
            "text": c["text"],
            "snippet": c["snippet"],
            "char_count": c["char_count"],
            "probe_scores": probe_scores,
            "steering_alignments": steering_alignments,
            "coordinates": pts_coords,
            "dominant_risk": max_risk if (is_triggered or is_moderate) else None,
            "dominant_risk_name": RISK_NAMES.get(max_risk) if (is_triggered or is_moderate) else "Standard Term",
            "max_score": round(max_score, 4),
            "severity": severity,
            "explanation": explanation,
        }
        clause_results.append(clause_item)

        # Track top clauses for each category
        for r in risk_keys:
            if probe_scores[r] >= 0.28:
                category_clause_map[r].append({
                    "clause_id": c["id"],
                    "clause_index": c["clause_index"],
                    "page": c["page"],
                    "score": probe_scores[r],
                    "text": c["text"],
                    "snippet": c["snippet"],
                    "explanation": generate_clause_explanation(r, probe_scores[r], c["text"]),
                })

    # Build Category Summaries
    category_summaries = []
    total_triggered_count = 0
    total_moderate_count = 0

    for r_meta in RISKS_METADATA:
        r_id = r_meta["id"]
        all_scores = [c["probe_scores"][r_id] for c in clause_results]
        max_s = max(all_scores) if all_scores else 0.0
        avg_s = sum(all_scores) / len(all_scores) if all_scores else 0.0

        flagged_clauses = category_clause_map[r_id]
        flagged_clauses.sort(key=lambda x: x["score"], reverse=True)
        triggered_clauses = [fc for fc in flagged_clauses if fc["score"] >= 0.50]
        moderate_clauses = [fc for fc in flagged_clauses if 0.28 <= fc["score"] < 0.50]

        total_triggered_count += len(triggered_clauses)
        total_moderate_count += len(moderate_clauses)

        if max_s >= 0.65 or len(triggered_clauses) >= 2:
            cat_level = "High Risk"
        elif max_s >= 0.35 or len(moderate_clauses) >= 1:
            cat_level = "Moderate Risk"
        else:
            cat_level = "Low Risk"

        category_summaries.append({
            "id": r_id,
            "name": r_meta["name"],
            "description": r_meta["description"],
            "icon": r_meta["icon"],
            "risk_level": cat_level,
            "max_score": round(max_s, 4),
            "avg_score": round(avg_s, 4),
            "high_risk_count": len(triggered_clauses),
            "moderate_count": len(moderate_clauses),
            "top_clauses": flagged_clauses[:3],
        })

    # Sort categories by max_score descending
    category_summaries.sort(key=lambda x: x["max_score"], reverse=True)

    # Calibrated Document Health Score Calculation (0-100)
    # Deduct penalty based strictly on empirical probe activations
    penalty = 0.0
    for cat in category_summaries:
        penalty += cat["max_score"] * 14.0
        penalty += min(cat["high_risk_count"] * 5.0, 15.0)
        penalty += min(cat["moderate_count"] * 1.5, 6.0)

    health_score = max(8, min(98, round(100.0 - penalty)))

    if health_score < 55:
        overall_label = "High Risk"
    elif health_score < 75:
        overall_label = "Moderate Risk"
    else:
        overall_label = "Low Risk"

    dominant_category = category_summaries[0]["name"] if category_summaries and category_summaries[0]["max_score"] >= 0.35 else "None (Balanced Contract)"

    # Executive Summary Text
    high_cats = [c["name"] for c in category_summaries if c["risk_level"] == "High Risk"]
    mod_cats = [c["name"] for c in category_summaries if c["risk_level"] == "Moderate Risk"]

    exec_parts = [
        f"Analyzed {len(clauses)} clauses across {metadata.get('total_pages', 1)} page(s) in '{filename}'.",
    ]
    if high_cats:
        exec_parts.append(f"Identified {total_triggered_count} critical clause(s) showing strong alignment with: {', '.join(high_cats)}.")
    if mod_cats:
        exec_parts.append(f"Moderate risk exposure noted in: {', '.join(mod_cats)}.")
    if not high_cats and not mod_cats:
        exec_parts.append("Contract terms exhibit low overall semantic risk profile across all evaluated dimensions.")

    executive_summary = " ".join(exec_parts)

    disclaimer = (
        "LegalLens Model Prediction Disclaimer: The risk classifications, probe scores, and steering projections "
        "presented above are generated by independent statistical classifiers trained on the CUAD legal dataset "
        "using 'all-MiniLM-L6-v2' sentence embeddings. They serve as an exploratory semantic intelligence tool "
        "and do not constitute formal legal counsel, statutory interpretation, or binding legal conclusions."
    )

    from backend.knowledge_engine import (
        extract_parties,
        extract_obligations,
        extract_rights,
        extract_deadlines,
        extract_penalties,
        extract_conditions_and_restrictions,
        analyze_clause_relationships,
        build_contract_knowledge_graph,
        generate_guided_exploration_journey,
        compute_knowledge_coverage,
        compute_rapid_internalization_evaluation,
    )
    from backend.ambiguity_engine import detect_contract_ambiguities

    # Extract Structured Legal Knowledge (Resurrect 2026 Problem Statement 1)
    parties = extract_parties(clause_results, filename)
    obligations = extract_obligations(clause_results, parties)
    rights = extract_rights(clause_results, parties)
    deadlines = extract_deadlines(clause_results)
    penalties = extract_penalties(clause_results)
    restrictions = extract_conditions_and_restrictions(clause_results)
    relationships = analyze_clause_relationships(clause_results)
    knowledge_graph = build_contract_knowledge_graph(
        clause_results, parties, obligations, rights, deadlines, penalties, relationships
    )
    guided_journey = generate_guided_exploration_journey(
        clause_results, parties, obligations, rights, deadlines, penalties, relationships
    )
    coverage = compute_knowledge_coverage(
        clause_results, parties, obligations, rights, deadlines, penalties, restrictions, relationships
    )
    evaluation = compute_rapid_internalization_evaluation(
        clause_results, obligations, relationships
    )
    ambiguity_analysis = detect_contract_ambiguities(
        clause_results, parties
    )

    return {
        "document_name": filename,
        "metadata": metadata,
        "overall_summary": {
            "health_score": health_score,
            "risk_label": overall_label,
            "total_clauses": len(clauses),
            "high_risk_clauses": total_triggered_count,
            "moderate_risk_clauses": total_moderate_count,
            "dominant_risk": dominant_category,
            "executive_summary": executive_summary,
        },
        "risk_categories": category_summaries,
        "clauses": clause_results,
        "parties": parties,
        "obligations": obligations,
        "rights": rights,
        "deadlines": deadlines,
        "penalties": penalties,
        "conditions_and_restrictions": restrictions,
        "clause_relationships": relationships,
        "knowledge_graph": knowledge_graph,
        "guided_exploration_journey": guided_journey,
        "knowledge_coverage": coverage,
        "internalization_evaluation": evaluation,
        "ambiguity_analysis": ambiguity_analysis,
        "_embeddings": embs,
        "_points_2d": points_2d,
        "disclaimer": disclaimer,
    }
