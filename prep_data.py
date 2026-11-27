import json
import re
import numpy as np
import pandas as pd

RISK_MAP = {
    "auto_renewal": ["Renewal Term", "Notice Period To Terminate Renewal"],
    "termination": ["Termination For Convenience", "Post-Termination Services"],
    "liability": ["Cap On Liability", "Uncapped Liability"],
    "penalty": ["Liquidated Damages"],
    "lock_in": ["Non-Compete", "Exclusivity", "Minimum Commitment"],
}
SPLIT_RATIOS = {"steer": 0.4, "probe": 0.3, "test": 0.3}


def main():
    with open("CUAD_v1.json", "r", encoding="utf-8") as f:
        data = json.load(f)["data"]

    # Category name is suffix '__<CategoryName>' in qa['id']
    all_cats = sorted({qa["id"].rsplit("__", 1)[-1] for d in data for qa in d["paragraphs"][0]["qas"]})
    print(f"Found {len(all_cats)} categories:", all_cats)

    needed_cats = {c for cats in RISK_MAP.values() for c in cats}
    missing_cats = needed_cats - set(all_cats)
    if missing_cats:
        print(f"\n*** WARNING: Missing categories from RISK_MAP: {missing_cats} ***\n")

    cat_to_risk = {c: r for r, cats in RISK_MAP.items() for c in cats}

    # Split BY CONTRACT: 40% steer, 30% probe, 30% test
    n_contracts = len(data)
    shuffled = np.random.default_rng(0).permutation(n_contracts)
    n_steer, n_probe = int(n_contracts * SPLIT_RATIOS["steer"]), int(n_contracts * SPLIT_RATIOS["probe"])
    split_names = ["steer"] * n_steer + ["probe"] * n_probe + ["test"] * (n_contracts - n_steer - n_probe)
    doc_splits = dict(zip(shuffled, split_names))

    rows = []
    clause_regex = re.compile(r"[^\n]{40,}")

    for idx, doc in enumerate(data):
        split = doc_splits[idx]
        para = doc["paragraphs"][0]
        context = para["context"]

        # Aggregate answer spans per risk for fast overlap checks
        risk_spans = {r: [] for r in RISK_MAP}
        for qa in para["qas"]:
            cat = qa["id"].rsplit("__", 1)[-1]
            if cat in cat_to_risk:
                r = cat_to_risk[cat]
                for ans in qa.get("answers", []):
                    s = ans["answer_start"]
                    e = s + len(ans.get("text", ""))
                    if e > s:
                        risk_spans[r].append((s, e))

        for m in clause_regex.finditer(context):
            start, end = m.start(), m.end()
            # Overlap: span_start < clause_end and span_end > clause_start
            risk_labels = {
                r: int(any(s < end and e > start for s, e in spans))
                for r, spans in risk_spans.items()
            }
            rows.append({
                "contract": doc["title"],
                "text": m.group()[:1500],  # Truncate text for storage only
                "start": start,
                "end": end,
                **risk_labels,
                "split": split,
            })

    cols = ["contract", "text", "start", "end"] + list(RISK_MAP.keys()) + ["split"]
    df = pd.DataFrame(rows, columns=cols)

    # Verification checks
    print(f"\nTotal contracts: {df['contract'].nunique()}, Total clauses: {len(df)}")
    assert (df.groupby("contract")["split"].nunique() == 1).all(), "Contract appears in multiple splits!"

    pos_table = df.groupby("split")[list(RISK_MAP.keys())].sum()
    print("\nPositives per risk per split:\n", pos_table)

    for r in RISK_MAP:
        if pos_table.loc["steer", r] < 50:
            print(f"WARNING: Risk '{r}' has < 50 positives in steer ({pos_table.loc['steer', r]})")
        if pos_table.loc["test", r] < 20:
            print(f"WARNING: Risk '{r}' has < 20 positives in test ({pos_table.loc['test', r]})")

    df.to_parquet("clauses.parquet", engine="pyarrow", index=False)
    print("\nSaved clauses.parquet successfully.\nFirst 3 rows:\n", df.head(3))


if __name__ == "__main__":
    main()
