import React from "react";

export default function HowItWorksTab() {
  return (
    <div className="how-it-works-panel">
      <div>
        <h2>How Activation Steering Works</h2>
        <p style={{ color: "var(--text-muted)", fontSize: "0.9rem", marginTop: 4 }}>
          A direct vector-space approach to finding and steering contract risk clauses in dense embeddings.
        </p>
      </div>

      <div className="how-steps-grid">
        <div className="step-card">
          <div className="step-number">1</div>
          <div className="step-title">Embed clauses</div>
          <p className="step-text">
            Commercial contract clauses are mapped into a dense semantic representation using a sentence transformer model, converting raw legal phrasing into normalized embedding vectors.
          </p>
        </div>

        <div className="step-card">
          <div className="step-number">2</div>
          <div className="step-title">Learn a direction per risk</div>
          <p className="step-text">
            For each contract risk category, difference-in-means vectors and calibrated linear probes are trained on contract-partitioned splits to isolate unit-norm steering directions.
          </p>
        </div>

        <div className="step-card">
          <div className="step-number">3</div>
          <div className="step-title">Add alpha times the direction to the query</div>
          <p className="step-text">
            When you enter a query and adjust a risk slider, the query embedding is modified by adding alpha times the corresponding steering vector, followed by length re-normalization.
          </p>
        </div>

        <div className="step-card">
          <div className="step-number">4</div>
          <div className="step-title">Measure the effect</div>
          <p className="step-text">
            The retrieval engine compares unsteered and steered rankings, tracking rank shifts, clause overlap, and calibrated risk probe scores to reveal how steering re-weights contract meaning.
          </p>
        </div>
      </div>

      <div className="limits-card">
        <h3>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          System Limits
        </h3>
        <ul className="limits-list">
          <li>
            <strong>CUAD commercial contracts only:</strong> Trained and tested exclusively on commercial agreements from the Contract Understanding Atticus Dataset.
          </li>
          <li>
            <strong>Risk = our label set:</strong> "Risk" denotes the specific clause categories in the training data, not a comprehensive legal audit or judicial ruling.
          </li>
          <li>
            <strong>One linear direction per risk:</strong> Each category is represented by a single linear vector in embedding space; multi-faceted contractual nuances may not be fully captured by a single axis.
          </li>
          <li>
            <strong>Steering costs neighbourhood quality:</strong> High steering strength pushes embeddings toward the target risk, but can reduce preservation of unsteered nearest neighbours and query relevance.
          </li>
          <li>
            <strong>The map is for overall structure:</strong> Two-dimensional projections visualize global clusters and query movement; spatial proximity on the map should not be taken as exact high-dimensional nearest neighbours.
          </li>
        </ul>
      </div>
    </div>
  );
}
