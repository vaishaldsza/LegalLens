import json
from pathlib import Path
import joblib
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
from scipy.stats import spearmanr
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, roc_auc_score

SEED = 0
MODEL_NAME = "all-MiniLM-L6-v2"
RISKS = ["auto_renewal", "termination", "liability", "penalty", "lock_in"]
ALPHAS = np.linspace(-1, 1, 11)
N_RANDOM_VECS, N_BOOTSTRAP = 20, 200


def steer(E, v, a):
    s = E + a * v
    return s / np.maximum(np.linalg.norm(s, axis=1, keepdims=True), 1e-12)


def main():
    np.random.seed(SEED)
    rng = np.random.default_rng(SEED)
    results_dir = Path("results")
    results_dir.mkdir(exist_ok=True)

    df = pd.read_parquet("clauses.parquet")
    emb_f = f"embeddings_{MODEL_NAME.replace('/', '_')}.npy"
    embeddings = np.load(emb_f if Path(emb_f).exists() else "embeddings.npy")

    # Assert steer, probe, and test contracts are disjoint
    splits = {s: set(df[df["split"] == s]["contract"]) for s in ["steer", "probe", "test"]}
    assert splits["steer"].isdisjoint(splits["probe"]) and splits["steer"].isdisjoint(splits["test"]), "Steer overlap!"
    assert splits["probe"].isdisjoint(splits["test"]), "Probe and test overlap!"

    # 1) Steering directions (STEER split ONLY)
    st_idx = df["split"] == "steer"
    E_steer, directions = embeddings[st_idx], {}
    print("--- Steering Directions (Steer Split) ---")
    for r in RISKS:
        pos = (df.loc[st_idx, r] == 1).values
        print(f"Risk '{r}': {pos.sum()} positives used")
        v = E_steer[pos].mean(axis=0) - E_steer[~pos].mean(axis=0)
        directions[r] = v / np.linalg.norm(v)
    np.save("directions.npy", directions)
    np.save(results_dir / "directions.npy", directions)

    # 2) Probes (PROBE split ONLY)
    pr_idx = df["split"] == "probe"
    X_probe, probes = embeddings[pr_idx], {}
    for r in RISKS:
        probes[r] = LogisticRegression(max_iter=2000, class_weight="balanced", random_state=SEED).fit(
            X_probe, df.loc[pr_idx, r].values
        )
    joblib.dump(probes, results_dir / "probes.joblib")

    # 3) Probe sanity check (TEST split)
    test_df = df[df["split"] == "test"].reset_index(drop=True)
    X_test = embeddings[df["split"] == "test"]
    n_contracts = test_df["contract"].nunique()
    print(f"\n--- Test: {n_contracts} contracts, {len(test_df)} clauses ---")

    metrics_probes = {}
    for r in RISKS:
        y_test, prob = test_df[r].values, probes[r].predict_proba(X_test)[:, 1]
        if y_test.sum() < 20:
            print(f"WARNING: Risk '{r}' has < 20 test positives ({int(y_test.sum())})")
        auc, ap = roc_auc_score(y_test, prob), average_precision_score(y_test, prob)
        base_rate = float(y_test.sum() / len(test_df))
        metrics_probes[r] = {
            "roc_auc": round(float(auc), 4),
            "ap": round(float(ap), 4),
            "positives": int(y_test.sum()),
            "base_rate": round(base_rate, 4),
        }
        print(f"Probe {r:14s} | ROC-AUC: {auc:.4f} | AP: {ap:.4f} | Base Rate: {base_rate:.4f} | Positives: {int(y_test.sum())}")

    # 4 & 5) Dose-response, Random Control & Bootstrap (TEST split)
    rand_vecs = rng.standard_normal((N_RANDOM_VECS, embeddings.shape[1]))
    rand_vecs /= np.linalg.norm(rand_vecs, axis=1, keepdims=True)
    uniq_c, c_inv = np.unique(test_df["contract"].values, return_inverse=True)
    c2rows = [np.where(c_inv == i)[0] for i in range(len(uniq_c))]

    unsteered = {r: float(probes[r].predict_proba(X_test)[:, 1].mean()) for r in RISKS}
    dose_metrics = {}
    fig, axes = plt.subplots(1, 5, figsize=(20, 4), sharey=True)

    for i, r in enumerate(RISKS):
        s_probs = np.array([probes[r].predict_proba(steer(X_test, directions[r], a))[:, 1] for a in ALPHAS])
        mean_curve = s_probs.mean(axis=1)
        rho = float(spearmanr(ALPHAS, mean_curve)[0])

        r_curves = np.array([[probes[r].predict_proba(steer(X_test, rv, a))[:, 1].mean() for a in ALPHAS] for rv in rand_vecs])
        r_rhos = [float(spearmanr(ALPHAS, rc)[0]) for rc in r_curves]

        b_curves = np.zeros((N_BOOTSTRAP, len(ALPHAS)))
        b_rhos = []
        for b in range(N_BOOTSTRAP):
            rows = np.concatenate([c2rows[c] for c in rng.choice(len(uniq_c), size=len(uniq_c), replace=True)])
            bc = s_probs[:, rows].mean(axis=1)
            b_curves[b] = bc
            b_rhos.append(float(spearmanr(ALPHAS, bc)[0]))

        ci_l, ci_h = np.percentile(b_curves, [2.5, 97.5], axis=0)
        rho_ci = [round(float(x), 4) for x in np.percentile(b_rhos, [2.5, 97.5])]
        effect = float(mean_curve[-1] - mean_curve[0])
        r_effects = np.abs(r_curves[:, -1] - r_curves[:, 0])

        # Effects at alpha=0.25 and alpha=0.5
        p_025 = float(probes[r].predict_proba(steer(X_test, directions[r], 0.25))[:, 1].mean())
        p_050 = float(probes[r].predict_proba(steer(X_test, directions[r], 0.50))[:, 1].mean())
        s_eff_025 = float(p_025 - unsteered[r])
        s_eff_050 = float(p_050 - unsteered[r])

        r_diff_025 = np.abs([float(probes[r].predict_proba(steer(X_test, rv, 0.25))[:, 1].mean()) - unsteered[r] for rv in rand_vecs])
        r_diff_050 = np.abs([float(probes[r].predict_proba(steer(X_test, rv, 0.50))[:, 1].mean()) - unsteered[r] for rv in rand_vecs])

        dose_metrics[r] = {
            "steered_rho": round(rho, 4), "steered_rho_ci": rho_ci,
            "random_abs_rho_mean": round(float(np.mean(np.abs(r_rhos))), 4),
            "steered_effect": round(effect, 4),
            "random_abs_effect_mean": round(float(r_effects.mean()), 4),
            "random_abs_effect_max": round(float(r_effects.max()), 4),
            "steered_effect_at_0.25": round(s_eff_025, 4),
            "steered_effect_at_0.5": round(s_eff_050, 4),
            "random_abs_effect_mean_at_0.25": round(float(r_diff_025.mean()), 4),
            "random_abs_effect_max_at_0.25": round(float(r_diff_025.max()), 4),
            "random_abs_effect_mean_at_0.5": round(float(r_diff_050.mean()), 4),
            "random_abs_effect_max_at_0.5": round(float(r_diff_050.max()), 4),
        }

        ax = axes[i]
        ax.plot(ALPHAS, mean_curve, "b-o", label=f"Steered (rho={rho:.2f})")
        ax.fill_between(ALPHAS, ci_l, ci_h, color="blue", alpha=0.2, label="95% CI")
        ax.plot(ALPHAS, r_curves.mean(axis=0), "k--", label=f"Random (rho={np.mean(r_rhos):.2f})")
        ax.fill_between(ALPHAS, r_curves.min(axis=0), r_curves.max(axis=0), color="gray", alpha=0.2, label="Random Band")
        ax.set(title=r, xlabel="alpha", ylabel="Mean P(risk)" if i == 0 else "")
        ax.legend(fontsize=7)

    plt.tight_layout()
    plt.savefig(results_dir / "dose_response.png", dpi=150)
    plt.close()

    # 6) Leakage matrix (TEST split, alpha=0.5)
    unsteered = {r: probes[r].predict_proba(X_test)[:, 1].mean() for r in RISKS}
    leakage = np.zeros((len(RISKS), len(RISKS)))
    for i, r_i in enumerate(RISKS):
        steered_X = steer(X_test, directions[r_i], 0.5)
        for j, r_j in enumerate(RISKS):
            leakage[i, j] = probes[r_j].predict_proba(steered_X)[:, 1].mean() - unsteered[r_j]

    leakage_df = pd.DataFrame(leakage, index=RISKS, columns=RISKS)
    leakage_df.to_csv(results_dir / "leakage.csv")
    plt.figure(figsize=(7, 6))
    sns.heatmap(leakage_df, annot=True, fmt="+.3f", cmap="coolwarm", center=0)
    plt.title("Leakage Matrix (Steered alpha=0.5 - unsteered)")
    plt.xlabel("Measured Risk"), plt.ylabel("Steered Risk")
    plt.tight_layout()
    plt.savefig(results_dir / "leakage.png", dpi=150)
    plt.close()

    # 7) Output metrics.json & Summary table
    leakage_random = {
        "abs_mean": {r: dose_metrics[r]["random_abs_effect_mean_at_0.5"] for r in RISKS},
        "abs_max": {r: dose_metrics[r]["random_abs_effect_max_at_0.5"] for r in RISKS},
    }

    with open(results_dir / "metrics.json", "w") as f:
        json.dump({
            "model_name": MODEL_NAME, "seed": SEED, "num_test_contracts": n_contracts, "num_test_clauses": len(test_df),
            "probes": metrics_probes, "dose_response": dose_metrics, "leakage_matrix": leakage_df.to_dict(),
            "leakage_random": leakage_random,
        }, f, indent=2)

    summary = pd.DataFrame([{
        "Risk": r, "AUC": metrics_probes[r]["roc_auc"], "AP": metrics_probes[r]["ap"],
        "Steered Rho": dose_metrics[r]["steered_rho"], "Rho 95% CI": str(dose_metrics[r]["steered_rho_ci"]),
        "Steered Effect": dose_metrics[r]["steered_effect"],
        "Random Max Effect": dose_metrics[r]["random_abs_effect_max"],
    } for r in RISKS])
    print("\n=== SUMMARY EVALUATION ===\n", summary.to_string(index=False))

    new_summary = pd.DataFrame([{
        "Risk": r,
        "Base Rate": metrics_probes[r]["base_rate"],
        "Steered @0.25": dose_metrics[r]["steered_effect_at_0.25"],
        "Rand Max @0.25": dose_metrics[r]["random_abs_effect_max_at_0.25"],
        "Steered @0.5": dose_metrics[r]["steered_effect_at_0.5"],
        "Rand Max @0.5": dose_metrics[r]["random_abs_effect_max_at_0.5"],
    } for r in RISKS])
    print("\n=== NEW VALUES (Part A) ===\n", new_summary.to_string(index=False))
    print("\n=== RANDOM LEAKAGE BASELINE ===\n", json.dumps(leakage_random, indent=2))


if __name__ == "__main__":
    main()
