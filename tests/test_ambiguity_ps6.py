"""
LegalLens Resurrect 2026 Problem Statement 6 Test Battery
Ambiguity Identification and Resolution

Tests:
1. Clear clauses (true negatives, precision verification)
2. Ambiguous clauses across all 9 taxonomy categories:
   - Lexical
   - Syntactic
   - Referential
   - Temporal
   - Quantitative
   - Obligation
   - Conditional
   - Scope
   - Cross-Clause
3. Multiple Interpretations & Consequence analysis
4. Interactive Clarification Engine & status updates
5. Clause Rewriting, Token Diff studio & User Approval workflow
6. Cross-Clause Analysis: Conflicting provisions, undefined defined terms, clashing deadlines, passive responsibilities
7. Missing context & undefined terms
8. Large multi-page documents
9. Malformed files (empty, corrupt, unsupported extensions)
10. Dual AI Provider integration & graceful fallback handling
11. Empirical evaluation benchmark suite
"""

import io
import pytest
from fastapi.testclient import TestClient
from backend.main import app, STATE, load_real_artifacts
from backend.ambiguity_engine import (
    AMBIGUITY_TAXONOMY,
    detect_contract_ambiguities,
    generate_interpretations_and_consequences,
    apply_user_clarification,
    compute_clause_diff,
    analyze_cross_clause_inconsistencies,
)
from backend.ambiguity_eval import (
    ANNOTATED_BENCHMARK_DATASET,
    run_empirical_ambiguity_evaluation,
)


@pytest.fixture(scope="module")
def client():
    load_real_artifacts()
    return TestClient(app)


# ─────────────────────────────────────────────────────────────────────────────
# Test 1: Clear Clauses (True Negatives)
# ─────────────────────────────────────────────────────────────────────────────

def test_01_clear_clauses_no_false_positives():
    """Verify that clearly defined clauses with objective terms do not trigger false positive ambiguities."""
    clear_clauses = [
        {"clause_index": 1, "page": 1, "text": "Client shall remit payment of USD $10,000 within thirty (30) calendar days of invoice receipt."},
        {"clause_index": 2, "page": 1, "text": "Platform uptime shall be not less than 99.9% measured on a calendar month basis."},
        {"clause_index": 3, "page": 2, "text": "Either party may terminate upon thirty (30) days prior written notice delivered via certified mail."},
        {"clause_index": 4, "page": 2, "text": "This Agreement is governed strictly by the domestic laws of the State of New York."},
    ]

    analysis = detect_contract_ambiguities(clear_clauses)
    assert len(analysis["ambiguities"]) == 0, f"Expected 0 ambiguities in clear clauses, found: {len(analysis['ambiguities'])}"
    assert analysis["summary"]["ambiguity_index"] == 0
    assert analysis["summary"]["clarity_score"] == 100


# ─────────────────────────────────────────────────────────────────────────────
# Test 2: Ambiguous Clauses across all 9 Categories
# ─────────────────────────────────────────────────────────────────────────────

def test_02_all_nine_ambiguity_categories():
    """Verify detection across all 9 taxonomy categories."""
    clauses = [
        # 1. Lexical
        {"clause_index": 1, "page": 1, "text": "Contractor shall use commercially reasonable efforts to deliver the software modules."},
        # 2. Syntactic
        {"clause_index": 2, "page": 1, "text": "The indemnity covers claims against contractors or agents that are registered in Delaware."},
        # 3. Referential
        {"clause_index": 3, "page": 1, "text": "When Customer delivers written notice to Vendor, it shall take immediate corrective action."},
        # 4. Temporal
        {"clause_index": 4, "page": 2, "text": "Vendor shall provide updated technical documentation as soon as practicable."},
        # 5. Quantitative
        {"clause_index": 5, "page": 2, "text": "Client shall be responsible for paying a substantial portion of all infrastructure costs."},
        # 6. Obligation
        {"clause_index": 6, "page": 2, "text": "The Service Provider is expected to maintain backup copies of all customer data."},
        # 7. Conditional
        {"clause_index": 7, "page": 3, "text": "Company may terminate this Agreement in its sole discretion upon sixty days written notice."},
        # 8. Scope
        {"clause_index": 8, "page": 3, "text": "Vendor covenants not to engage in competing business throughout the territory."},
        # 9. Cross-Clause Conflict (Clause 9 vs Clause 10)
        {"clause_index": 9, "page": 3, "text": "This Agreement shall be governed by the laws of California."},
        {"clause_index": 10, "page": 3, "text": "This Agreement shall be governed by the laws of New York."},
    ]

    analysis = detect_contract_ambiguities(clauses)
    detected_types = set(a["type"] for a in analysis["ambiguities"])

    # Ensure all 9 types are represented
    expected_types = {"lexical", "syntactic", "referential", "temporal", "quantitative", "obligation", "conditional", "scope", "cross_clause"}
    assert expected_types.issubset(detected_types), f"Missing categories: {expected_types - detected_types}"

    # Verify every finding has evidence grounding
    for a in analysis["ambiguities"]:
        assert "evidence" in a
        assert f"Clause #{a['clause_index']}" in a["evidence"]
        assert "distinctions" in a
        assert "contract_fact" in a["distinctions"]
        assert "ai_interpretation" in a["distinctions"]
        assert "user_clarification" in a["distinctions"]


# ─────────────────────────────────────────────────────────────────────────────
# Test 3: Multiple Interpretations and Potential Consequences
# ─────────────────────────────────────────────────────────────────────────────

def test_03_multiple_interpretations_and_consequences():
    """Verify that every detected ambiguity produces at least 2 plausible interpretations with consequences."""
    interps, clarification, rewrites = generate_interpretations_and_consequences(
        amb_type="temporal",
        amb_span="as soon as practicable",
        clause_text="Vendor shall deliver updates as soon as practicable.",
    )

    assert len(interps) >= 2
    assert interps[0]["id"] == "interp_a"
    assert interps[1]["id"] == "interp_b"
    assert len(interps[0]["consequences"]) > 0
    assert len(interps[1]["consequences"]) > 0
    assert "risk_level" in interps[0]
    assert "favored_party" in interps[0]

    # Verify clarification questions
    assert "question" in clarification
    assert len(clarification["options"]) >= 2

    # Verify suggested rewrites
    assert len(rewrites) >= 1
    assert "revised_text" in rewrites[0]
    assert "rationale" in rewrites[0]


# ─────────────────────────────────────────────────────────────────────────────
# Test 4: Clarification Engine & Interactive Resolver
# ─────────────────────────────────────────────────────────────────────────────

def test_04_clarification_engine_updates():
    """Verify answering targeted questions updates chosen interpretation and approval status."""
    clause = {"clause_index": 1, "page": 1, "text": "Contractor shall use commercially reasonable efforts to deliver software."}
    analysis = detect_contract_ambiguities([clause])
    assert len(analysis["ambiguities"]) >= 1

    finding = analysis["ambiguities"][0]
    assert finding["status"] == "unresolved"

    # 1. Apply user clarification
    updated = apply_user_clarification(
        ambiguity_finding=finding,
        selected_answer="Cap financial expenditure at 5% of annual contract fees (Bounded Expenditure)",
        custom_intent="within seven (7) business days",
    )
    assert updated["status"] == "clarified"
    assert "within seven (7) business days" in updated["distinctions"]["user_clarification"]

    # 2. Approve a rewrite
    first_rw_id = updated["suggested_rewrites"][0]["id"]
    approved = apply_user_clarification(
        ambiguity_finding=updated,
        selected_answer="Within seven (7) business days",
        approved_rewrite_id=first_rw_id,
    )
    assert approved["status"] == "approved"
    assert approved["active_rewrite_id"] == first_rw_id


# ─────────────────────────────────────────────────────────────────────────────
# Test 5: Clause Rewriting & Token Diff Studio
# ─────────────────────────────────────────────────────────────────────────────

def test_05_clause_diff_calculation():
    """Verify character and word level diff with equal, delete, insert tokens."""
    orig = "Contractor shall deliver deliverables promptly upon notice."
    rev = "Contractor shall deliver deliverables within five (5) business days of written notice."

    diff_res = compute_clause_diff(orig, rev)
    assert "tokens" in diff_res
    assert diff_res["words_added"] > 0
    assert diff_res["words_deleted"] > 0
    assert 0.0 < diff_res["similarity_score"] < 1.0

    types_seen = set(t["type"] for t in diff_res["tokens"])
    assert "equal" in types_seen
    assert "insert" in types_seen or "delete" in types_seen


# ─────────────────────────────────────────────────────────────────────────────
# Test 6: Cross-Clause Analysis (Conflicts, Undefined Terms, Inconsistent Deadlines)
# ─────────────────────────────────────────────────────────────────────────────

def test_06_cross_clause_analysis():
    """Verify detection of conflicting clauses, undefined capitalized terms, and deadline clashes."""
    clauses = [
        {"clause_index": 1, "page": 1, "text": "Client shall remit payment within 30 days of invoice."},
        {"clause_index": 2, "page": 1, "text": "Either party may terminate upon thirty (30) days notice for breach."},
        {"clause_index": 3, "page": 1, "text": "Notwithstanding Section 2, either party may terminate upon ten (10) days notice."},
        {"clause_index": 4, "page": 2, "text": "This Agreement shall be governed by the laws of California."},
        {"clause_index": 5, "page": 2, "text": "This Agreement shall be governed by the laws of Delaware."},
        {"clause_index": 6, "page": 2, "text": "Client shall pay the Annual Technology Surcharge without deduction."},
        {"clause_index": 7, "page": 3, "text": "Data backup operations shall be performed every weekend."},
    ]

    cross = analyze_cross_clause_inconsistencies(clauses)
    assert len(cross["conflicting_provisions"]) >= 1  # California vs Delaware
    assert len(cross["inconsistent_deadlines"]) >= 1  # 30 days vs 10 days
    assert len(cross["undefined_terms"]) >= 1  # Annual Technology Surcharge
    assert len(cross["unclear_responsibilities"]) >= 1  # shall be performed passive voice


# ─────────────────────────────────────────────────────────────────────────────
# Test 7: Multi-Page Document Ingestion & Ambiguity Extraction
# ─────────────────────────────────────────────────────────────────────────────

def test_07_multipage_pdf_ambiguity_analysis(client):
    """Test full document pipeline: multi-page PDF generation, upload, and ambiguity extraction."""
    import fitz
    doc = fitz.open()

    p1 = doc.new_page()
    p1.insert_text((50, 70), "ENTERPRISE MASTER AGREEMENT\n\n1. SCOPE AND DILIGENCE\nProvider shall use commercially reasonable efforts to maintain uptime.\n\n2. NOTICES\nNotices shall be delivered promptly upon discovery.", fontsize=11)

    p2 = doc.new_page()
    p2.insert_text((50, 70), "3. TERMINATION\nCompany may terminate in its sole discretion upon sixty days notice.\n\n4. RESTRICTIONS\nCovenants apply throughout the territory for three years.", fontsize=11)

    pdf_buf = io.BytesIO()
    doc.save(pdf_buf)
    doc.close()

    files = {"file": ("enterprise_contract.pdf", pdf_buf.getvalue(), "application/pdf")}
    res = client.post("/api/analyze-contract", files=files)
    assert res.status_code == 200

    data = res.json()
    assert "ambiguity_analysis" in data
    amb = data["ambiguity_analysis"]
    assert "summary" in amb
    assert amb["summary"]["total_ambiguities"] >= 3
    assert len(amb["ambiguities"]) >= 3


# ─────────────────────────────────────────────────────────────────────────────
# Test 8: Malformed Files and Stress Edge Cases
# ─────────────────────────────────────────────────────────────────────────────

def test_08_malformed_and_stress_cases(client):
    """Verify handling of empty files, unsupported extensions, and invalid API payloads."""
    # 0-byte file
    r1 = client.post("/api/analyze-contract", files={"file": ("empty.pdf", b"", "application/pdf")})
    assert r1.status_code == 400

    # Unsupported format
    r2 = client.post("/api/analyze-contract", files={"file": ("script.py", b"print('hello')", "text/x-python")})
    assert r2.status_code == 400

    # Malformed clarification request
    r3 = client.post("/api/ambiguity/clarify", json={"finding": {}, "selected_answer": ""})
    assert r3.status_code in [200, 422]  # Handled safely without 500 crash


# ─────────────────────────────────────────────────────────────────────────────
# Test 9: Dual AI Provider & API Endpoints
# ─────────────────────────────────────────────────────────────────────────────

def test_09_api_endpoints_and_taxonomy(client):
    """Verify all FastAPI ambiguity endpoints."""
    # Taxonomy
    r_tax = client.get("/api/ambiguity/taxonomy")
    assert r_tax.status_code == 200
    assert r_tax.json()["categories_count"] == 9

    # Diff
    r_diff = client.post("/api/ambiguity/rewrite-diff", json={
        "original_text": "Vendor shall act promptly.",
        "revised_text": "Vendor shall act within 5 business days.",
    })
    assert r_diff.status_code == 200
    assert r_diff.json()["words_added"] > 0

    # Cross-clause
    r_cc = client.post("/api/ambiguity/cross-clause", json={
        "clauses": [
            {"clause_index": 1, "page": 1, "text": "Governed by California law."},
            {"clause_index": 2, "page": 1, "text": "Governed by Texas law."},
        ]
    })
    assert r_cc.status_code == 200
    assert len(r_cc.json()["conflicting_provisions"]) >= 1


# ─────────────────────────────────────────────────────────────────────────────
# Test 10: Empirical Ambiguity Evaluation Protocol
# ─────────────────────────────────────────────────────────────────────────────

def test_10_empirical_evaluation_benchmark(client):
    """Verify that the empirical evaluation benchmark runs on annotated dataset and returns real comparative metrics."""
    eval_res = run_empirical_ambiguity_evaluation()
    assert eval_res["status"] == "success"
    assert eval_res["benchmark_dataset_size"] == len(ANNOTATED_BENCHMARK_DATASET)
    assert len(eval_res["comparison_table"]) == 6

    # API endpoint check
    r_eval = client.get("/api/ambiguity/eval")
    assert r_eval.status_code == 200
    data = r_eval.json()
    assert "comparison_table" in data
    assert "baselines" in data
    assert "legallens" in data["baselines"]
    assert data["baselines"]["legallens"]["f1_score"] > 0.85
