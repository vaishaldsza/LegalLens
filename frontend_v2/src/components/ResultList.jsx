import React, { useState } from "react";
import { useLanguage } from "../LanguageContext";

function ResultCard({ item, risks }) {
  const [expanded, setExpanded] = useState(false);
  const rc = item.rank_change;

  return (
    <div className="result-card">
      <div className="card-header">
        <span className="card-rank">#{item.rank}</span>
        <span className="card-contract" title={item.contract}>{item.contract}</span>
        <span className="card-score">Score: {item.cosine_score?.toFixed(3) ?? "N/A"}</span>
        <span className={`rank-change ${rc > 0 ? "up" : rc < 0 ? "down" : "new"}`}>
          {rc === null ? "new" : rc > 0 ? `▲ +${rc}` : rc < 0 ? `▼ ${rc}` : "—"}
        </span>
      </div>

      <div className="card-text">
        {expanded ? item.text : `${item.text?.slice(0, 160)}... `}
        {item.text?.length > 160 && (
          <button onClick={() => setExpanded(!expanded)} className="expand-btn">
            {expanded ? "Show less" : "Show more"}
          </button>
        )}
      </div>

      <div className="probe-bars">
        <span style={{ fontSize: "0.72rem", color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.03em" }}>
          Risk scores
        </span>
        {risks.map((r) => {
          const score = item.risk_probe_scores?.[r.id];
          if (score == null) return null;
          const riskColor = r.color || "#2563eb";
          return (
            <div key={r.id} className="probe-bar-row" title={`${r.name} risk score: ${(score * 100).toFixed(1)}%`}>
              <span className="probe-name">{r.name.slice(0, 10)}</span>
              <div className="bar-track">
                <div
                  className="bar-fill"
                  style={{
                    width: `${Math.min(100, Math.max(0, score * 100))}%`,
                    backgroundColor: riskColor,
                  }}
                />
              </div>
              <span className="probe-val">{(score * 100).toFixed(0)}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function ResultList({ searchData, risks, activeSet, setActiveSet }) {
  const { t } = useLanguage();
  if (!searchData) {
    return (
      <div className="panel results-panel empty">
        <div className="empty-results-icon-wrap" style={{
          width: "44px",
          height: "44px",
          borderRadius: "50%",
          background: "#eff6ff",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#2563eb",
          marginBottom: "12px",
          flexShrink: 0
        }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </div>
        <h3 style={{ margin: "0 0 6px 0", fontSize: "1.1rem", fontWeight: 800, color: "#0f172a" }}>
          {t("explorer_title", "Retrieval Results")}
        </h3>
        <p style={{ color: "#64748b", fontSize: "0.86rem", margin: "0", lineHeight: 1.5, maxWidth: "280px" }}>
          {t("explorer_empty_prompt", "Enter a query and run search to explore clauses and steering effects.")}
        </p>
      </div>
    );
  }

  const items = activeSet === "before" ? searchData.original || [] : searchData.steered || [];
  const origMap = new Map((searchData.original || []).map((x) => [x.id, x]));
  const steerMap = new Map((searchData.steered || []).map((x) => [x.id, x]));

  return (
    <div className="panel results-panel">
      <div className="results-header">
        <h3>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="8" y1="6" x2="21" y2="6" />
            <line x1="8" y1="12" x2="21" y2="12" />
            <line x1="8" y1="18" x2="21" y2="18" />
            <line x1="3" y1="6" x2="3.01" y2="6" />
            <line x1="3" y1="12" x2="3.01" y2="12" />
            <line x1="3" y1="18" x2="3.01" y2="18" />
          </svg>
          Results (Top-{items.length})
        </h3>
        <div className="btn-group">
          <button
            onClick={() => setActiveSet("before")}
            className={`btn toggle-btn ${activeSet === "before" ? "active" : ""}`}
          >
            Before
          </button>
          <button
            onClick={() => setActiveSet("after")}
            className={`btn toggle-btn ${activeSet === "after" ? "active" : ""}`}
          >
            After
          </button>
        </div>
      </div>

      <p className="toggle-caption">
        Scores are similarity to the query used for that list; they are not comparable across lists.
      </p>

      <div className="cards-scroll">
        {items.map((item) => <ResultCard key={item.id} item={item} risks={risks} />)}
      </div>

      <div className="results-footer">
        <div className="overlap-stat">
          <strong>Overlap @ k:</strong> {searchData.overlap_at_k != null ? `${(searchData.overlap_at_k * 100).toFixed(1)}%` : "N/A"}
        </div>
        <div className="diff-section">
          <div>
            <strong className="down">Lost from Top-k ({searchData.lost?.length || 0}):</strong>
            <ul className="diff-list">
              {(searchData.lost || []).map((id) => (
                <li key={id}>{origMap.get(id)?.contract || `Clause #${id}`}</li>
              ))}
            </ul>
          </div>
          <div>
            <strong className="up">Gained in Top-k ({searchData.gained?.length || 0}):</strong>
            <ul className="diff-list">
              {(searchData.gained || []).map((id) => (
                <li key={id}>{steerMap.get(id)?.contract || `Clause #${id}`}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
