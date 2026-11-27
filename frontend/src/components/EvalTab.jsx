import React, { useEffect, useState } from "react";
import { fetchEval, fetchFaithfulness } from "../api";

function formatVal(v, digits = 4) {
  if (v == null || typeof v !== "number" || isNaN(v)) return "Not measured yet";
  return v.toFixed(digits);
}

function renderEmpty(source, note) {
  return (
    <div className="eval-card placeholder-card">
      <div className="eval-source">Source: <code>{source}</code></div>
      <p className="not-measured">Not measured yet</p>
      {note && <div className="eval-note">Note: {note}</div>}
    </div>
  );
}

export default function EvalTab() {
  const [evalData, setEvalData] = useState(null);
  const [faithData, setFaithData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.allSettled([fetchEval(), fetchFaithfulness()])
      .then(([e, f]) => {
        if (e.status === "fulfilled") setEvalData(e.value);
        if (f.status === "fulfilled") setFaithData(f.value);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="panel eval-panel"><p>Loading metrics...</p></div>;

  const mData = evalData?.["metrics.json"];
  const rData = evalData?.["retrieval_metrics.json"];
  const fData = faithData || evalData?.["faithfulness_metrics.json"];

  const exp1 = rData?.exp1_specific_queries;
  const exp2 = rData?.exp2_vague_queries;
  const exp3 = rData?.exp3_offtarget_matrix;
  const exp4 = rData?.exp4_neighborhood_preservation;
  const exp4Ctrl = rData?.exp4_random_control;
  const alphas = exp1 ? Object.values(exp1)[0]?.alphas || [0.0, 0.25, 0.5, 0.75, 1.0] : [0.0, 0.25, 0.5, 0.75, 1.0];

  return (
    <div className="panel eval-panel">
      <h2>Model Evaluation & Validation</h2>
      {evalData?.note && <div className="eval-banner-note">ℹ️ {evalData.note}</div>}

      {/* Static Limits Section */}
      <section className="eval-card limits-section">
        <h3>Success definition and limits</h3>
        <p>steering is controllable if the probe score moves monotonically with strength while a random vector of equal norm moves it much less; limits: linear probe, label-aligned queries, CIs reflect contract sampling only.</p>
      </section>

      {/* Test Set Overview */}
      <section className="eval-card">
        <div className="eval-source">Source: <code>results/metrics.json</code></div>
        <h3>Test Set Overview</h3>
        {mData?.placeholder || (!mData?.model_name && !mData?.num_test_contracts) ? renderEmpty("results/metrics.json", mData?.note) : (
          <div className="test-set-stats">
            <div><strong>Model:</strong> {mData.model_name || "Not measured yet"}</div>
            <div><strong>Seed:</strong> {mData.seed != null ? mData.seed : "Not measured yet"}</div>
            <div><strong>Test Contracts:</strong> {mData.num_test_contracts != null ? mData.num_test_contracts : "Not measured yet"}</div>
            <div><strong>Test Clauses:</strong> {mData.num_test_clauses != null ? mData.num_test_clauses : "Not measured yet"}</div>
            <div style={{ marginTop: 8 }}>
              <strong>Test Positives by Risk:</strong>{" "}
              {mData.probes ? Object.entries(mData.probes).map(([r, p]) => `${r}: ${p.positives ?? "Not measured yet"}`).join(" | ") : "Not measured yet"}
            </div>
          </div>
        )}
      </section>

      {/* Linear Probes Performance */}
      <section className="eval-card">
        <div className="eval-source">Source: <code>results/metrics.json</code></div>
        <h3>Probe Performance (Test Split)</h3>
        {mData?.placeholder || !mData?.probes ? renderEmpty("results/metrics.json", mData?.note) : (
          <table className="eval-table">
            <thead>
              <tr><th>Risk Category</th><th>ROC-AUC</th><th>Average Precision (AP)</th><th>Positives</th></tr>
            </thead>
            <tbody>
              {Object.entries(mData.probes || {}).map(([r, p]) => (
                <tr key={r}>
                  <td><strong>{r}</strong></td>
                  <td>{formatVal(p.roc_auc)}</td>
                  <td>{formatVal(p.ap)}</td>
                  <td>{p.positives ?? "Not measured yet"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Dose-Response Table */}
      <section className="eval-card">
        <div className="eval-source">Source: <code>results/metrics.json</code></div>
        <h3>Dose-Response Steering vs Random Control</h3>
        {mData?.placeholder || !mData?.dose_response ? renderEmpty("results/metrics.json", mData?.note) : (
          <table className="eval-table">
            <thead>
              <tr>
                <th>Risk Category</th>
                <th>Steered Rho (95% CI)</th>
                <th>Steered Effect</th>
                <th>Random Abs Effect Mean</th>
                <th>Random Abs Effect Max</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(mData.dose_response || {}).map(([r, d]) => (
                <tr key={r}>
                  <td><strong>{r}</strong></td>
                  <td>
                    {formatVal(d.steered_rho)}
                    {d.steered_rho_ci ? ` [${formatVal(d.steered_rho_ci[0])}, ${formatVal(d.steered_rho_ci[1])}]` : ""}
                  </td>
                  <td>{formatVal(d.steered_effect)}</td>
                  <td>{formatVal(d.random_abs_effect_mean)}</td>
                  <td>{formatVal(d.random_abs_effect_max)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Leakage Matrix */}
      <section className="eval-card">
        <div className="eval-source">Source: <code>results/metrics.json</code></div>
        <h3>Cross-Risk Probe Leakage Matrix</h3>
        <p className="eval-note" style={{ marginBottom: 6 }}>
          Rows = steered direction; Columns = measured risk. <strong>Diagonal = intended effect.</strong>
        </p>
        {mData?.placeholder || !mData?.leakage_matrix ? renderEmpty("results/metrics.json", mData?.note) : (
          <div className="table-scroll">
            <table className="eval-table heatmap-table">
              <thead>
                <tr>
                  <th>Steered \ Measured</th>
                  {Object.keys(mData.leakage_matrix).map((col) => <th key={col}>{col}</th>)}
                </tr>
              </thead>
              <tbody>
                {Object.keys(mData.leakage_matrix).map((steered) => (
                  <tr key={steered}>
                    <td><strong>{steered}</strong></td>
                    {Object.keys(mData.leakage_matrix).map((measured) => {
                      // Pandas to_dict orient='dict': outer key is column (measured), inner key is row (steered)
                      const val = mData.leakage_matrix[measured]?.[steered];
                      const isDiag = steered === measured;
                      const bg = typeof val === "number"
                        ? `rgba(${isDiag ? "37, 99, 235" : "239, 68, 68"}, ${Math.min(0.85, Math.max(0.08, Math.abs(val)))})`
                        : "transparent";
                      return (
                        <td
                          key={measured}
                          style={{
                            backgroundColor: bg,
                            color: typeof val === "number" && Math.abs(val) > 0.4 ? "#fff" : "inherit",
                            border: isDiag ? "2px solid #1d4ed8" : undefined,
                          }}
                        >
                          {typeof val === "number" ? val.toFixed(3) : "Not measured yet"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Retrieval Exp 1: Specific Queries */}
      <section className="eval-card">
        <div className="eval-source">Source: <code>results/retrieval_metrics.json</code></div>
        <h3>Experiment 1: Specific Query Steering (nDCG@10)</h3>
        {rData?.placeholder || !exp1 ? renderEmpty("results/retrieval_metrics.json", rData?.note) : (
          <div className="table-scroll">
            <table className="eval-table">
              <thead>
                <tr>
                  <th>Risk</th>
                  <th>BM25 Ref</th>
                  {alphas.map((a) => <th key={a}>Steered (α={a}) [95% CI]</th>)}
                  {alphas.map((a) => <th key={a}>Rand Mean (α={a})</th>)}
                  {alphas.map((a) => <th key={a}>Valid Reps (α={a})</th>)}
                </tr>
              </thead>
              <tbody>
                {Object.entries(exp1).map(([r, exp]) => (
                  <tr key={r}>
                    <td><strong>{r}</strong></td>
                    <td>{formatVal(exp.bm25_ndcg)}</td>
                    {alphas.map((_, i) => (
                      <td key={i}>
                        {formatVal(exp.steered_ndcg?.[i])}
                        {exp.ci_95?.[i] ? ` [${formatVal(exp.ci_95[i][0])}, ${formatVal(exp.ci_95[i][1])}]` : ""}
                      </td>
                    ))}
                    {alphas.map((_, i) => <td key={i}>{formatVal(exp.rand_mean?.[i])}</td>)}
                    {alphas.map((_, i) => <td key={i}>{exp.n_valid_bootstrap_resamples?.[i] ?? "Not measured yet"}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Retrieval Exp 2: Vague Queries */}
      <section className="eval-card">
        <div className="eval-source">Source: <code>results/retrieval_metrics.json</code></div>
        <h3>Experiment 2: Vague Query Steered Toward Own Risk</h3>
        {rData?.placeholder || !exp2 ? renderEmpty("results/retrieval_metrics.json", rData?.note) : (
          <div className="table-scroll">
            <table className="eval-table">
              <thead>
                <tr>
                  <th>Risk</th>
                  <th>Alpha</th>
                  <th>Steered nDCG@10 (95% CI)</th>
                  <th>Random Mean nDCG@10 (95% CI)</th>
                  <th>Steered P@10 (95% CI)</th>
                  <th>Random Mean P@10 (95% CI)</th>
                  <th>Valid Reps</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(exp2).flatMap(([r, exp]) =>
                  alphas.map((a, i) => (
                    <tr key={`${r}-${a}`}>
                      {i === 0 && <td rowSpan={alphas.length}><strong>{r}</strong></td>}
                      <td>α = {a}</td>
                      <td>
                        {formatVal(exp.vague_steered_ndcg?.[i])}
                        {exp.ci_95?.steered_ndcg?.[i] ? ` [${formatVal(exp.ci_95.steered_ndcg[i][0])}, ${formatVal(exp.ci_95.steered_ndcg[i][1])}]` : ""}
                      </td>
                      <td>
                        {formatVal(exp.vague_rand_mean_ndcg?.[i])}
                        {exp.ci_95?.rand_ndcg?.[i] ? ` [${formatVal(exp.ci_95.rand_ndcg[i][0])}, ${formatVal(exp.ci_95.rand_ndcg[i][1])}]` : ""}
                      </td>
                      <td>
                        {formatVal(exp.vague_steered_p10?.[i])}
                        {exp.ci_95?.steered_p10?.[i] ? ` [${formatVal(exp.ci_95.steered_p10[i][0])}, ${formatVal(exp.ci_95.steered_p10[i][1])}]` : ""}
                      </td>
                      <td>
                        {formatVal(exp.vague_rand_mean_p10?.[i])}
                        {exp.ci_95?.rand_p10?.[i] ? ` [${formatVal(exp.ci_95.rand_p10[i][0])}, ${formatVal(exp.ci_95.rand_p10[i][1])}]` : ""}
                      </td>
                      <td>{exp.n_valid_bootstrap_resamples?.[i] ?? "Not measured yet"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Retrieval Exp 3: Off-Target Matrix */}
      <section className="eval-card">
        <div className="eval-source">Source: <code>results/retrieval_metrics.json</code></div>
        <h3>Experiment 3: Off-Target Matrix (α = 0.5)</h3>
        <p className="eval-note" style={{ marginBottom: 6 }}>
          Rows = steered direction risk; Columns = measured risk. <strong>Diagonal = on-target.</strong>
        </p>
        {rData?.placeholder || !exp3 ? renderEmpty("results/retrieval_metrics.json", rData?.note) : (
          <div className="table-scroll">
            <table className="eval-table heatmap-table">
              <thead>
                <tr>
                  <th>Steered \ Measured</th>
                  {Object.keys(exp3).map((col) => <th key={col}>{col}</th>)}
                </tr>
              </thead>
              <tbody>
                {Object.keys(exp3).map((steered) => (
                  <tr key={steered}>
                    <td><strong>{steered}</strong></td>
                    {Object.keys(exp3).map((measured) => {
                      const val = exp3[measured]?.[steered];
                      const isDiag = steered === measured;
                      return (
                        <td
                          key={measured}
                          style={{
                            border: isDiag ? "2px solid #dc2626" : undefined,
                            backgroundColor: isDiag ? "#eff6ff" : undefined,
                          }}
                        >
                          {typeof val === "number" ? val.toFixed(3) : "Not measured yet"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Retrieval Exp 4: Neighborhood Preservation */}
      <section className="eval-card">
        <div className="eval-source">Source: <code>results/retrieval_metrics.json</code></div>
        <h3>Experiment 4: Neighborhood Preservation (10-NN Mean Jaccard)</h3>
        {rData?.placeholder || !exp4 ? renderEmpty("results/retrieval_metrics.json", rData?.note) : (
          <table className="eval-table">
            <thead>
              <tr><th>Condition</th><th>α = 0.25</th><th>α = 0.5</th><th>α = 1.0</th></tr>
            </thead>
            <tbody>
              {Object.entries(exp4).map(([r, vals]) => (
                <tr key={r}>
                  <td><strong>Steered {r}</strong></td>
                  <td>{formatVal(vals["0.25"])}</td>
                  <td>{formatVal(vals["0.5"])}</td>
                  <td>{formatVal(vals["1.0"])}</td>
                </tr>
              ))}
              {exp4Ctrl && (
                <tr style={{ background: "#f8fafc" }}>
                  <td><strong>Random Control</strong></td>
                  <td>{formatVal(exp4Ctrl["0.25"])}</td>
                  <td>{formatVal(exp4Ctrl["0.5"])}</td>
                  <td>{formatVal(exp4Ctrl["1.0"])}</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </section>

      {/* Faithfulness Metrics */}
      <section className="eval-card">
        <div className="eval-source">Source: <code>results/faithfulness_metrics.json</code></div>
        <h3>2D Semantic Map Faithfulness Metrics</h3>
        {fData?.placeholder || (!fData?.pca_unsteered && !fData?.metrics?.pca_unsteered) ? renderEmpty("results/faithfulness_metrics.json", fData?.note) : (
          <table className="eval-table">
            <thead>
              <tr><th>Condition</th><th>Shepard Corr</th><th>Trustworthiness</th><th>Continuity</th><th>10-NN Jaccard</th></tr>
            </thead>
            <tbody>
              {/* Unsteered PCA */}
              {(() => {
                const p = fData.pca_unsteered || fData.metrics?.pca_unsteered;
                if (!p) return null;
                const km = p.k_metrics?.["10"];
                return (
                  <tr>
                    <td><strong>Unsteered PCA</strong></td>
                    <td>{formatVal(p.shepard_correlation)}</td>
                    <td>{formatVal(km?.trustworthiness)}</td>
                    <td>{formatVal(km?.continuity)}</td>
                    <td>{formatVal(km?.mean_knn_jaccard ?? p.mean_distortion_10nn)}</td>
                  </tr>
                );
              })()}

              {/* Unsteered UMAP */}
              {(() => {
                const u = fData.umap_unsteered || fData.metrics?.umap_unsteered;
                const isObj = u && typeof u === "object";
                const km = isObj ? u.k_metrics?.["10"] : null;
                return (
                  <tr>
                    <td><strong>Unsteered UMAP</strong></td>
                    <td>{isObj ? formatVal(u.shepard_correlation) : "Not measured yet"}</td>
                    <td>{isObj ? formatVal(km?.trustworthiness) : "Not measured yet"}</td>
                    <td>{isObj ? formatVal(km?.continuity) : "Not measured yet"}</td>
                    <td>{isObj ? formatVal(km?.mean_knn_jaccard ?? u.mean_distortion_10nn) : "Not measured yet"}</td>
                  </tr>
                );
              })()}

              {/* Steered PCA along each risk direction */}
              {(() => {
                const steered = fData.pca_steered_alpha_0.5 || fData.metrics?.pca_steered_alpha_0.5;
                if (!steered || typeof steered !== "object") return null;
                return Object.entries(steered).map(([r, sm]) => {
                  const km = sm.k_metrics?.["10"];
                  return (
                    <tr key={r}>
                      <td><strong>Steered {r} (α = 0.5)</strong></td>
                      <td>{formatVal(sm.shepard_correlation)}</td>
                      <td>{formatVal(km?.trustworthiness)}</td>
                      <td>{formatVal(km?.continuity)}</td>
                      <td>{formatVal(km?.mean_knn_jaccard ?? sm.mean_distortion_10nn)}</td>
                    </tr>
                  );
                });
              })()}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
