import React, { useEffect, useState } from "react";
import { fetchEval, fetchFaithfulness, fetchRisks } from "../api";
import AmbiguityEvalTab from "./AmbiguityEvalTab";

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

export default function EvalTab({ risks: propRisks }) {
  const [evalData, setEvalData] = useState(null);
  const [faithData, setFaithData] = useState(null);
  const [fetchedRisks, setFetchedRisks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exp1View, setExp1View] = useState("steered");

  useEffect(() => {
    Promise.allSettled([fetchEval(), fetchFaithfulness(), fetchRisks()])
      .then(([e, f, r]) => {
        if (e.status === "fulfilled") setEvalData(e.value);
        if (f.status === "fulfilled") setFaithData(f.value);
        if (r.status === "fulfilled") setFetchedRisks(r.value?.risks || []);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="panel eval-panel"><p>Loading metrics...</p></div>;

  const defaultRisks = ["auto_renewal", "termination", "liability", "penalty", "lock_in"];
  const riskIds = (propRisks && propRisks.length > 0)
    ? propRisks.map((r) => r.id)
    : (fetchedRisks.length > 0 ? fetchedRisks.map((r) => r.id) : defaultRisks);

  const mData = evalData?.["metrics.json"];
  const rData = evalData?.["retrieval_metrics.json"];
  const sData = evalData?.["stsb_metrics.json"];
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
      {evalData?.note && (
        <div className="eval-banner-note" style={{ display: "flex", alignItems: "center" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginRight: 8 }}>
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="16" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12.01" y2="8" />
          </svg>
          <span>{evalData.note}</span>
        </div>
      )}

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
          <div className="table-scroll">
            <table className="eval-table">
              <thead>
                <tr><th>Risk Category</th><th>ROC-AUC</th><th>Average Precision (AP)</th><th>Positives</th><th>Base Rate</th></tr>
              </thead>
              <tbody>
                {Object.entries(mData.probes || {}).map(([r, p]) => (
                  <tr key={r}>
                    <td><strong>{r}</strong></td>
                    <td>{formatVal(p.roc_auc)}</td>
                    <td>{formatVal(p.ap)}</td>
                    <td>{p.positives ?? "Not measured yet"}</td>
                    <td>{formatVal(p.base_rate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Dose-Response Table */}
      <section className="eval-card">
        <div className="eval-source">Source: <code>results/metrics.json</code></div>
        <h3>Dose-Response Steering vs Random Control</h3>
        {mData?.placeholder || !mData?.dose_response ? renderEmpty("results/metrics.json", mData?.note) : (
          <div className="table-scroll">
            <table className="eval-table">
              <thead>
                <tr>
                  <th>Risk Category</th>
                  <th>Steered Rho (95% CI)</th>
                  <th>Steered Effect</th>
                  <th>Steered @0.25</th>
                  <th>Rand Mean @0.25</th>
                  <th>Rand Max @0.25</th>
                  <th>Steered @0.50</th>
                  <th>Rand Mean @0.50</th>
                  <th>Rand Max @0.50</th>
                  <th>Random Abs Mean</th>
                  <th>Random Abs Max</th>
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
                    <td>{formatVal(d["steered_effect_at_0.25"])}</td>
                    <td>{formatVal(d["random_abs_effect_mean_at_0.25"])}</td>
                    <td>{formatVal(d["random_abs_effect_max_at_0.25"])}</td>
                    <td>{formatVal(d["steered_effect_at_0.5"])}</td>
                    <td>{formatVal(d["random_abs_effect_mean_at_0.5"])}</td>
                    <td>{formatVal(d["random_abs_effect_max_at_0.5"])}</td>
                    <td>{formatVal(d.random_abs_effect_mean)}</td>
                    <td>{formatVal(d.random_abs_effect_max)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
          <>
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

            {/* Random vector reference */}
            {mData?.leakage_random && (
              <div style={{ marginTop: 12 }}>
                <h4>Random Vector Baseline (α = 0.5)</h4>
                <table className="eval-table">
                  <thead>
                    <tr><th>Measured Risk</th><th>Random Abs Mean</th><th>Random Abs Max</th></tr>
                  </thead>
                  <tbody>
                    {riskIds.map((r) => (
                      <tr key={r}>
                        <td><strong>{r}</strong></td>
                        <td>{formatVal(mData.leakage_random.abs_mean?.[r])}</td>
                        <td>{formatVal(mData.leakage_random.abs_max?.[r])}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>

      {/* STS-B Benchmark */}
      <section className="eval-card">
        <div className="eval-source">Source: <code>results/stsb_metrics.json</code></div>
        <h3>STS-B Quality Check (Semantic Preservation)</h3>
        <p className="eval-note">General-text benchmark; both sentences get the same shift, so this is a gentle test.</p>
        {sData?.placeholder || !sData?.risks ? renderEmpty("results/stsb_metrics.json", sData?.note) : (
          <>
            <div className="test-set-stats" style={{ marginBottom: 12 }}>
              <div><strong>Dataset:</strong> {sData.dataset_name} ({sData.split})</div>
              <div><strong>Sentence Pairs:</strong> {sData.n_pairs}</div>
              <div>
                <strong>Base Spearman (α=0):</strong> {formatVal(sData.base_spearman)}{" "}
                {sData.ci_95_alpha_0 ? `[${formatVal(sData.ci_95_alpha_0[0])}, ${formatVal(sData.ci_95_alpha_0[1])}]` : ""}
              </div>
            </div>
            <div className="table-scroll">
              <table className="eval-table">
                <thead>
                  <tr>
                    <th>Condition</th>
                    <th>α = 0.0 (95% CI)</th>
                    <th>α = 0.1</th>
                    <th>α = 0.25</th>
                    <th>α = 0.5 (95% CI)</th>
                    <th>α = 1.0</th>
                  </tr>
                </thead>
                <tbody>
                  {riskIds.map((r) => {
                    const rd = sData.risks?.[r];
                    if (!rd) return null;
                    const ci05 = rd["ci_95_alpha_0.5"] || rd.ci_95_alpha_0_5;
                    return (
                      <tr key={r}>
                        <td><strong>{r}</strong></td>
                        <td>
                          {formatVal(rd.spearman?.[0])}
                          {rd.ci_95_alpha_0 ? ` [${formatVal(rd.ci_95_alpha_0[0])}, ${formatVal(rd.ci_95_alpha_0[1])}]` : ""}
                        </td>
                        <td>{formatVal(rd.spearman?.[1])}</td>
                        <td>{formatVal(rd.spearman?.[2])}</td>
                        <td>
                          {formatVal(rd.spearman?.[3])}
                          {ci05 ? ` [${formatVal(ci05[0])}, ${formatVal(ci05[1])}]` : ""}
                        </td>
                        <td>{formatVal(rd.spearman?.[4])}</td>
                      </tr>
                    );
                  })}
                  {sData.random_control && (
                    <tr style={{ background: "#f8fafc" }}>
                      <td><strong>Random Control</strong></td>
                      {[0, 1, 2, 3, 4].map((i) => (
                        <td key={i}>
                          {formatVal(sData.random_control.mean?.[i])}
                          {sData.random_control.min && sData.random_control.max
                            ? ` [${formatVal(sData.random_control.min[i])}, ${formatVal(sData.random_control.max[i])}]`
                            : ""}
                        </td>
                      ))}
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Retrieval Exp 1: Specific Queries */}
      <section className="eval-card">
        <div className="eval-source">Source: <code>results/retrieval_metrics.json</code></div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "14px" }}>
          <h3 style={{ margin: 0 }}>Experiment 1: Specific Query Steering (nDCG@10)</h3>
          <div className="exp1-toggle-pills" style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => setExp1View("steered")}
              className={`filter-btn ${exp1View === "steered" ? "active" : ""}`}
              style={{ fontSize: "0.78rem", padding: "5px 12px" }}
            >
              Steered nDCG@10 (95% CI)
            </button>
            <button
              type="button"
              onClick={() => setExp1View("rand")}
              className={`filter-btn ${exp1View === "rand" ? "active" : ""}`}
              style={{ fontSize: "0.78rem", padding: "5px 12px" }}
            >
              Random Baseline Mean
            </button>
            <button
              type="button"
              onClick={() => setExp1View("reps")}
              className={`filter-btn ${exp1View === "reps" ? "active" : ""}`}
              style={{ fontSize: "0.78rem", padding: "5px 12px" }}
            >
              Bootstrap Valid Reps
            </button>
            <button
              type="button"
              onClick={() => setExp1View("all")}
              className={`filter-btn ${exp1View === "all" ? "active" : ""}`}
              style={{ fontSize: "0.78rem", padding: "5px 12px" }}
            >
              Full Comparison (All Columns)
            </button>
          </div>
        </div>

        {rData?.placeholder || !exp1 ? renderEmpty("results/retrieval_metrics.json", rData?.note) : (
          <div className="table-scroll">
            <table className="eval-table">
              <thead>
                <tr>
                  <th style={{ position: "sticky", left: 0, zIndex: 2, background: "#f8fafc" }}>Risk</th>
                  <th>BM25 Ref</th>
                  {(exp1View === "steered" || exp1View === "all") &&
                    alphas.map((a) => <th key={`st_${a}`}>Steered (α={a}) [95% CI]</th>)}
                  {(exp1View === "rand" || exp1View === "all") &&
                    alphas.map((a) => <th key={`rnd_${a}`}>Rand Mean (α={a})</th>)}
                  {(exp1View === "reps" || exp1View === "all") &&
                    alphas.map((a) => <th key={`rep_${a}`}>Valid Reps (α={a})</th>)}
                </tr>
              </thead>
              <tbody>
                {riskIds.map((r) => {
                  const exp = exp1[r];
                  if (!exp) return null;
                  return (
                    <tr key={r}>
                      <td style={{ position: "sticky", left: 0, zIndex: 1, background: "#ffffff" }}>
                        <strong>{r}</strong>
                      </td>
                      <td>{formatVal(exp.bm25_ndcg)}</td>
                      {(exp1View === "steered" || exp1View === "all") &&
                        alphas.map((_, i) => (
                          <td key={`st_${i}`}>
                            {formatVal(exp.steered_ndcg?.[i])}
                            {exp.ci_95?.[i] ? ` [${formatVal(exp.ci_95[i][0])}, ${formatVal(exp.ci_95[i][1])}]` : ""}
                          </td>
                        ))}
                      {(exp1View === "rand" || exp1View === "all") &&
                        alphas.map((_, i) => <td key={`rnd_${i}`}>{formatVal(exp.rand_mean?.[i])}</td>)}
                      {(exp1View === "reps" || exp1View === "all") &&
                        alphas.map((_, i) => (
                          <td key={`rep_${i}`}>{exp.n_valid_bootstrap_resamples?.[i] ?? "Not measured yet"}</td>
                        ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Retrieval Exp 2: Vague Queries */}
      <section className="eval-card">
        <div className="eval-source">Source: <code>results/retrieval_metrics.json</code></div>
        <h3>Experiment 2: Vague Query Steered Toward Own Risk</h3>
        <p className="eval-note">
          averaged over {exp2?.n_vague_queries || exp2?.[riskIds[0]]?.n_vague_queries || 5} vague queries
        </p>
        {rData?.placeholder || !exp2 ? renderEmpty("results/retrieval_metrics.json", rData?.note) : (
          <>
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
                  {riskIds.flatMap((r) => {
                    const exp = exp2[r];
                    if (!exp) return [];
                    return alphas.map((a, i) => (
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
                    ));
                  })}
                </tbody>
              </table>
            </div>

            {/* Vague query strings */}
            {(() => {
              const queries = exp2.vague_queries || exp2[riskIds[0]]?.vague_queries;
              if (!queries || !Array.isArray(queries)) return null;
              return (
                <div style={{ marginTop: 10, fontSize: "0.85rem", color: "#475569" }}>
                  <strong>Vague query strings ({queries.length}):</strong>
                  <ul style={{ margin: "4px 0 0 18px", padding: 0 }}>
                    {queries.map((q, idx) => (
                      <li key={idx}>"{q}"</li>
                    ))}
                  </ul>
                </div>
              );
            })()}

            {/* Single query legacy collapsed section */}
            {rData?.exp2_single_query_legacy && (
              <details style={{ marginTop: 12 }}>
                <summary style={{ cursor: "pointer", fontWeight: 600, color: "#64748b" }}>
                  single query (fragile)
                </summary>
                <div className="table-scroll" style={{ marginTop: 8 }}>
                  <table className="eval-table">
                    <thead>
                      <tr>
                        <th>Risk</th>
                        <th>Alpha</th>
                        <th>Steered nDCG@10 (95% CI)</th>
                        <th>Random Mean nDCG@10</th>
                        <th>Steered P@10</th>
                      </tr>
                    </thead>
                    <tbody>
                      {riskIds.flatMap((r) => {
                        const leg = rData.exp2_single_query_legacy[r];
                        if (!leg) return [];
                        return alphas.map((a, i) => (
                          <tr key={`leg-${r}-${a}`}>
                            {i === 0 && <td rowSpan={alphas.length}><strong>{r}</strong></td>}
                            <td>α = {a}</td>
                            <td>
                              {formatVal(leg.vague_steered_ndcg?.[i])}
                              {leg.ci_95?.steered_ndcg?.[i] ? ` [${formatVal(leg.ci_95.steered_ndcg[i][0])}, ${formatVal(leg.ci_95.steered_ndcg[i][1])}]` : ""}
                            </td>
                            <td>{formatVal(leg.vague_rand_mean_ndcg?.[i])}</td>
                            <td>{formatVal(leg.vague_steered_p10?.[i])}</td>
                          </tr>
                        ));
                      })}
                    </tbody>
                  </table>
                </div>
              </details>
            )}
          </>
        )}
      </section>

      {/* Trade-off Table */}
      <section className="eval-card">
        <div className="eval-source">Source: <code>results/retrieval_metrics.json</code></div>
        <h3>Steering Trade-off: Retrieval Gain vs Neighborhood Preservation</h3>
        <p className="eval-note">
          Compares the averaged vague-query retrieval nDCG@10 (Exp 2) against the neighborhood preservation 10-NN Jaccard (Exp 4).
        </p>
        {rData?.placeholder || !exp2 || !exp4 ? renderEmpty("results/retrieval_metrics.json", rData?.note) : (
          <div className="table-scroll">
            <table className="eval-table">
              <thead>
                <tr>
                  <th>Risk Category</th>
                  <th>Alpha</th>
                  <th>Averaged Vague nDCG@10 (Exp 2)</th>
                  <th>Neighborhood 10-NN Jaccard (Exp 4)</th>
                  <th>Random Control 10-NN Jaccard</th>
                </tr>
              </thead>
              <tbody>
                {riskIds.flatMap((r) => {
                  const e2 = exp2[r];
                  const e4 = exp4[r];
                  const tradeAlphas = [
                    { aStr: "0.25", e2Idx: 1 },
                    { aStr: "0.5",  e2Idx: 2 },
                    { aStr: "1.0",  e2Idx: 4 },
                  ];
                  return tradeAlphas.map(({ aStr, e2Idx }, i) => (
                    <tr key={`trade-${r}-${aStr}`}>
                      {i === 0 && <td rowSpan={tradeAlphas.length}><strong>{r}</strong></td>}
                      <td>α = {aStr}</td>
                      <td>{formatVal(e2?.vague_steered_ndcg?.[e2Idx])}</td>
                      <td>{formatVal(e4?.[aStr])}</td>
                      <td>{formatVal(exp4Ctrl?.[aStr])}</td>
                    </tr>
                  ));
                })}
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
              {riskIds.map((r) => {
                const vals = exp4[r];
                if (!vals) return null;
                return (
                  <tr key={r}>
                    <td><strong>Steered {r}</strong></td>
                    <td>{formatVal(vals["0.25"])}</td>
                    <td>{formatVal(vals["0.5"])}</td>
                    <td>{formatVal(vals["1.0"])}</td>
                  </tr>
                );
              })}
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
                if (!isObj) return null;
                const km = u.k_metrics?.["10"];
                return (
                  <tr>
                    <td><strong>Unsteered UMAP</strong></td>
                    <td>{formatVal(u.shepard_correlation)}</td>
                    <td>{formatVal(km?.trustworthiness)}</td>
                    <td>{formatVal(km?.continuity)}</td>
                    <td>{formatVal(km?.mean_knn_jaccard ?? u.mean_distortion_10nn)}</td>
                  </tr>
                );
              })()}

              {/* Steered PCA along each risk direction */}
              {(() => {
                const steered = fData?.["pca_steered_alpha_0.5"] || fData?.metrics?.["pca_steered_alpha_0.5"];
                if (!steered || typeof steered !== "object") return null;
                return riskIds.map((r) => {
                  const sm = steered[r];
                  if (!sm) return null;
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

      {/* Resurrect 2026 Problem Statement 6 Ambiguity Evaluation Section */}
      <section className="eval-section" style={{ marginTop: 32 }}>
        <AmbiguityEvalTab />
      </section>
    </div>
  );
}
