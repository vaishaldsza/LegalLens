import React, { useState, useMemo } from "react";

export default function ObligationExplorer({ obligations = [], parties = [], onSelectClause }) {
  const [selectedParty, setSelectedParty] = useState("all");
  const [selectedSeverity, setSelectedSeverity] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedOblId, setExpandedOblId] = useState(null);

  const availableParties = useMemo(() => {
    const list = new Set(obligations.map((o) => o.party).filter(Boolean));
    return Array.from(list);
  }, [obligations]);

  const filteredObligations = useMemo(() => {
    return obligations.filter((obl) => {
      if (selectedParty !== "all" && obl.party !== selectedParty) return false;
      if (selectedSeverity !== "all" && obl.severity !== selectedSeverity) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const text = `${obl.party} ${obl.action} ${obl.deadline} ${obl.condition}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [obligations, selectedParty, selectedSeverity, searchQuery]);

  return (
    <div className="obligation-explorer-card glass">
      <div className="section-card-header">
        <div className="section-title-wrap">
          <span className="section-header-icon">📋</span>
          <div>
            <h3>Obligation Explorer</h3>
            <p className="section-subtext">
              Directly reveals <strong>Who</strong> must perform <strong>What</strong>, by{" "}
              <strong>When</strong>, and under <strong>Which Conditions</strong>.
            </p>
          </div>
        </div>
        <div className="obligation-stats-pill">
          <span>{filteredObligations.length} of {obligations.length} Active Obligations</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="explorer-filters-bar">
        <div className="search-input-wrap">
          <span className="search-icon">🔍</span>
          <input
            type="text"
            placeholder="Search duties, milestones, or actions..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="filter-search-input"
          />
          {searchQuery && (
            <button
              type="button"
              className="btn-clear-search"
              onClick={() => setSearchQuery("")}
            >
              ✕
            </button>
          )}
        </div>

        <div className="filter-controls-row">
          <div className="filter-item">
            <label>Party (Who):</label>
            <select
              value={selectedParty}
              onChange={(e) => setSelectedParty(e.target.value)}
              className="filter-select"
            >
              <option value="all">All Contracting Entities</option>
              {availableParties.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-item">
            <label>Severity:</label>
            <select
              value={selectedSeverity}
              onChange={(e) => setSelectedSeverity(e.target.value)}
              className="filter-select"
            >
              <option value="all">All Severities</option>
              <option value="Critical">Critical Covenants</option>
              <option value="Standard">Standard Terms</option>
            </select>
          </div>
        </div>
      </div>

      {/* Obligations Grid / List */}
      {filteredObligations.length > 0 ? (
        <div className="obligations-grid">
          {filteredObligations.map((obl) => {
            const isExpanded = expandedOblId === obl.id;
            const isCritical = obl.severity === "Critical";

            return (
              <div
                key={obl.id}
                className={`obligation-card ${isCritical ? "critical-covenant" : "standard-covenant"} ${
                  isExpanded ? "expanded" : ""
                }`}
                onClick={() => setExpandedOblId(isExpanded ? null : obl.id)}
              >
                <div className="obligation-top-row">
                  <div className="party-badge-group">
                    <span className="party-avatar">👤</span>
                    <strong className="party-name">{obl.party}</strong>
                  </div>
                  <div className="obligation-meta-badges">
                    <span className={`severity-tag ${isCritical ? "tag-critical" : "tag-standard"}`}>
                      {obl.severity}
                    </span>
                    <span className="page-cite-tag">Page {obl.page}</span>
                  </div>
                </div>

                <div className="obligation-action-box">
                  <span className="action-label">Obligation (What):</span>
                  <p className="action-text">"{obl.action}"</p>
                </div>

                <div className="obligation-details-grid">
                  <div className="detail-item">
                    <span className="detail-label">⏰ When (Deadline / Trigger):</span>
                    <span className="detail-value">{obl.deadline}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">⚖️ Conditions / Qualifications:</span>
                    <span className="detail-value">{obl.condition}</span>
                  </div>
                </div>

                {/* Evidence Drawer when clicked */}
                {isExpanded && (
                  <div className="obligation-evidence-box animate-fade-in" onClick={(e) => e.stopPropagation()}>
                    <div className="evidence-header-row">
                      <span className="evidence-title">
                        Verified Source Evidence · Clause #{obl.clause_index} (Page {obl.page})
                      </span>
                      {onSelectClause && (
                        <button
                          type="button"
                          className="btn-link-jump"
                          onClick={() => onSelectClause(obl.clause_index)}
                        >
                          Highlight in Clause List →
                        </button>
                      )}
                    </div>
                    <blockquote className="evidence-text">
                      "{obl.original_text || obl.snippet}"
                    </blockquote>
                  </div>
                )}

                <div className="card-expand-hint">
                  <span>{isExpanded ? "▲ Click to collapse evidence" : "▼ Click to inspect original contract clause & page"}</span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="empty-obligations-state">
          <p>No obligations match the selected filter criteria.</p>
        </div>
      )}
    </div>
  );
}
