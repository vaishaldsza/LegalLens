import React from "react";

export default function KnowledgeCoverage({ coverage, onSelectClause }) {
  if (!coverage) return null;

  const ambiguities = coverage.unresolved_ambiguities || [];

  return (
    <div className="knowledge-coverage-card glass">
      <div className="section-card-header">
        <div className="section-title-wrap">
          <span className="section-header-icon">🛡️</span>
          <div>
            <h3>Knowledge Coverage & Verification Audit</h3>
            <p className="section-subtext">
              Complete audit of extracted contractual entities, relationship linkages, and legal ambiguities.
            </p>
          </div>
        </div>
        <div className="verification-status-pill">
          <span>✓ {coverage.verification_status}</span>
        </div>
      </div>

      {/* Primary Metrics Grid */}
      <div className="coverage-metrics-grid">
        <div className="cov-metric-item">
          <span className="cov-metric-value">{coverage.coverage_percentage}%</span>
          <span className="cov-metric-label">Document Coverage</span>
          <div className="cov-metric-progress">
            <div className="cov-bar" style={{ width: `${coverage.coverage_percentage}%` }} />
          </div>
        </div>

        <div className="cov-metric-item">
          <span className="cov-metric-value">{coverage.total_clauses_extracted}</span>
          <span className="cov-metric-label">Clauses Segmented</span>
        </div>

        <div className="cov-metric-item">
          <span className="cov-metric-value">{coverage.obligations_mapped}</span>
          <span className="cov-metric-label">Obligations Mapped</span>
        </div>

        <div className="cov-metric-item">
          <span className="cov-metric-value">{coverage.connected_relationships}</span>
          <span className="cov-metric-label">Relationships Linked</span>
        </div>

        <div className="cov-metric-item">
          <span className="cov-metric-value">{coverage.rights_identified}</span>
          <span className="cov-metric-label">Rights Identified</span>
        </div>

        <div className="cov-metric-item">
          <span className="cov-metric-value">{coverage.deadlines_indexed}</span>
          <span className="cov-metric-label">Deadlines Indexed</span>
        </div>

        <div className="cov-metric-item">
          <span className="cov-metric-value">{coverage.penalties_flagged}</span>
          <span className="cov-metric-label">Penalties Flagged</span>
        </div>

        <div className="cov-metric-item">
          <span className="cov-metric-value">{coverage.conflicts_detected}</span>
          <span className="cov-metric-label">Conflicts Detected</span>
        </div>
      </div>

      {/* Unresolved Ambiguities & Drafting Vagueness Audit */}
      <div className="ambiguities-audit-section">
        <div className="ambiguities-header">
          <span className="ambiguities-title">
            ⚠️ Unresolved Drafting Ambiguities ({coverage.unresolved_ambiguities_count || ambiguities.length})
          </span>
          <span className="ambiguities-desc">
            Vague legal phrases that expose parties to subjective interpretation or dispute vulnerability
          </span>
        </div>

        {ambiguities.length > 0 ? (
          <div className="ambiguities-list">
            {ambiguities.map((amb, idx) => (
              <div key={idx} className="ambiguity-item glass">
                <div className="ambiguity-top">
                  <span className="ambiguity-type-badge">{amb.title}</span>
                  <span className="ambiguity-page-tag">
                    Clause #{amb.clause_index} · Page {amb.page}
                  </span>
                </div>
                <p className="ambiguity-desc-text">
                  <strong>Risk: </strong> {amb.description}
                </p>
                <blockquote className="ambiguity-snippet">
                  "{amb.snippet}"
                </blockquote>
                {onSelectClause && (
                  <button
                    type="button"
                    className="btn-amb-jump"
                    onClick={() => onSelectClause(amb.clause_index)}
                  >
                    Inspect in Clause Explorer →
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-ambiguities-box">
            <span className="check-mark">✓</span>
            <p>No vague commercial standards or undefined materiality terms detected.</p>
          </div>
        )}
      </div>
    </div>
  );
}
