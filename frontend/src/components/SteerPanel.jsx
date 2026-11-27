import React from "react";

export default function SteerPanel({
  query, setQuery, risks, steer, onSteerChange, onSearch, onReset, warning, loading,
}) {
  return (
    <div className="panel steer-panel">
      <h3>Search & Steering</h3>
      <form onSubmit={(e) => { e.preventDefault(); onSearch(); }} className="search-form">
        <textarea
          value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder="Enter query or clause text to search..." rows={3}
        />
        <div className="btn-group">
          <button type="submit" disabled={loading || !query.trim()} className="btn primary-btn">
            {loading ? "Searching..." : "Search"}
          </button>
          <button type="button" onClick={onReset} className="btn secondary-btn">Reset</button>
        </div>
      </form>

      {warning && <div className="warning-box">⚠️ {warning}</div>}

      <div className="sliders-section">
        <div className="section-title">Risk Steering Strengths (-1.0 to +1.0)</div>
        {risks.map((r) => {
          const val = steer[r.id] ?? 0;
          return (
            <div key={r.id} className="slider-item">
              <div className="slider-header">
                <span className="risk-name">{r.name}</span>
                <span className={`risk-val ${val > 0 ? "pos" : val < 0 ? "neg" : ""}`}>
                  {val > 0 ? `+${val.toFixed(2)}` : val.toFixed(2)}
                </span>
              </div>
              <input
                type="range" min="-1" max="1" step="0.05" value={val}
                onChange={(e) => onSteerChange(r.id, parseFloat(e.target.value))}
              />
              <div className="risk-desc">{r.description}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
