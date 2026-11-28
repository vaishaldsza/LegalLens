import React, { useState } from "react";

export default function ClauseRelationships({ relationships, onSelectClause }) {
  const [activeSubTab, setActiveSubTab] = useState("conflicts");

  const conflicts = relationships?.conflicts || [];
  const crossReferences = relationships?.cross_references || [];
  const dependencies = relationships?.dependencies || [];

  return (
    <div className="clause-relationships-card glass">
      <div className="section-card-header">
        <div className="section-title-wrap">
          <span className="section-header-icon">🔗</span>
          <div>
            <h3>Clause Relationships & Conflict Matrix</h3>
            <p className="section-subtext">
              Detect cross-references, conditional dependencies, and subtle contractual contradictions.
            </p>
          </div>
        </div>

        <div className="relationship-tabs-pill">
          <button
            type="button"
            className={`rel-tab-btn ${activeSubTab === "conflicts" ? "active" : ""}`}
            onClick={() => setActiveSubTab("conflicts")}
          >
            ⚠️ Potential Conflicts ({conflicts.length})
          </button>
          <button
            type="button"
            className={`rel-tab-btn ${activeSubTab === "dependencies" ? "active" : ""}`}
            onClick={() => setActiveSubTab("dependencies")}
          >
            ⚡ Dependencies ({dependencies.length})
          </button>
          <button
            type="button"
            className={`rel-tab-btn ${activeSubTab === "cross_refs" ? "active" : ""}`}
            onClick={() => setActiveSubTab("cross_refs")}
          >
            📑 Cross-References ({crossReferences.length})
          </button>
        </div>
      </div>

      {/* Subtab 1: Potential Conflicts */}
      {activeSubTab === "conflicts" && (
        <div className="conflicts-panel animate-fade-in">
          {conflicts.length > 0 ? (
            <div className="conflicts-list">
              {conflicts.map((conf) => (
                <div key={conf.id} className="conflict-card glass">
                  <div className="conflict-card-header">
                    <div className="conflict-title-group">
                      <span className="conflict-badge">⚠️ Contradiction Detected</span>
                      <h4>{conf.type}</h4>
                    </div>
                    <span className={`severity-tag tag-${conf.severity?.toLowerCase()}`}>
                      {conf.severity} Severity
                    </span>
                  </div>

                  <p className="conflict-explanation">{conf.explanation}</p>

                  {/* Side by Side Clauses */}
                  <div className="conflict-side-by-side">
                    <div className="conflict-clause-side clause-side-a">
                      <div className="side-header">
                        <strong>Clause #{conf.clause_a.clause_index}</strong>
                        <span>Page {conf.clause_a.page}</span>
                      </div>
                      <blockquote>"{conf.clause_a.snippet}"</blockquote>
                      {onSelectClause && (
                        <button
                          type="button"
                          className="btn-side-jump"
                          onClick={() => onSelectClause(conf.clause_a.clause_index)}
                        >
                          View Clause #{conf.clause_a.clause_index} →
                        </button>
                      )}
                    </div>

                    <div className="conflict-divider-badge">
                      <span>VS</span>
                    </div>

                    <div className="conflict-clause-side clause-side-b">
                      <div className="side-header">
                        <strong>Clause #{conf.clause_b.clause_index}</strong>
                        <span>Page {conf.clause_b.page}</span>
                      </div>
                      <blockquote>"{conf.clause_b.snippet}"</blockquote>
                      {onSelectClause && (
                        <button
                          type="button"
                          className="btn-side-jump"
                          onClick={() => onSelectClause(conf.clause_b.clause_index)}
                        >
                          View Clause #{conf.clause_b.clause_index} →
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Redline Recommendation */}
                  {conf.recommendation && (
                    <div className="conflict-recommendation-box">
                      <span className="rec-icon">💡</span>
                      <div>
                        <strong>Harmonization Redline: </strong>
                        <span>{conf.recommendation}</span>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-conflicts-state">
              <span className="check-icon">✓</span>
              <h4>No Critical Clause Conflicts Detected</h4>
              <p>
                Clauses exhibit internal drafting consistency across termination, remedies, and liability provisions.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Subtab 2: Dependencies */}
      {activeSubTab === "dependencies" && (
        <div className="dependencies-panel animate-fade-in">
          {dependencies.length > 0 ? (
            <div className="dependencies-grid">
              {dependencies.map((dep, idx) => (
                <div key={idx} className="dependency-card glass">
                  <div className="dep-card-header">
                    <span className="dep-idx-badge">Clause #{dep.source_clause}</span>
                    <span className="dep-page">Page {dep.page}</span>
                  </div>
                  <div className="dep-flow-row">
                    <span className="dep-condition-pill">{dep.trigger_condition}</span>
                    <span className="dep-arrow">→</span>
                    <span className="dep-target-pill">"{dep.governing_term}"</span>
                  </div>
                  <p className="dep-snippet">"{dep.snippet}..."</p>
                  {onSelectClause && (
                    <button
                      type="button"
                      className="btn-dep-jump"
                      onClick={() => onSelectClause(dep.source_clause)}
                    >
                      Highlight Source Clause →
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-conflicts-state">
              <p>No external conditional dependencies detected.</p>
            </div>
          )}
        </div>
      )}

      {/* Subtab 3: Cross References */}
      {activeSubTab === "cross_refs" && (
        <div className="cross-refs-panel animate-fade-in">
          {crossReferences.length > 0 ? (
            <div className="cross-refs-table-wrap">
              <table className="cross-refs-table">
                <thead>
                  <tr>
                    <th>Source Clause</th>
                    <th>Target Reference</th>
                    <th>Page</th>
                    <th>Relationship Description</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {crossReferences.map((ref, idx) => (
                    <tr key={idx}>
                      <td>
                        <strong>Clause #{ref.source_clause}</strong>
                      </td>
                      <td>
                        <span className="ref-tag">Section {ref.target_ref}</span>
                      </td>
                      <td>Page {ref.page}</td>
                      <td>{ref.relationship}</td>
                      <td>
                        {onSelectClause && (
                          <button
                            type="button"
                            className="btn-table-action"
                            onClick={() => onSelectClause(ref.source_clause)}
                          >
                            Inspect Clause
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-conflicts-state">
              <p>No explicit numbered cross-references identified.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
