"""
LegalLens Research-Grade Audit & Stress-Test Suite
Resurrect 2026 Problem Statement 1: Rapid Knowledge Internalization
"""

import io
import pytest
from fastapi.testclient import TestClient
from backend.main import app, STATE, load_real_artifacts


@pytest.fixture(scope="module")
def client():
    load_real_artifacts()
    assert STATE["mode"] == "real", f"ML Engine failed to initialize in real mode: {STATE.get('mock_reason')}"
    return TestClient(app)


def test_01_original_features_preservation(client):
    """Verify 2D/3D semantic maps, vector steering, and risk probes."""
    r_map = client.get("/api/map?method=pca")
    assert r_map.status_code == 200
    map_data = r_map.json()
    assert len(map_data.get("points", [])) > 0

    steer_payload = {
        "query": "unilateral contract termination without penalty",
        "steer": {"termination": 0.8, "liability": -0.3},
        "k": 5,
        "method": "pca",
    }
    r_search = client.post("/api/search", json=steer_payload)
    assert r_search.status_code == 200
    search_data = r_search.json()
    assert len(search_data.get("original", [])) == 5
    assert len(search_data.get("steered", [])) == 5

    r_risks = client.get("/api/risks")
    assert r_risks.status_code == 200
    assert len(r_risks.json().get("risks", [])) == 5


def test_02_smart_analysis_and_knowledge_graph(client):
    """Upload realistic multi-page agreement and audit extraction fidelity."""
    sample_contract = (
        "MASTER CLOUD SERVICES AND LICENSING AGREEMENT\n\n"
        "This Agreement is entered into by Meridian Systems Ltd. ('Provider') and the undersigned customer ('Client').\n\n"
        "1. DEFINITIONS AND SCOPE\n"
        "Provider grants Client a non-exclusive, revocable license to access the Enterprise Cloud Platform.\n\n"
        "2. SERVICE LEVEL OBLIGATIONS\n"
        "Provider shall maintain 99.9% uptime per calendar month. In the event of service failure exceeding 4 hours, "
        "Client shall be entitled to a 10% billing credit.\n\n"
        "3. PAYMENT AND INVOICING TERMS\n"
        "Client must remit payment within thirty (30) days of invoice receipt. Overdue invoices shall accrue interest at 1.5% per month.\n\n"
        "4. TERMINATION FOR CAUSE\n"
        "Either party may terminate this Agreement immediately upon written notice if the other party commits a material breach "
        "and fails to cure such breach within 30 days of receipt of written notification.\n\n"
        "5. LIMITATION OF LIABILITY\n"
        "In no event shall either party's cumulative liability under this Agreement exceed the total fees paid by Client in the preceding 12 months.\n\n"
        "6. CONFIDENTIALITY AND DATA RETENTION\n"
        "Both parties agree to protect Proprietary Information with at least reasonable care for a period of five (5) years following termination.\n"
    )

    pdf_buffer = io.BytesIO()
    import fitz
    doc = fitz.open()
    page1 = doc.new_page()
    page1.insert_text((50, 72), sample_contract[:700], fontsize=10)
    page2 = doc.new_page()
    page2.insert_text((50, 72), sample_contract[700:], fontsize=10)
    doc.save(pdf_buffer)
    doc.close()
    pdf_bytes = pdf_buffer.getvalue()

    files = {"file": ("master_agreement.pdf", pdf_bytes, "application/pdf")}
    r_parse = client.post("/api/analyze-contract", files=files)
    assert r_parse.status_code == 200
    parsed = r_parse.json()

    # Verify structured elements matching contract_parser.py schema
    assert "knowledge_graph" in parsed
    assert "overall_summary" in parsed
    assert "obligations" in parsed
    assert "guided_exploration_journey" in parsed
    assert "knowledge_coverage" in parsed
    assert "clauses" in parsed
    assert "parties" in parsed
    assert "rights" in parsed
    assert "deadlines" in parsed
    assert "penalties" in parsed

    kg = parsed["knowledge_graph"]
    assert len(kg["nodes"]) >= 10
    assert len(kg["edges"]) >= 5

    # Check that nodes have original textual evidence
    for node in kg["nodes"]:
        if node["type"] in ["obligation", "right", "deadline", "penalty"]:
            assert "evidence" in node and len(node["evidence"]) > 0


def test_03_evidence_grounded_assistant(client):
    """Verify strict evidence citation and refusal of unmentioned facts."""
    sample_clauses = [
        {"clause_index": 1, "page": 1, "text": "Client must remit payment within 30 days of invoice receipt."},
        {"clause_index": 2, "page": 1, "text": "Overdue invoices accrue interest at 1.5% per month."},
        {"clause_index": 3, "page": 2, "text": "Provider shall maintain 99.9% uptime per calendar month."},
    ]

    # Grounded question
    r_grounded = client.post("/api/knowledge/ask", json={
        "query": "What is the deadline for client payment?",
        "clauses": sample_clauses,
        "provider": "gemini",
    })
    assert r_grounded.status_code == 200
    res = r_grounded.json()
    assert len(res.get("citations", [])) > 0 or len(res.get("retrieved_clauses", [])) > 0
    answer_text = res.get("reply", "")
    assert "30" in answer_text

    # Adversarial question (unmentioned fact)
    r_adv = client.post("/api/knowledge/ask", json={
        "query": "What are the rules regarding asteroid mining equipment insurance?",
        "clauses": sample_clauses,
        "provider": "gemini",
    })
    assert r_adv.status_code == 200
    adv_reply = r_adv.json().get("reply", "").lower()
    refusal_keywords = ["not mentioned", "not specified", "does not contain", "no mention", "unmentioned", "do not contain", "no reference"]
    assert any(w in adv_reply for w in refusal_keywords)


def test_04_stress_edge_cases(client):
    """Verify handling of empty files, wrong extensions, scanned PDFs without OCR, and provider switching."""
    # 0-byte file
    r_empty = client.post("/api/analyze-contract", files={"file": ("empty.pdf", b"", "application/pdf")})
    assert r_empty.status_code == 400

    # Unsupported format
    r_exe = client.post("/api/analyze-contract", files={"file": ("malware.exe", b"MZ...", "application/octet-stream")})
    assert r_exe.status_code == 400

    # Scanned PDF without text
    import fitz
    blank_doc = fitz.open()
    blank_doc.new_page()
    b_buf = io.BytesIO()
    blank_doc.save(b_buf)
    blank_doc.close()
    r_scanned = client.post("/api/analyze-contract", files={"file": ("scanned_blank.pdf", b_buf.getvalue(), "application/pdf")})
    assert r_scanned.status_code == 422
    assert "SCANNED_PDF_NO_OCR" in str(r_scanned.json().get("detail", ""))

    # Dual-provider Groq test
    r_groq = client.post("/api/knowledge/ask", json={
        "query": "What is provider uptime?",
        "clauses": [{"clause_index": 1, "page": 1, "text": "Provider uptime is 99.9%."}],
        "provider": "groq",
    })
    assert r_groq.status_code == 200
    assert "99.9" in r_groq.json().get("reply", "")


def test_05_reproducible_user_study_and_nasa_tlx(client):
    """Verify dynamic test generation, automated grading, and NASA-TLX cognitive scoring."""
    from backend.evaluation_protocol import generate_contract_comprehension_test

    clauses = [
        {"clause_index": 1, "page": 1, "text": "Client must remit payment within 30 days."},
        {"clause_index": 2, "page": 1, "text": "Either party may terminate upon 30 days prior written notice for material breach."},
        {"clause_index": 3, "page": 2, "text": "In no event shall cumulative liability exceed total fees paid in the preceding 12 months."},
        {"clause_index": 4, "page": 2, "text": "Failure to meet delivery milestones incurs liquidated damages penalty of $500 per day."},
    ]

    test_suite = generate_contract_comprehension_test(clauses)
    assert len(test_suite) >= 3

    trial_sub = {
        "condition": "legallens",
        "answers": {q["id"]: q["correct_option_index"] for q in test_suite},
        "test_questions": test_suite,
        "elapsed_seconds": 42.0,
        "nasa_tlx_input": {
            "mental": 20.0,
            "physical": 5.0,
            "temporal": 15.0,
            "performance": 90.0,
            "effort": 20.0,
            "frustration": 10.0,
        },
        "participant_id": "auditor_session_01",
    }
    r_sub = client.post("/api/knowledge/study/submit", json=trial_sub)
    assert r_sub.status_code == 200
    data = r_sub.json()
    assert data["comprehension_accuracy_pct"] == 100.0
    assert data["decision_quality_score"] == 100.0
    assert data["nasa_tlx"]["overall_score"] < 35.0

    r_agg = client.get("/api/knowledge/study/aggregates")
    assert r_agg.status_code == 200
    assert r_agg.json().get("total_trials", 0) >= 1
