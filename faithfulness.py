import json
from pathlib import Path
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy.stats import spearmanr
from sklearn.decomposition import PCA
from sklearn.manifold import trustworthiness

SEED = 0
MODEL_NAME = "all-MiniLM-L6-v2"
RISKS = ["auto_renewal", "termination", "liability", "penalty", "lock_in"]
MAX_POINTS = 2000
MAX_PAIRS = 500000


def normalize(v):
    if v.ndim == 1:
        return v / max(float(np.linalg.norm(v)), 1e-12)
    return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-12)


def project_and_score(X, method="pca", seed=SEED):
    """Exposed function: projects X to 2D and computes faithfulness metrics."""
    rng = np.random.default_rng(seed)
    N = len(X)
    if method == "pca":
        X2d = PCA(n_components=2, random_state=seed).fit_transform(X)
    elif method == "umap":
        try:
            import umap
            X2d = umap.UMAP(n_components=2, n_neighbors=15, random_state=seed).fit_transform(X)
        except ImportError:
            print("Notice: umap-learn not installed; skipping UMAP projection.")
            return None, {}
    else:
        raise ValueError(f"Unknown projection method: {method}")

    # Pairwise distances
    sims_high = X @ X.T
    dists_high = np.clip(1.0 - sims_high, 0.0, 2.0)
    dists_2d = np.linalg.norm(X2d[:, None, :] - X2d[None, :, :], axis=2)

    sims_high_noself = sims_high.copy()
    np.fill_diagonal(sims_high_noself, -np.inf)
    dists_2d_noself = dists_2d.copy()
    np.fill_diagonal(dists_2d_noself, np.inf)

    k_metrics = {}
    for k in [5, 10, 20]:
        tw = float(trustworthiness(X, X2d, n_neighbors=k, metric="cosine"))
        ct = float(trustworthiness(X2d, X, n_neighbors=k, metric="euclidean"))
        nn_high = np.argsort(-sims_high_noself, axis=1)[:, :k]
        nn_2d = np.argsort(dists_2d_noself, axis=1)[:, :k]
        jaccs = [len(set(nn_high[i]) & set(nn_2d[i])) / (2 * k - len(set(nn_high[i]) & set(nn_2d[i]))) for i in range(N)]
        k_metrics[str(k)] = {"trustworthiness": round(tw, 4), "continuity": round(ct, 4), "mean_knn_jaccard": round(float(np.mean(jaccs)), 4)}

    # Shepard correlation (Spearman of distances, max 500k random pairs)
    n_pairs = min(MAX_PAIRS, N * (N - 1) // 2)
    triu_i, triu_j = np.triu_indices(N, k=1)
    if len(triu_i) > n_pairs:
        pair_idx = rng.choice(len(triu_i), size=n_pairs, replace=False)
        p_i, p_j = triu_i[pair_idx], triu_j[pair_idx]
    else:
        p_i, p_j = triu_i, triu_j
    shepard_rho, _ = spearmanr(dists_high[p_i, p_j], dists_2d[p_i, p_j])

    # 10-NN per-point distortion: 1 - Jaccard(10-NN)
    nn_high_10 = np.argsort(-sims_high_noself, axis=1)[:, :10]
    nn_2d_10 = np.argsort(dists_2d_noself, axis=1)[:, :10]
    distortion = np.array([1.0 - (len(set(nn_high_10[i]) & set(nn_2d_10[i])) / (20 - len(set(nn_high_10[i]) & set(nn_2d_10[i])))) for i in range(N)])

    metrics = {
        "k_metrics": k_metrics,
        "shepard_correlation": round(float(shepard_rho), 4),
        "mean_distortion_10nn": round(float(np.mean(distortion)), 4),
        "distortion": distortion,
    }
    return X2d, metrics


def main():
    rng = np.random.default_rng(SEED)
    results_dir = Path("results")
    results_dir.mkdir(exist_ok=True)

    df = pd.read_parquet("clauses.parquet")
    test_mask = df["split"] == "test"
    emb_f = f"embeddings_{MODEL_NAME.replace('/', '_')}.npy"
    embeddings = np.load(emb_f if Path(emb_f).exists() else "embeddings.npy")
    test_embs = embeddings[test_mask]
    directions = np.load("directions.npy", allow_pickle=True).item()

    sub_size = min(MAX_POINTS, len(test_embs))
    idx_sub = rng.choice(len(test_embs), size=sub_size, replace=False)
    X = test_embs[idx_sub]
    print(f"Loaded {len(test_embs)} test embeddings; evaluating {sub_size} sample points.")

    # 1) Unsteered PCA projection & metrics
    X2d_pca, pca_metrics = project_and_score(X, method="pca", seed=SEED)
    distortion_pca = pca_metrics.pop("distortion")
    np.save("distortion.npy", distortion_pca)
    np.save(results_dir / "distortion.npy", distortion_pca)

    # 2) Unsteered UMAP projection & metrics (if umap installed)
    X2d_umap, umap_metrics = project_and_score(X, method="umap", seed=SEED)
    if umap_metrics and "distortion" in umap_metrics:
        umap_metrics.pop("distortion")

    # 3) Steered corpus at alpha=0.5 along each risk direction
    steered_metrics = {}
    for r in RISKS:
        v_r = directions[r]
        X_steered = normalize(X + 0.5 * v_r)
        _, s_met = project_and_score(X_steered, method="pca", seed=SEED)
        s_met.pop("distortion")
        steered_metrics[r] = s_met

    # 4) Scatter plot of 2D map colored by distortion
    plt.figure(figsize=(8, 6))
    sc = plt.scatter(X2d_pca[:, 0], X2d_pca[:, 1], c=distortion_pca, cmap="viridis", s=15, alpha=0.8)
    plt.colorbar(sc, label="Distortion (1 - Jaccard@10)")
    plt.title(f"PCA 2D Map Distortion (Test Split, N={sub_size})")
    plt.xlabel("PC 1"), plt.ylabel("PC 2")
    plt.tight_layout()
    plt.savefig(results_dir / "map_distortion.png", dpi=150)
    plt.close()

    # 5) Save metrics JSON
    out_metrics = {
        "model_name": MODEL_NAME, "seed": SEED, "n_samples": sub_size,
        "pca_unsteered": pca_metrics,
        "umap_unsteered": umap_metrics if umap_metrics else "skipped (not installed)",
        "pca_steered_alpha_0.5": steered_metrics,
    }
    with open(results_dir / "faithfulness_metrics.json", "w") as f:
        json.dump(out_metrics, f, indent=2)

    # 6) Console summary table
    summary_rows = [{
        "Condition": "Unsteered (PCA)",
        "Shepard Rho": pca_metrics["shepard_correlation"],
        "Mean Dist (10-NN)": pca_metrics["mean_distortion_10nn"],
        "Trust (k=10)": pca_metrics["k_metrics"]["10"]["trustworthiness"],
        "Cont (k=10)": pca_metrics["k_metrics"]["10"]["continuity"],
        "Jacc (k=10)": pca_metrics["k_metrics"]["10"]["mean_knn_jaccard"],
    }]
    for r in RISKS:
        sm = steered_metrics[r]
        summary_rows.append({
            "Condition": f"Steered {r} a=0.5",
            "Shepard Rho": sm["shepard_correlation"],
            "Mean Dist (10-NN)": sm["mean_distortion_10nn"],
            "Trust (k=10)": sm["k_metrics"]["10"]["trustworthiness"],
            "Cont (k=10)": sm["k_metrics"]["10"]["continuity"],
            "Jacc (k=10)": sm["k_metrics"]["10"]["mean_knn_jaccard"],
        })
    print("\n=== FAITHFULNESS EVALUATION SUMMARY ===")
    print(pd.DataFrame(summary_rows).to_string(index=False))


if __name__ == "__main__":
    main()
