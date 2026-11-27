import React, { useState } from "react";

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
        {risks.map((r) => {
          const score = item.risk_probe_scores?.[r.id];
          if (score == null) return null;
          return (
            <div key={r.id} className="probe-bar-row" title={`${r.name}: ${(score * 100).toFixed(1)}%`}>
              <span className="probe-name">{r.name.slice(0, 10)}</span>
              <div className="bar-track">
                <div className="bar-fill" style={{ width: `${Math.min(100, Math.max(0, score * 100))}%` }} />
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
  if (!searchData) {
    return (
      <div className="panel results-panel empty">
        <h3>Retrieval Results</h3>
        <p className="placeholder-text">Enter a query and run search to explore clauses and steering effects.</p>
      </div>
    );
  }

  const items = activeSet === "before" ? searchData.original || [] : searchData.steered || [];
  const origMap = new Map((searchData.original || []).map((x) => [x.id, x]));
  const steerMap = new Map((searchData.steered || []).map((x) => [x.id, x]));

  return (
    <div className="panel results-panel">
      <div className="results-header">
        <h3>Results (Top-{items.length})</h3>
        <div className="btn-group">
          <button onClick={() => setActiveSet("before")} className={`btn toggle-btn ${activeSet === "before" ? "active" : ""}`}>Before</button>
          <button onClick={() => setActiveSet("after")} className={`btn toggle-btn ${activeSet === "after" ? "active" : ""}`}>After</button>
        </div>
      </div>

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
