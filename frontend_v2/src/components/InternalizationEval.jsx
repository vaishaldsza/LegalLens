import React, { useState, useEffect } from "react";
import { submitStudyTrial, fetchStudyAggregates } from "../api";

export default function InternalizationEval({ evaluationData, documentName = "Contract" }) {
  const [activeTab, setActiveTab] = useState("literature"); // "literature" | "ml_probes" | "user_study"

  // Live Study Runner State
  const [testCondition, setTestCondition] = useState("legallens");
  const [participantAnswers, setParticipantAnswers] = useState({});
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedTrial, setSubmittedTrial] = useState(null);
  const [aggregateData, setAggregateData] = useState(null);

  // NASA-TLX 6 Dimensions (0 - 100)
  const [nasaScores, setNasaScores] = useState({
    mental: 25,
    physical: 10,
    temporal: 20,
    performance: 85,
    effort: 25,
    frustration: 15,
  });

  const comprehensionQuestions = evaluationData?.comprehension_test || [];
  const literatureRows = evaluationData?.literature_benchmarks || [];
  const actualML = evaluationData?.actual_ml_metrics?.risk_probes || {};

  // Task Completion Timer
  useEffect(() => {
    let interval = null;
    if (isTimerRunning && !submittedTrial) {
      interval = setInterval(() => {
        setTimerSeconds((prev) => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning, submittedTrial]);

  // Load aggregates on mount
  useEffect(() => {
    fetchStudyAggregates()
      .then((data) => setAggregateData(data))
      .catch(() => {});
  }, [submittedTrial]);

  const handleAnswerSelect = (qId, optionIdx) => {
    setParticipantAnswers((prev) => ({
      ...prev,
      [qId]: optionIdx,
    }));
  };

  const handleNasaChange = (scaleKey, val) => {
    setNasaScores((prev) => ({
      ...prev,
      [scaleKey]: parseFloat(val),
    }));
  };

  const handleSubmitTrial = async () => {
    setIsSubmitting(true);
    setIsTimerRunning(false);

    try {
      const trial = await submitStudyTrial({
        condition: testCondition,
        answers: participantAnswers,
        test_questions: comprehensionQuestions,
        elapsed_seconds: timerSeconds,
        nasa_tlx_input: nasaScores,
        participant_id: `evaluator_${Date.now() % 10000}`,
      });
      setSubmittedTrial(trial);
    } catch (err) {
      alert("Error recording study trial: " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="internalization-eval-card glass">
      {/* Header */}
      <div className="section-card-header">
        <div className="section-title-wrap">
          <span className="section-header-icon">⚖️</span>
          <div>
            <h3>Rapid Knowledge Internalization Evaluation Framework</h3>
            <p className="section-subtext">
              Resurrect 2026 Problem Statement 1: Rigorous evaluation distinguishing actual measured metrics, published literature baselines, and live participant trials.
            </p>
          </div>
        </div>

        <div className="eval-tabs-selector">
          <button
            type="button"
            className={`eval-tab-pill ${activeTab === "literature" ? "active" : ""}`}
            onClick={() => setActiveTab("literature")}
          >
            📚 Published Literature Baselines
          </button>
          <button
            type="button"
            className={`eval-tab-pill ${activeTab === "ml_probes" ? "active" : ""}`}
            onClick={() => setActiveTab("ml_probes")}
          >
            🧪 Measured ML Metrics (CUAD Test Split)
          </button>
          <button
            type="button"
            className={`eval-tab-pill ${activeTab === "user_study" ? "active" : ""}`}
            onClick={() => setActiveTab("user_study")}
          >
            🧑‍🔬 Live Participant Study & NASA-TLX
          </button>
        </div>
      </div>

      {/* Integrity Disclaimer Banner */}
      <div className="eval-integrity-banner">
        <span>🛡️</span>
        <div>
          <strong>Evaluation Integrity Notice: </strong>
          <span>{evaluationData?.evaluation_integrity_statement}</span>
        </div>
      </div>

      {/* TAB 1: Published Literature Baselines */}
      {activeTab === "literature" && (
        <div className="eval-section animate-fade-in">
          <div className="eval-subhead-row">
            <h4>Comparative Evaluation Paradigm (Published Peer-Reviewed Baselines)</h4>
            <span className="source-cite-pill">
              Citations: IEEE Access 11690878 / IEEE TCSS 11496868 / IEEE TPC 11371298
            </span>
          </div>

          <div className="benchmark-table-wrapper">
            <table className="benchmark-comparison-table">
              <thead>
                <tr>
                  <th>Evaluation Dimension</th>
                  <th>1. Raw Contract Document (Manual Reading)</th>
                  <th>2. Conventional AI Summary (Generic LLM)</th>
                  <th className="th-legallens">3. LegalLens Knowledge Platform</th>
                  <th>Evidence Basis & Peer-Reviewed Citation</th>
                </tr>
              </thead>
              <tbody>
                {literatureRows.map((row, idx) => (
                  <tr key={idx}>
                    <td>
                      <strong>{row.metric}</strong>
                    </td>
                    <td className="val-cell val-raw">{row.raw_doc}</td>
                    <td className="val-cell val-summary">{row.conventional_summary}</td>
                    <td className="val-cell val-legallens">
                      <strong>{row.legallens}</strong>
                    </td>
                    <td className="val-cell" style={{ fontSize: "0.74rem", color: "#64748b" }}>
                      <div>{row.evidence_basis}</div>
                      <div style={{ color: "#2563eb", fontWeight: 700, marginTop: 2 }}>
                        {row.literature_citation}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Actual Measured ML Metrics */}
      {activeTab === "ml_probes" && (
        <div className="eval-section animate-fade-in">
          <div className="eval-subhead-row">
            <h4>Actual Measured Classification & Probing Performance</h4>
            <span className="source-cite-pill">
              Tested on 22,954 Real Test Clauses across 153 Contracts (Seed: 0)
            </span>
          </div>

          <div className="ml-probes-grid">
            {Object.entries(actualML).map(([riskKey, stats]) => (
              <div key={riskKey} className="ml-probe-card glass">
                <div className="probe-card-head">
                  <span className="probe-name-tag">{riskKey.replace("_", "-").toUpperCase()}</span>
                  <span className="probe-pos-tag">{stats.test_positives} Positives</span>
                </div>

                <div className="probe-metrics-list">
                  <div className="probe-metric-row">
                    <span>ROC-AUC:</span>
                    <strong>{stats.roc_auc ? (stats.roc_auc * 100).toFixed(2) + "%" : "N/A"}</strong>
                  </div>
                  <div className="probe-metric-row">
                    <span>Average Precision (AP):</span>
                    <strong>{stats.average_precision ? (stats.average_precision * 100).toFixed(2) + "%" : "N/A"}</strong>
                  </div>
                  <div className="probe-metric-row">
                    <span>Precision:</span>
                    <strong>{(stats.precision * 100).toFixed(1)}%</strong>
                  </div>
                  <div className="probe-metric-row">
                    <span>Recall:</span>
                    <strong>{(stats.recall * 100).toFixed(1)}%</strong>
                  </div>
                  <div className="probe-metric-row">
                    <span>F1-Score:</span>
                    <strong style={{ color: "#2563eb" }}>{(stats.f1_score * 100).toFixed(1)}%</strong>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: Live Reproducible Participant Study Runner */}
      {activeTab === "user_study" && (
        <div className="eval-section animate-fade-in">
          <div className="study-runner-card glass">
            <div className="runner-header-row">
              <div>
                <h4>Interactive Evaluation Study Protocol</h4>
                <p style={{ margin: "2px 0 0 0", fontSize: "0.8rem", color: "#64748b" }}>
                  Take the comprehension assessment for '{documentName}' and record genuine empirical trial measurements.
                </p>
              </div>

              <div className="study-timer-box">
                <span className="timer-icon">⏱️</span>
                <span className="timer-val">
                  {Math.floor(timerSeconds / 60)}:{(timerSeconds % 60).toString().padStart(2, "0")}
                </span>
                <span className="timer-lbl">Elapsed Time</span>
              </div>
            </div>

            {/* Condition Selector */}
            <div className="study-condition-bar">
              <label>Experimental Condition:</label>
              <div className="condition-radios">
                <label className="radio-pill">
                  <input
                    type="radio"
                    name="condition"
                    value="legallens"
                    checked={testCondition === "legallens"}
                    onChange={(e) => setTestCondition(e.target.value)}
                  />
                  <span>LegalLens Platform (Graph + Obligations)</span>
                </label>
                <label className="radio-pill">
                  <input
                    type="radio"
                    name="condition"
                    value="conventional_summary"
                    checked={testCondition === "conventional_summary"}
                    onChange={(e) => setTestCondition(e.target.value)}
                  />
                  <span>Conventional AI Summary</span>
                </label>
                <label className="radio-pill">
                  <input
                    type="radio"
                    name="condition"
                    value="raw_document"
                    checked={testCondition === "raw_document"}
                    onChange={(e) => setTestCondition(e.target.value)}
                  />
                  <span>Raw Document Manual Reading</span>
                </label>
              </div>
            </div>

            {/* Questions List */}
            <div className="study-questions-list">
              <span className="section-small-title">1. Contract Comprehension & Decision Test:</span>
              {comprehensionQuestions.map((q, idx) => (
                <div key={q.id} className="study-question-box glass">
                  <div className="q-badge-row">
                    <span className="q-idx-badge">Question #{idx + 1}</span>
                    <span className="q-cat-tag">{q.category}</span>
                    {q.source_clause_index && (
                      <span className="q-src-tag">Clause #{q.source_clause_index}</span>
                    )}
                  </div>

                  <p className="q-text">{q.question}</p>

                  <div className="q-options-grid">
                    {q.options.map((opt, oIdx) => {
                      const isSelected = participantAnswers[q.id] === oIdx;
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          className={`btn-option ${isSelected ? "selected" : ""}`}
                          onClick={() => handleAnswerSelect(q.id, oIdx)}
                        >
                          <span className="opt-marker">{String.fromCharCode(65 + oIdx)}</span>
                          <span className="opt-label">{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* NASA-TLX 6-Dimension Questionnaire */}
            <div className="nasa-tlx-section">
              <span className="section-small-title">
                2. NASA-TLX Cognitive Load Assessment (Hart & Staveland Standard):
              </span>
              <p style={{ fontSize: "0.78rem", color: "#64748b", margin: "0 0 12px 0" }}>
                Rate your perceived cognitive workload during this task on a scale from 0 to 100.
              </p>

              <div className="nasa-sliders-grid">
                {[
                  { key: "mental", label: "Mental Demand", desc: "How much mental and perceptual activity was required?" },
                  { key: "physical", label: "Physical Demand", desc: "How much physical activity was required (scrolling, clicking)?" },
                  { key: "temporal", label: "Temporal Demand", desc: "How much time pressure did you feel?" },
                  { key: "performance", label: "Performance", desc: "How successful were you in accomplishing what was asked?" },
                  { key: "effort", label: "Effort", desc: "How hard did you have to work to accomplish your level of performance?" },
                  { key: "frustration", label: "Frustration Level", desc: "How insecure, discouraged, irritated, or stressed did you feel?" },
                ].map((item) => (
                  <div key={item.key} className="nasa-slider-item">
                    <div className="slider-label-row">
                      <strong>{item.label}</strong>
                      <span className="slider-val-badge">{nasaScores[item.key]} / 100</span>
                    </div>
                    <span className="slider-desc">{item.desc}</span>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={nasaScores[item.key]}
                      onChange={(e) => handleNasaChange(item.key, e.target.value)}
                      className="nasa-slider-input"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Submit Button */}
            <div className="study-submit-row">
              <button
                type="button"
                className="btn-submit-study"
                onClick={handleSubmitTrial}
                disabled={isSubmitting || submittedTrial !== null}
              >
                {isSubmitting
                  ? "Evaluating & Storing Trial..."
                  : submittedTrial
                  ? "✓ Trial Completed & Recorded"
                  : "Submit Participant Trial & Score →"}
              </button>
            </div>

            {/* Submitted Trial Result Card */}
            {submittedTrial && (
              <div className="submitted-trial-report glass animate-fade-in">
                <div className="report-header">
                  <span className="report-badge">✓ Measured Empirical Result</span>
                  <h4>Trial Evaluation Breakdown (ID: {submittedTrial.trial_id})</h4>
                </div>

                <div className="report-metrics-grid">
                  <div className="rep-metric">
                    <span>Comprehension Accuracy</span>
                    <strong style={{ color: "#10b981" }}>
                      {submittedTrial.comprehension_accuracy_pct}%
                    </strong>
                  </div>
                  <div className="rep-metric">
                    <span>Decision Quality</span>
                    <strong>{submittedTrial.decision_quality_score} / 100</strong>
                  </div>
                  <div className="rep-metric">
                    <span>Task Completion Time</span>
                    <strong>{submittedTrial.task_completion_seconds}s</strong>
                  </div>
                  <div className="rep-metric">
                    <span>NASA-TLX Score</span>
                    <strong style={{ color: "#2563eb" }}>
                      {submittedTrial.nasa_tlx.overall_score} / 100
                    </strong>
                    <span style={{ fontSize: "0.7rem", color: "#64748b" }}>
                      {submittedTrial.nasa_tlx.interpretation}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Aggregate Study Results */}
            {aggregateData && aggregateData.total_trials > 0 && (
              <div className="study-aggregates-box">
                <h5>Recorded Empirical Trials ({aggregateData.total_trials} Total Participants):</h5>
                <div className="aggregates-grid">
                  {Object.entries(aggregateData.conditions || {}).map(([cName, cStats]) => (
                    <div key={cName} className="cond-stat-card">
                      <strong>Condition: {cName.replace("_", " ").toUpperCase()}</strong>
                      <span>Sample Size: N = {cStats.sample_size}</span>
                      <span>Mean Accuracy: {cStats.mean_comprehension_accuracy}%</span>
                      <span>Mean Task Time: {cStats.mean_task_time_seconds}s</span>
                      <span>Mean NASA-TLX: {cStats.mean_nasa_tlx_cognitive_load} / 100</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
