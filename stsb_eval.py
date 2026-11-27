import json
from pathlib import Path
import matplotlib.pyplot as plt
import numpy as np
from scipy.stats import spearmanr
from sentence_transformers import SentenceTransformer
from datasets import load_dataset

SEED = 0
MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"
RISKS = ["auto_renewal", "termination", "liability", "penalty", "lock_in"]
ALPHAS = [0.0, 0.1, 0.25, 0.5, 1.0]
N_BOOTSTRAP = 1000
N_RANDOM_VECS = 20


def normalize(v):
    if v.ndim == 1:
        return v / max(float(np.linalg.norm(v)), 1e-12)
    return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-12)


def steer_sim(E1, E2, v, alpha):
    if alpha == 0.0:
        return np.sum(E1 * E2, axis=1)
    E1_s = normalize(E1 + alpha * v)
    E2_s = normalize(E2 + alpha * v)
    return np.sum(E1_s * E2_s, axis=1)


def main():
    rng = np.random.default_rng(SEED)
    results_dir = Path("results")
    results_dir.mkdir(exist_ok=True)

    # 1) Load STS-B dataset
    dataset_name = "glue"
    split = "validation"
    try:
        ds = load_dataset("glue", "stsb", split="validation")
        s1 = ds["sentence1"]
        s2 = ds["sentence2"]
        scores = np.array(ds["label"], dtype=float)
    except Exception as e:
        print(f"Failed to load glue/stsb ({e}); trying sentence-transformers/stsb test split...")
        dataset_name = "sentence-transformers/stsb"
        split = "test"
        ds = load_dataset("sentence-transformers/stsb", split="test")
        s1 = ds["sentence1"]
        s2 = ds["sentence2"]
        scores = np.array(ds["score"], dtype=float)

    n_pairs = len(s1)
    print(f"Loaded STS-B: {dataset_name} ({split}) with {n_pairs} pairs.")

    # 2) Encode sentences
    print("Encoding sentence pairs...")
    model = SentenceTransformer(MODEL_NAME)
    E1 = model.encode(s1, normalize_embeddings=True, show_progress_bar=False, batch_size=64)
    E2 = model.encode(s2, normalize_embeddings=True, show_progress_bar=False, batch_size=64)

    # 3) Load steering directions
    directions = np.load("directions.npy", allow_pickle=True).item()
    dim = E1.shape[1]

    # 4) Generate 20 random unit vectors
    rand_vecs = rng.standard_normal((N_RANDOM_VECS, dim))
    rand_vecs /= np.linalg.norm(rand_vecs, axis=1, keepdims=True)

    # Pre-generate bootstrap resample indices for paired CI
    b_indices = rng.choice(n_pairs, size=(N_BOOTSTRAP, n_pairs), replace=True)

    # 5) Random control evaluation across alphas
    print("Evaluating random control...")
    rand_spearmans = np.zeros((N_RANDOM_VECS, len(ALPHAS)))
    for r_idx, rv in enumerate(rand_vecs):
        for a_idx, alpha in enumerate(ALPHAS):
            sims = steer_sim(E1, E2, rv, alpha)
            rand_spearmans[r_idx, a_idx] = float(spearmanr(sims, scores)[0])

    rand_mean_curve = [round(float(x), 4) for x in rand_spearmans.mean(axis=0)]
    rand_min_curve = [round(float(x), 4) for x in rand_spearmans.min(axis=0)]
    rand_max_curve = [round(float(x), 4) for x in rand_spearmans.max(axis=0)]

    # 6) Evaluate risk steering across alphas
    print("Evaluating risk directions...")
    risk_results = {}
    summary_table = []

    # Unsteered similarity and base Spearman
    sims_unsteered = steer_sim(E1, E2, np.zeros(dim), 0.0)
    base_spearman = float(spearmanr(sims_unsteered, scores)[0])

    # Bootstrap for alpha=0
    b_rhos_0 = [float(spearmanr(sims_unsteered[idx], scores[idx])[0]) for idx in b_indices]
    ci_0 = [round(float(x), 4) for x in np.percentile(b_rhos_0, [2.5, 97.5])]

    plt.figure(figsize=(9, 6))

    for r in RISKS:
        v_r = directions[r]
        rhos = []
        sims_050 = None
        for a_idx, alpha in enumerate(ALPHAS):
            sims = steer_sim(E1, E2, v_r, alpha)
            rho = float(spearmanr(sims, scores)[0])
            rhos.append(round(rho, 4))
            if alpha == 0.5:
                sims_050 = sims

        # Bootstrap for alpha=0.5
        b_rhos_05 = [float(spearmanr(sims_050[idx], scores[idx])[0]) for idx in b_indices]
        ci_05 = [round(float(x), 4) for x in np.percentile(b_rhos_05, [2.5, 97.5])]

        risk_results[r] = {
            "spearman": rhos,
            "ci_95_alpha_0": ci_0,
            "ci_95_alpha_0.5": ci_05,
        }

        plt.plot(ALPHAS, rhos, marker="o", label=f"{r} (a=0.5: {rhos[3]:.4f})")

        row = {
            "Risk": r,
            "a=0.0": rhos[0],
            "CI @0.0": str(ci_0),
            "a=0.1": rhos[1],
            "a=0.25": rhos[2],
            "a=0.5": rhos[3],
            "CI @0.5": str(ci_05),
            "a=1.0": rhos[4],
        }
        summary_table.append(row)

    # Plot random band
    plt.plot(ALPHAS, rand_mean_curve, "k--", label=f"Random Mean (a=0.5: {rand_mean_curve[3]:.4f})")
    plt.fill_between(ALPHAS, rand_min_curve, rand_max_curve, color="gray", alpha=0.25, label="Random Band (min-max)")
    plt.xlabel("Steering Intensity (alpha)")
    plt.ylabel("Spearman Correlation with Gold Scores")
    plt.title(f"STS-B Quality Check across Steering Alphas ({n_pairs} pairs)")
    plt.legend(fontsize=8, loc="lower left")
    plt.grid(True, linestyle="--", alpha=0.6)
    plt.tight_layout()
    plt.savefig(results_dir / "stsb.png", dpi=150)
    plt.close()

    # Save results json
    out_data = {
        "dataset_name": dataset_name,
        "split": split,
        "n_pairs": n_pairs,
        "seed": SEED,
        "alphas": ALPHAS,
        "base_spearman": round(base_spearman, 4),
        "ci_95_alpha_0": ci_0,
        "risks": risk_results,
        "random_control": {
            "mean": rand_mean_curve,
            "min": rand_min_curve,
            "max": rand_max_curve,
        },
    }
    with open(results_dir / "stsb_metrics.json", "w") as f:
        json.dump(out_data, f, indent=2)

    import pandas as pd
    print("\n=== STS-B EVALUATION SUMMARY ===")
    print(pd.DataFrame(summary_table).to_string(index=False))
    print("\nRandom Control Mean:", rand_mean_curve)
    print("Random Control Min :", rand_min_curve)


if __name__ == "__main__":
    main()
