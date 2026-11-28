import React, { useState } from "react";

export default function InternalizationEval({ evaluationData, documentName = "Contract" }) {
  const [selectedChallengeIdx, setSelectedChallengeIdx] = useState(null);
  const [userAnswers, setUserAnswers] = useState({});

  if (!evaluationData) return null;

  const metricsTable = evaluationData.metrics_table || [];
  const challenges = evaluationData.comprehension_challenges || [];

  return (
    <div className="internalization-eval-card glass">
      <div className="section-card-header">
        <div className="section-title-wrap">
          <span className="section-header-icon">⚖️</span>
          <div>
            <h3>Rapid Knowledge Internalization Evaluation Framework</h3>
            <p className="section-subtext">
              Resurrect 2026 Problem Statement 1 Empirical Benchmark: Comparing Raw Contract vs Conventional AI Summary vs Enhanced LegalLens.
            </p>
          </div>
        </div>
        <div className="eval-speedup-badge">
          <span>⚡ {evaluationData.speedup_factor}x Faster Comprehension</span>
        </div>
      </div>

      <div className="eval-summary-banner">
        <span>💡</span>
        <p>{evaluationData.summary}</p>
      </div>

      {/* 5-Dimensional Benchmark Table */}
      <div className="benchmark-table-wrapper">
        <table className="benchmark-comparison-table">
          <thead>
            <tr>
              <th className="th-metric">Evaluation Dimension</th>
              <th className="th-raw">1. Original Document (Manual Reading)</th>
              <th className="th-summary">2. Conventional AI Summary (Standard LLM)</th>
              <th className="th-legallens">3. LegalLens Knowledge Platform</th>
              <th className="th-impact">Net Empirical Gain</th>
            </tr>
          </thead>
          <tbody>
            {metricsTable.map((row, idx) => (
              <tr key={idx} className={`bench-row ${idx % 2 === 0 ? "even" : "odd"}`}>
                <td className="metric-name-cell">
                  <strong>{row.metric}</strong>
                </td>
                <td className="val-cell val-raw">{row.raw_doc}</td>
                <td className="val-cell val-summary">{row.conventional_summary}</td>
                <td className="val-cell val-legallens">
                  <strong>{row.legallens}</strong>
                </td>
                <td className="val-cell val-gain">
                  <span className="gain-pill">{row.improvement}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Interactive Comprehension & Retention Verification Challenge */}
      <div className="comprehension-challenges-section">
        <div className="challenge-section-header">
          <span className="challenge-title">
            🧠 Interactive Knowledge Retention Challenge
          </span>
          <span className="challenge-desc">
            Test how rapidly you internalize this agreement's subtle traps and obligations compared to traditional reading.
          </span>
        </div>

        <div className="challenges-grid">
          {challenges.map((ch, idx) => {
            const isRevealed = selectedChallengeIdx === idx;

            return (
              <div key={ch.id || idx} className="challenge-card glass">
                <div className="challenge-top">
                  <span className="challenge-badge">Question #{idx + 1}</span>
                  <span className="challenge-category">{ch.source_type}</span>
                </div>

                <h4 className="challenge-question">{ch.question}</h4>

                {isRevealed ? (
                  <div className="challenge-answer-box animate-fade-in">
                    <span className="answer-badge">Verified Ground-Truth Finding:</span>
                    <p className="answer-text">"{ch.legallens_answer}"</p>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn-reveal-answer"
                    onClick={() => setSelectedChallengeIdx(idx)}
                  >
                    Reveal Knowledge Synthesis Answer →
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
