import React from "react";

export default function Banner({ health, error }) {
  if (error) {
    return (
      <div className="banner error-banner">
        <strong>Backend Unreachable:</strong> Cannot connect to <code>http://localhost:8000</code>.
        <div style={{ marginTop: 4 }}>
          Run the backend with: <code>uvicorn backend.main:app --reload --port 8000</code>
        </div>
      </div>
    );
  }
  if (health?.mock) {
    return (
      <div className="banner mock-banner">
        <span className="badge">DEMO MODE</span>
        <strong>Demo data, not measured results</strong>
        {health.mock_reason && <span className="mock-reason">({health.mock_reason})</span>}
      </div>
    );
  }
  return null;
}
