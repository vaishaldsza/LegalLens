import React from "react";

const EXAMPLE_QUERIES = [
  "Can either party terminate this agreement for convenience?",
  "Is there a limit on liability?",
  "Does the agreement renew automatically?",
];

export default function SteerPanel({
  query, setQuery, risks, steer, onSteerChange, onSearch, onReset, warning, loading,
  corpusSource = "dataset", onCorpusSourceChange, uploadedInfo, onNavigate,
}) {
  return (
    <div className="panel steer-panel">
      <h3>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        Search & Steering
      </h3>

      {/* Corpus Source Switcher */}
      <div style={{ marginBottom: "14px", padding: "10px", background: "#f8fafc", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
          <span style={{ fontSize: "0.76rem", fontWeight: 700, color: "#475569", textTransform: "uppercase", letterSpacing: "0.05em" }}>
            Target Corpus:
          </span>
          {corpusSource === "uploaded" && (
            <span style={{ fontSize: "0.72rem", background: "#dcfce7", color: "#166534", padding: "2px 8px", borderRadius: "999px", fontWeight: 600 }}>
              Active Contract
            </span>
          )}
        </div>
        <div style={{ display: "flex", gap: "6px" }}>
          <button
            type="button"
            onClick={() => onCorpusSourceChange && onCorpusSourceChange("dataset")}
            style={{
              flex: 1,
              padding: "6px 8px",
              fontSize: "0.76rem",
              fontWeight: 600,
              borderRadius: "6px",
              border: "1px solid",
              borderColor: corpusSource === "dataset" ? "#2563eb" : "#cbd5e1",
              background: corpusSource === "dataset" ? "#2563eb" : "#ffffff",
              color: corpusSource === "dataset" ? "#ffffff" : "#475569",
              cursor: "pointer",
              transition: "all 0.15s ease",
            }}
          >
            📚 CUAD (2,000)
          </button>
          <button
            type="button"
            onClick={() => {
              if (uploadedInfo?.loaded) {
                onCorpusSourceChange && onCorpusSourceChange("uploaded");
              } else if (onNavigate) {
                onNavigate("dashboard");
              }
            }}
            title={uploadedInfo?.loaded ? `Explore ${uploadedInfo.filename}` : "Upload a contract on Dashboard first"}
            style={{
              flex: 1,
              padding: "6px 8px",
              fontSize: "0.76rem",
              fontWeight: 600,
              borderRadius: "6px",
              border: "1px solid",
              borderColor: corpusSource === "uploaded" ? "#16a34a" : "#cbd5e1",
              background: corpusSource === "uploaded" ? "#16a34a" : uploadedInfo?.loaded ? "#f0fdf4" : "#f1f5f9",
              color: corpusSource === "uploaded" ? "#ffffff" : uploadedInfo?.loaded ? "#166534" : "#94a3b8",
              cursor: "pointer",
              transition: "all 0.15s ease",
            }}
          >
            {uploadedInfo?.loaded
              ? `📄 Uploaded (${uploadedInfo.clauses_count || 0})`
              : "📄 Uploaded (None)"}
          </button>
        </div>
        {corpusSource === "uploaded" && uploadedInfo?.filename && (
          <div style={{ marginTop: "6px", fontSize: "0.72rem", color: "#64748b", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            Viewing: <strong style={{ color: "#0f172a" }}>{uploadedInfo.filename}</strong>
          </div>
        )}
        {!uploadedInfo?.loaded && corpusSource === "dataset" && (
          <div style={{ marginTop: "6px", fontSize: "0.72rem", color: "#94a3b8" }}>
            Want to explore your own contract? <button type="button" onClick={() => onNavigate && onNavigate("dashboard")} style={{ background: "none", border: "none", color: "#2563eb", cursor: "pointer", padding: 0, textDecoration: "underline", fontSize: "0.72rem" }}>Upload on Dashboard</button>
          </div>
        )}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); onSearch(); }} className="search-form">
        <textarea
          value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder="Enter query or commercial clause to explore..." rows={3}
        />
        <div className="btn-group">
          <button type="submit" disabled={loading || !query.trim()} className="btn primary-btn">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            {loading ? "Searching..." : "Search"}
          </button>
          <button type="button" onClick={onReset} className="btn secondary-btn">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            Reset
          </button>
        </div>
      </form>

      <div className="example-queries">
        <span className="example-queries-label">Example queries:</span>
        {EXAMPLE_QUERIES.map((eq) => (
          <button
            key={eq}
            type="button"
            className="example-query-btn"
            onClick={() => setQuery(eq)}
          >
            "{eq}"
          </button>
        ))}
      </div>

      {warning && (
        <div className="warning-box">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
            <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
          <span>{warning}</span>
        </div>
      )}

      <div className="sliders-section">
        <div className="section-title">Risk Steering Strengths (-1.0 to +1.0)</div>
        {risks.map((r) => {
          const val = steer[r.id] ?? 0;
          const riskColor = r.color || "#2563eb";
          return (
            <div key={r.id} className="slider-item">
              <div className="slider-header">
                <span className="risk-badge" style={{ backgroundColor: `${riskColor}15`, color: riskColor, border: `1px solid ${riskColor}30` }}>
                  <span style={{ width: 6, height: 6, borderRadius: "50%", backgroundColor: riskColor }}></span>
                  {r.name}
                </span>
                <span className={`risk-val ${val > 0 ? "pos" : val < 0 ? "neg" : ""}`}>
                  {val > 0 ? `+${val.toFixed(2)}` : val.toFixed(2)}
                </span>
              </div>
              <input
                type="range" min="-1" max="1" step="0.05" value={val}
                style={{ accentColor: riskColor }}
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
