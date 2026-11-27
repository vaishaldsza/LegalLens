import random

MOCK_NOTICE = "Demo data, not measured results"

RISKS_METADATA = [
    {"id": "auto_renewal", "name": "Auto-Renewal", "description": "Contracts extending automatically without proactive notice."},
    {"id": "termination", "name": "Termination", "description": "Unilateral convenience termination or post-termination liabilities."},
    {"id": "liability", "name": "Liability", "description": "Caps, uncapped damages, or disclaimers of consequential loss."},
    {"id": "penalty", "name": "Penalty", "description": "Liquidated damages and default penalties."},
    {"id": "lock_in", "name": "Lock-In", "description": "Exclusivity covenants, non-competes, and minimum commitments."},
]


def get_mock_map(method: str = "pca"):
    rng = random.Random(0)
    points = []
    for i in range(100):
        c_name = f"Sample_Agreement_{i % 10 + 1:02d}.pdf"
        snippet = f"Clause {i}: The parties agree to terms governed under section {i+1} with standard mutual covenants."
        labels = {r["id"]: int(rng.random() < 0.2) for r in RISKS_METADATA}
        points.append({
            "id": i, "x": round(rng.gauss(0, 1), 4), "y": round(rng.gauss(0, 1), 4), "z": round(rng.gauss(0, 1), 4),
            "contract": c_name, "snippet": snippet, "labels": labels, "distortion": round(rng.random(), 4),
        })
    return {"points": points, "method": method, "method_used": method, "method_note": None, "mock": True, "mock_notice": MOCK_NOTICE}


def get_mock_search(query: str, steer: dict, k: int = 10, method: str = "pca"):
    rng = random.Random(abs(hash(query)) % 10000)
    total_alpha = sum(abs(a) for a in steer.values())
    warning = "large steering strength, quality may degrade" if total_alpha > 1.5 else None

    all_ids = list(range(100))
    rng.shuffle(all_ids)
    orig_ids = all_ids[:k]
    steered_ids = all_ids[2:k+2] if steer else list(orig_ids)

    def make_items(ids, other_ids):
        items = []
        for rank, cid in enumerate(ids):
            rc = (other_ids.index(cid) - rank) if cid in other_ids else None
            probe_scores = {r["id"]: None for r in RISKS_METADATA}
            items.append({
                "id": cid, "text": f"Mock clause text for sample contract clause {cid}.",
                "contract": f"Sample_Agreement_{cid % 10 + 1:02d}.pdf",
                "cosine_score": round(0.85 - 0.03 * rank, 4), "rank": rank + 1,
                "risk_probe_scores": probe_scores, "rank_change": rc,
            })
        return items

    orig_items, steered_items = make_items(orig_ids, steered_ids), make_items(steered_ids, orig_ids)
    lost, gained = [i for i in orig_ids if i not in steered_ids], [i for i in steered_ids if i not in orig_ids]
    overlap = len(set(orig_ids) & set(steered_ids)) / max(1, len(set(orig_ids) | set(steered_ids)))

    return {
        "original": orig_items, "steered": steered_items,
        "query_point_before": [round(rng.gauss(0, 0.5), 4), round(rng.gauss(0, 0.5), 4), round(rng.gauss(0, 0.5), 4)],
        "query_point_after": [round(rng.gauss(0, 0.5) + 0.3 * total_alpha, 4), round(rng.gauss(0, 0.5), 4), round(rng.gauss(0, 0.5) + 0.2 * total_alpha, 4)],
        "lost": lost, "gained": gained, "overlap_at_k": round(overlap, 4),
        "warning": warning, "method_used": method, "method_note": None,
        "mock": True, "mock_notice": MOCK_NOTICE,
    }


def get_mock_eval():
    return {
        "metrics.json": {"placeholder": True, "metrics": None, "note": "Placeholder mock data, real metrics not computed yet"},
        "retrieval_metrics.json": {"placeholder": True, "retrieval": None, "note": "Placeholder mock data, real metrics not computed yet"},
        "faithfulness_metrics.json": {"placeholder": True, "faithfulness": None, "note": "Placeholder mock data, real metrics not computed yet"},
        "stsb_metrics.json": {"placeholder": True, "stsb": None, "note": "Placeholder mock data, real metrics not computed yet"},
        "note": "Running in mock mode. All evaluation metrics are null placeholders.",
        "mock": True, "mock_notice": MOCK_NOTICE,
    }


def get_mock_faithfulness():
    return {"placeholder": True, "metrics": None, "note": "Placeholder mock data, faithfulness metrics not computed yet", "mock": True, "mock_notice": MOCK_NOTICE}
