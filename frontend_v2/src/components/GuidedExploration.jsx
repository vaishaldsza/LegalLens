import React, { useState } from "react";

export default function GuidedExploration({ journeySteps = [], onSelectClause }) {
  const [activeStepIdx, setActiveStepIdx] = useState(0);

  if (!journeySteps || journeySteps.length === 0) {
    return (
      <div className="guided-journey-card glass">
        <p>No guided journey available for this document.</p>
      </div>
    );
  }

  const currentStep = journeySteps[activeStepIdx] || journeySteps[0];
  const progressPercent = Math.round(((activeStepIdx + 1) / journeySteps.length) * 100);

  return (
    <div className="guided-journey-card glass">
      {/* Header & Progress Indicator */}
      <div className="journey-header">
        <div className="journey-title-wrap">
          <span className="journey-header-icon">🧭</span>
          <div>
            <h3>Guided Knowledge Exploration</h3>
            <p className="journey-subtext">
              Step-by-step cognitive understanding journey without sequential 40-page reading fatigue.
            </p>
          </div>
        </div>

        <div className="journey-progress-wrap">
          <div className="progress-labels">
            <span>Step {activeStepIdx + 1} of {journeySteps.length}</span>
            <span>{progressPercent}% Complete</span>
          </div>
          <div className="progress-bar-track">
            <div className="progress-bar-fill" style={{ width: `${progressPercent}%` }} />
          </div>
        </div>
      </div>

      {/* Step Navigation Tabs */}
      <div className="journey-step-nav">
        {journeySteps.map((step, idx) => {
          const isActive = idx === activeStepIdx;
          const isDone = idx < activeStepIdx;

          return (
            <button
              key={step.step_number || idx}
              type="button"
              className={`journey-nav-tab ${isActive ? "active" : ""} ${isDone ? "completed" : ""}`}
              onClick={() => setActiveStepIdx(idx)}
            >
              <div className="step-num-circle">
                {isDone ? "✓" : step.step_number || idx + 1}
              </div>
              <div className="step-nav-text">
                <span className="step-badge-text">{step.badge}</span>
                <span className="step-title-text">{step.title}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Step Content */}
      <div className="journey-step-content glass animate-fade-in">
        <div className="step-content-header">
          <div className="step-icon-badge">{currentStep.icon}</div>
          <div className="step-heading">
            <span className="step-pill">{currentStep.badge}</span>
            <h4>{currentStep.title}</h4>
          </div>
        </div>

        <div className="step-summary-box">
          <p>{currentStep.summary}</p>
        </div>

        {/* Key Takeaways */}
        {currentStep.takeaways && currentStep.takeaways.length > 0 && (
          <div className="step-takeaways-section">
            <span className="takeaways-title">🎯 Essential Takeaways:</span>
            <ul className="takeaways-list">
              {currentStep.takeaways.map((item, idx) => (
                <li key={idx}>
                  <span>✓</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Relevant Clauses with Verified Evidence */}
        {currentStep.relevant_clauses && currentStep.relevant_clauses.length > 0 && (
          <div className="step-clauses-section">
            <span className="clauses-title">📄 Verified Source Clauses:</span>
            <div className="step-clauses-grid">
              {currentStep.relevant_clauses.map((c) => (
                <div key={c.id || c.clause_index} className="step-clause-item">
                  <div className="clause-item-head">
                    <span className="clause-item-idx">Clause #{c.clause_index}</span>
                    <span className="clause-item-page">Page {c.page}</span>
                    {c.severity && (
                      <span className={`clause-item-sev sev-${c.severity.toLowerCase()}`}>
                        {c.severity}
                      </span>
                    )}
                  </div>
                  <blockquote className="clause-item-text">
                    "{c.snippet || c.text?.slice(0, 220)}..."
                  </blockquote>
                  {onSelectClause && (
                    <button
                      type="button"
                      className="btn-view-clause-link"
                      onClick={() => onSelectClause(c.clause_index)}
                    >
                      Inspect in Clause Explorer →
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Navigation Controls */}
        <div className="journey-nav-buttons">
          <button
            type="button"
            className="btn-step-prev"
            disabled={activeStepIdx === 0}
            onClick={() => setActiveStepIdx((prev) => Math.max(0, prev - 1))}
          >
            ← Previous Step
          </button>
          <button
            type="button"
            className="btn-step-next"
            disabled={activeStepIdx === journeySteps.length - 1}
            onClick={() => setActiveStepIdx((prev) => Math.min(journeySteps.length - 1, prev + 1))}
          >
            Next: {journeySteps[activeStepIdx + 1]?.title || "Complete Journey"} →
          </button>
        </div>
      </div>
    </div>
  );
}
