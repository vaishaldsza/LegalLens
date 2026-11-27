# Queries are label-aligned paraphrases; CIs reflect contract sampling only, not query variation.
import json
import re
from pathlib import Path
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns

SEED = 0
MODEL_NAME = "all-MiniLM-L6-v2"
RISKS = ["auto_renewal", "termination", "liability", "penalty", "lock_in"]
ALPHAS = [0.0, 0.25, 0.5, 0.75, 1.0]
N_RANDOM, N_BOOTSTRAP, K = 20, 200, 10

QUERIES = {
    "auto_renewal": ["this agreement renews automatically", "automatic renewal term", "contract renewal unless terminated", "extension of the initial term", "notice period to terminate renewal"],
    "termination": ["termination for convenience by either party", "right to terminate agreement without cause", "written notice required for contract termination", "obligations following termination of services", "post-termination transition assistance"],
    "liability": ["limitation and cap on liability", "maximum liability damages capped", "uncapped liability for breach", "exclusion of consequential damages", "liability limits under this agreement"],
    "penalty": ["liquidated damages for delay or breach", "pre-agreed penalty damages clause", "liquidated damages as sole remedy", "fixed sum payable upon default", "agreed financial penalty for non-performance"],
    "lock_in": ["non-compete restriction on business activities", "exclusivity of supply and purchasing", "minimum commitment and purchase volume", "exclusive dealing covenant", "restrictions on soliciting employees or competing"],
}
VAGUE_QUERIES = [
    "important clause to review before signing",
    "key terms I should check in this contract",
    "what should I watch out for before agreeing",
    "provisions that could cause problems later",
    "clauses a signer should understand",
]


class BM25:
    """Hand-implemented BM25 with simple lowercase regex tokenization."""
    def __init__(self, texts, k1=1.5, b=0.75):
        self.k1, self.b, self.N = k1, b, len(texts)
        self.doc_lens = np.array([len(re.findall(r"\w+", t.lower())) for t in texts])
        self.avgdl = float(np.mean(self.doc_lens)) if self.N > 0 else 1.0
        self.posting = {}
        for i, text in enumerate(texts):
            counts = {}
            for w in re.findall(r"\w+", text.lower()): counts[w] = counts.get(w, 0) + 1
            for w, c in counts.items(): self.posting.setdefault(w, []).append((i, c))
        self.idf = {w: np.log(1.0 + (self.N - len(p) + 0.5) / (len(p) + 0.5)) for w, p in self.posting.items()}

    def score(self, query):
        scores = np.zeros(self.N)
        for t in re.findall(r"\w+", query.lower()):
            if t not in self.posting: continue
            idf = self.idf[t]
            for doc_id, tf in self.posting[t]:
                denom = tf + self.k1 * (1.0 - self.b + self.b * (self.doc_lens[doc_id] / self.avgdl))
                scores[doc_id] += idf * (tf * (self.k1 + 1.0)) / denom
        return scores


def normalize(v):
    if v.ndim == 1: return v / max(float(np.linalg.norm(v)), 1e-12)
    return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-12)


def calc_metrics(scores, y_true, k=10):
    ranked = np.argsort(-scores)[:k]
    rel = y_true[ranked]
    dcg = float(np.sum(rel / np.log2(np.arange(2, k + 2))))
    idcg = float(np.sum(np.sort(y_true)[::-1][:k] / np.log2(np.arange(2, k + 2))))
    return float(np.mean(rel)), ((dcg / idcg) if idcg > 0 else np.nan)


def main():
    from sentence_transformers import SentenceTransformer

    np.random.seed(SEED)
    rng = np.random.default_rng(SEED)
    results_dir = Path("results")
    results_dir.mkdir(exist_ok=True)

    df = pd.read_parquet("clauses.parquet")
    test_mask = df["split"] == "test"
    test_df = df[test_mask].reset_index(drop=True)
    emb_f = f"embeddings_{MODEL_NAME.replace('/', '_')}.npy"
    embeddings = np.load(emb_f if Path(emb_f).exists() else "embeddings.npy")
    corpus_embs = embeddings[test_mask]
    directions = np.load("directions.npy", allow_pickle=True).item()

    model = SentenceTransformer(MODEL_NAME)
    bm25 = BM25(test_df["text"].tolist())
    uniq_c, c_inv = np.unique(test_df["contract"].values, return_inverse=True)
    c2rows = [np.where(c_inv == i)[0] for i in range(len(uniq_c))]

    rand_vecs = normalize(rng.standard_normal((N_RANDOM, corpus_embs.shape[1])))
    q_vague_embs = model.encode(VAGUE_QUERIES, normalize_embeddings=True)

    legacy_exp2 = None
    if (results_dir / "retrieval_metrics.json").exists():
        try:
            with open(results_dir / "retrieval_metrics.json") as f:
                old_m = json.load(f)
                legacy_exp2 = old_m.get("exp2_vague_queries")
        except Exception:
            pass

    exp1_res, exp2_res, summary_rows = {}, {}, []
    fig, axes = plt.subplots(1, 5, figsize=(22, 4), sharey=True)

    for idx, r in enumerate(RISKS):
        y_true = test_df[r].values
        if y_true.sum() < 20:
            print(f"WARNING: Risk '{r}' has < 20 test positives ({int(y_true.sum())}); skipping.")
            continue

        q_embs = model.encode(QUERIES[r], normalize_embeddings=True)
        v_r = directions[r]
        bm25_ndcg = float(np.mean([calc_metrics(bm25.score(q), y_true, K)[1] for q in QUERIES[r]]))

        # Exp 1: Specific queries vs alpha (steered, random control, contract bootstrap)
        s_ndcgs, r_means, r_maxs, ci_lows, ci_highs, n_valid_reps = [], [], [], [], [], []
        for a in ALPHAS:
            s_q = normalize(q_embs + a * v_r)
            s_scores = [s_q[i] @ corpus_embs.T for i in range(len(s_q))]
            s_ndcgs.append(float(np.mean([calc_metrics(s, y_true, K)[1] for s in s_scores])))

            # Bootstrap 95% CI over test contracts (skip if idcg == 0)
            boot_ndcgs = []
            for _ in range(N_BOOTSTRAP):
                rows = np.concatenate([c2rows[c] for c in rng.choice(len(uniq_c), size=len(uniq_c), replace=True)])
                boot_y = y_true[rows]
                idcg = float(np.sum(np.sort(boot_y)[::-1][:K] / np.log2(np.arange(2, K + 2))))
                if idcg == 0: continue
                boot_ndcgs.append(float(np.mean([np.sum(boot_y[np.argsort(-s[rows])[:K]] / np.log2(np.arange(2, K + 2))) / idcg for s in s_scores])))

            n_valid = len(boot_ndcgs)
            n_valid_reps.append(n_valid)
            if n_valid < 150:
                print(f"WARNING: Risk '{r}' (alpha={a}) has only {n_valid}/200 valid bootstrap replicates (< 150)")
            ci_l, ci_h = np.percentile(boot_ndcgs, [2.5, 97.5]) if n_valid > 0 else (np.nan, np.nan)
            ci_lows.append(ci_l); ci_highs.append(ci_h)

            r_m = [float(np.mean([calc_metrics(normalize(q_embs + a * rv)[i] @ corpus_embs.T, y_true, K)[1] for i in range(len(q_embs))])) for rv in rand_vecs]
            r_means.append(float(np.mean(r_m))); r_maxs.append(float(np.max(r_m)))

        exp1_res[r] = {
            "alphas": ALPHAS, "steered_ndcg": s_ndcgs, "ci_95": list(zip(ci_lows, ci_highs)),
            "bm25_ndcg": bm25_ndcg, "rand_mean": r_means, "rand_max": r_maxs,
            "n_valid_bootstrap_resamples": n_valid_reps,
        }

        # Exp 2: 5 Vague queries steered toward risk r vs alpha + bootstrap CIs
        v_steered_ndcg, v_steered_p10 = [], []
        v_rand_ndcg_mean, v_rand_p10_mean = [], []
        v_ci_ndcg, v_ci_p10, v_rand_ci_ndcg, v_rand_ci_p10, v_valid_reps = [], [], [], [], []

        for a in ALPHAS:
            v_scores = [normalize(q_v + a * v_r) @ corpus_embs.T for q_v in q_vague_embs]
            v_metrics = [calc_metrics(s, y_true, K) for s in v_scores]
            v_steered_p10.append(float(np.mean([m[0] for m in v_metrics])))
            v_steered_ndcg.append(float(np.mean([m[1] for m in v_metrics])))

            all_rv_scores = [[normalize(q_v + a * rv) @ corpus_embs.T for q_v in q_vague_embs] for rv in rand_vecs]
            rv_all_metrics = [[calc_metrics(sc, y_true, K) for sc in rv_scores] for rv_scores in all_rv_scores]
            v_rand_p10_mean.append(float(np.mean([[m[0] for m in rv_m] for rv_m in rv_all_metrics])))
            v_rand_ndcg_mean.append(float(np.mean([[m[1] for m in rv_m] for rv_m in rv_all_metrics])))

            # Bootstrap for vague queries (average over 5 queries within each replicate)
            boot_v_ndcg, boot_v_p10 = [], []
            boot_rv_ndcg, boot_rv_p10 = [], []
            for _ in range(N_BOOTSTRAP):
                rows = np.concatenate([c2rows[c] for c in rng.choice(len(uniq_c), size=len(uniq_c), replace=True)])
                boot_y = y_true[rows]
                idcg = float(np.sum(np.sort(boot_y)[::-1][:K] / np.log2(np.arange(2, K + 2))))
                if idcg == 0: continue

                q_p10s, q_ndcgs = [], []
                for s in v_scores:
                    rel_v = boot_y[np.argsort(-s[rows])[:K]]
                    q_p10s.append(np.mean(rel_v))
                    q_ndcgs.append(np.sum(rel_v / np.log2(np.arange(2, K + 2))) / idcg)
                boot_v_p10.append(float(np.mean(q_p10s)))
                boot_v_ndcg.append(float(np.mean(q_ndcgs)))

                rep_r_p10, rep_r_ndcg = [], []
                for rv_scores in all_rv_scores:
                    rv_q_p10s, rv_q_ndcgs = [], []
                    for sc in rv_scores:
                        rel_rv = boot_y[np.argsort(-sc[rows])[:K]]
                        rv_q_p10s.append(np.mean(rel_rv))
                        rv_q_ndcgs.append(np.sum(rel_rv / np.log2(np.arange(2, K + 2))) / idcg)
                    rep_r_p10.append(np.mean(rv_q_p10s))
                    rep_r_ndcg.append(np.mean(rv_q_ndcgs))
                boot_rv_p10.append(float(np.mean(rep_r_p10)))
                boot_rv_ndcg.append(float(np.mean(rep_r_ndcg)))

            n_v_valid = len(boot_v_ndcg)
            v_valid_reps.append(n_v_valid)
            if n_v_valid < 150:
                print(f"WARNING: Vague query risk '{r}' (alpha={a}) has only {n_v_valid}/200 valid replicates (< 150)")

            v_ci_ndcg.append([round(float(x), 4) for x in np.percentile(boot_v_ndcg, [2.5, 97.5])] if n_v_valid > 0 else [np.nan, np.nan])
            v_ci_p10.append([round(float(x), 4) for x in np.percentile(boot_v_p10, [2.5, 97.5])] if n_v_valid > 0 else [np.nan, np.nan])
            v_rand_ci_ndcg.append([round(float(x), 4) for x in np.percentile(boot_rv_ndcg, [2.5, 97.5])] if n_v_valid > 0 else [np.nan, np.nan])
            v_rand_ci_p10.append([round(float(x), 4) for x in np.percentile(boot_rv_p10, [2.5, 97.5])] if n_v_valid > 0 else [np.nan, np.nan])

        exp2_res[r] = {
            "vague_steered_ndcg": v_steered_ndcg, "vague_steered_p10": v_steered_p10,
            "vague_rand_mean_ndcg": v_rand_ndcg_mean, "vague_rand_mean_p10": v_rand_p10_mean,
            "ci_95": {
                "steered_ndcg": v_ci_ndcg, "steered_p10": v_ci_p10,
                "rand_ndcg": v_rand_ci_ndcg, "rand_p10": v_rand_ci_p10,
            },
            "n_valid_bootstrap_resamples": v_valid_reps,
            "n_vague_queries": len(VAGUE_QUERIES),
            "vague_queries": VAGUE_QUERIES,
        }

        # Plot curves (Exp 1 and Exp 2 learned steering with CI band)
        ax = axes[idx]
        ax.plot(ALPHAS, s_ndcgs, "b-o", label="Specific Steered")
        ax.fill_between(ALPHAS, ci_lows, ci_highs, color="blue", alpha=0.2, label="Specific 95% CI")
        ax.plot(ALPHAS, r_means, "k--", label="Random Mean")
        ax.fill_between(ALPHAS, r_means, r_maxs, color="gray", alpha=0.2, label="Random Max")
        ax.axhline(bm25_ndcg, color="red", linestyle=":", label=f"BM25 ({bm25_ndcg:.3f})")

        v_ci_l = [c[0] for c in v_ci_ndcg]
        v_ci_h = [c[1] for c in v_ci_ndcg]
        ax.plot(ALPHAS, v_steered_ndcg, "g-s", label="Vague Steered")
        ax.fill_between(ALPHAS, v_ci_l, v_ci_h, color="green", alpha=0.15, label="Vague 95% CI")
        ax.set(title=r, xlabel="alpha", ylabel="nDCG@10" if idx == 0 else ""); ax.legend(fontsize=6)

        summary_rows.append({"Risk": r, "BM25 nDCG": round(bm25_ndcg, 4), "Unsteered (a=0)": round(s_ndcgs[0], 4), "Steered (a=1)": round(s_ndcgs[-1], 4), "Rand (a=1)": round(r_means[-1], 4), "Vague (a=1)": round(v_steered_ndcg[-1], 4)})

    exp2_res["n_vague_queries"] = len(VAGUE_QUERIES)
    exp2_res["vague_queries"] = VAGUE_QUERIES

    plt.tight_layout(); plt.savefig(results_dir / "retrieval_alpha_curves.png", dpi=150); plt.close()

    # Exp 3: Off-target matrix at alpha=0.5 with diagonal visually marked (5-query average)
    offtarget = np.zeros((len(RISKS), len(RISKS)))
    for i, r_i in enumerate(RISKS):
        scores_5 = [normalize(q_v + 0.5 * directions[r_i]) @ corpus_embs.T for q_v in q_vague_embs]
        for j, r_j in enumerate(RISKS):
            offtarget[i, j] = float(np.mean([calc_metrics(sc, test_df[r_j].values, K)[1] for sc in scores_5]))

    offtarget_df = pd.DataFrame(offtarget, index=RISKS, columns=RISKS)
    plt.figure(figsize=(7.5, 6))
    ax_heat = sns.heatmap(offtarget_df, annot=True, fmt=".3f", cmap="Blues")
    for d in range(len(RISKS)):
        ax_heat.add_patch(plt.Rectangle((d, d), 1, 1, fill=False, edgecolor="crimson", lw=3.0))
    plt.title("Off-target Vague Query nDCG@10 (alpha=0.5)\n[Red Border Diagonal = On-Target]")
    plt.xlabel("Measured Risk"); plt.ylabel("Steered Direction Risk")
    plt.tight_layout(); plt.savefig(results_dir / "offtarget_matrix.png", dpi=150); plt.close()

    # Exp 4: Neighborhood preservation (mean Jaccard of 10-NN)
    sub_size = min(2000, len(corpus_embs))
    idx_sub = rng.choice(len(corpus_embs), size=sub_size, replace=False)
    X_sub = corpus_embs[idx_sub]
    sim0 = X_sub @ corpus_embs.T; sim0[np.arange(sub_size), idx_sub] = -np.inf
    nn0 = np.argsort(-sim0, axis=1)[:, :K]

    nn_pres = {r: {} for r in RISKS}
    for r in RISKS:
        for a in [0.25, 0.5, 1.0]:
            s_corp = normalize(corpus_embs + a * directions[r])
            s_sim = s_corp[idx_sub] @ s_corp.T; s_sim[np.arange(sub_size), idx_sub] = -np.inf
            nn_s = np.argsort(-s_sim, axis=1)[:, :K]
            nn_pres[r][str(a)] = round(float(np.mean([len(set(nn0[m]) & set(nn_s[m])) / (2 * K - len(set(nn0[m]) & set(nn_s[m]))) for m in range(sub_size)])), 4)

    r_nn_pres = {}
    for a in [0.25, 0.5, 1.0]:
        r_j = []
        for rv in rand_vecs[:5]:
            r_corp = normalize(corpus_embs + a * rv)
            s_sim = r_corp[idx_sub] @ r_corp.T; s_sim[np.arange(sub_size), idx_sub] = -np.inf
            nn_s = np.argsort(-s_sim, axis=1)[:, :K]
            r_j.append(np.mean([len(set(nn0[m]) & set(nn_s[m])) / (2 * K - len(set(nn0[m]) & set(nn_s[m]))) for m in range(sub_size)]))
        r_nn_pres[str(a)] = round(float(np.mean(r_j)), 4)

    with open(results_dir / "retrieval_metrics.json", "w") as f:
        json.dump({
            "exp1_specific_queries": exp1_res,
            "exp2_vague_queries": exp2_res,
            "exp2_single_query_legacy": legacy_exp2,
            "exp3_offtarget_matrix": offtarget_df.to_dict(),
            "exp4_neighborhood_preservation": nn_pres,
            "exp4_random_control": r_nn_pres,
        }, f, indent=2)

    print("\n=== RETRIEVAL EVALUATION SUMMARY ===\n", pd.DataFrame(summary_rows).to_string(index=False))


if __name__ == "__main__":
    main()
