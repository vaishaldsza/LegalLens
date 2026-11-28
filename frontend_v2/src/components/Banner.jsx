import React from "react";
import { API_BASE } from "../api";

export default function Banner({ health, error }) {
  if (error) {
    return (
      <div className="banner error-banner">
        <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 700 }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          Backend Unreachable: Cannot connect to {API_BASE}
        </div>
        <div style={{ marginTop: 6, fontSize: "0.82rem" }}>
          Start the backend with: <code>python -m uvicorn backend.main:app --port 8000</code> (run from the folder that contains clauses.parquet)
        </div>
      </div>
    );
  }

  if (health?.mock) {
    return (
      <div className="banner mock-banner">
        <span className="badge">DEMO MODE</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
        <strong>Demo data, not measured results</strong>
        {health.mock_reason && <span className="mock-reason">({health.mock_reason})</span>}
      </div>
    );
  }

  return null;
}
