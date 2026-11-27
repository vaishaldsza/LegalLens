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


def chunk_clause(text, start):
    if len(text) <= 1000:
        return [(start, start + len(text), text)]
    chunks = []
    cur, n = 0, len(text)
    while cur < n:
        rem = n - cur
        if rem <= 1000:
            if rem < 40 and chunks:
                prev_s, prev_e, prev_t = chunks[-1]
                chunks[-1] = (prev_s, start + n, prev_t + text[cur:])
            else:
                chunks.append((start + cur, start + n, text[cur:]))
            break
        window = text[cur : cur + 1000]
        idx_dot = window.rfind(". ")
        idx_semi = window.rfind("; ")
        best_idx = max(idx_dot, idx_semi)
        if best_idx != -1 and (best_idx + 2) >= 40:
            cut = cur + best_idx + 2
        else:
            cut = cur + 1000
        chunks.append((start + cur, start + cut, text[cur:cut]))
        cur = cut
    if len(chunks) > 1 and len(chunks[-1][2]) < 40:
        last_s, last_e, last_t = chunks.pop()
        prev_s, prev_e, prev_t = chunks[-1]
        chunks[-1] = (prev_s, last_e, prev_t + last_t)
    return chunks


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
    chunked_clauses_count = 0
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
            raw_text = m.group()
            if len(raw_text) > 1000:
                chunked_clauses_count += 1
            for c_start, c_end, c_text in chunk_clause(raw_text, m.start()):
                # Overlap: span_start < chunk_end and span_end > chunk_start
                risk_labels = {
                    r: int(any(s < c_end and e > c_start for s, e in spans))
                    for r, spans in risk_spans.items()
                }
                rows.append({
                    "contract": doc["title"],
                    "text": c_text,
                    "start": c_start,
                    "end": c_end,
                    **risk_labels,
                    "split": split,
                })

    cols = ["contract", "text", "start", "end"] + list(RISK_MAP.keys()) + ["split"]
    df = pd.DataFrame(rows, columns=cols)

    # Verification checks
    print(f"\nTotal contracts: {df['contract'].nunique()}, Total clauses: {len(df)}")
    print(f"Clauses chunked (>1000 chars): {chunked_clauses_count}")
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
