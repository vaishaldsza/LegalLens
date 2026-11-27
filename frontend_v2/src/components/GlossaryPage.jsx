import React, { useState } from "react";

const INITIAL_GLOSSARY = [
  {
    term: "Adhesion Contract",
    category: "Contract Law",
    risk: "Medium",
    riskColor: "#f59e0b",
    definition:
      "A standard-form 'take-it-or-leave-it' agreement drafted by one party with superior bargaining power, offering the other party little to no opportunity to negotiate terms.",
  },
  {
    term: "Indemnification",
    category: "Liability",
    risk: "High",
    riskColor: "#ef4444",
    definition:
      "An agreement where one party promises to compensate the other for specified damages, liabilities, or defense costs resulting from a breach or third-party claim.",
  },
  {
    term: "Force Majeure",
    category: "General",
    risk: "Low",
    riskColor: "#10b981",
    definition:
      "A provision excusing parties from contractual obligations due to unforeseeable and unavoidable catastrophic events (e.g., natural disasters, war, pandemic shutdowns).",
  },
  {
    term: "Liquidated Damages",
    category: "Financial",
    risk: "Medium",
    riskColor: "#f59e0b",
    definition:
      "A pre-agreed financial amount set in the contract payable upon breach. Under Section 74 of the Indian Contract Act, courts only award reasonable compensation up to this ceiling.",
  },
  {
    term: "Uncapped Liability",
    category: "Liability",
    risk: "High",
    riskColor: "#ef4444",
    definition:
      "The absence of a monetary ceiling on total damages recoverable under the contract, exposing a signing entity to potentially unlimited financial ruin.",
  },
  {
    term: "Severability Clause",
    category: "Contract Law",
    risk: "Low",
    riskColor: "#10b981",
    definition:
      "A clause ensuring that if one term of the contract is judged illegal or unenforceable by a court, the remaining provisions of the agreement remain in full effect.",
  },
  {
    term: "Non-Compete Covenant",
    category: "Contract Law",
    risk: "High",
    riskColor: "#ef4444",
    definition:
      "A term restricting an employee or vendor from working for competitors. Post-termination restraints are void under Section 27 of the Indian Contract Act 1872.",
  },
  {
    term: "Arbitration Seat",
    category: "Dispute Resolution",
    risk: "Medium",
    riskColor: "#f59e0b",
    definition:
      "The legal and geographical jurisdiction governing the arbitral procedure. Dictates which courts have supervisory authority and set-aside powers over awards.",
  },
  {
    term: "Trap Chain",
    category: "Risk Intelligence",
    risk: "High",
    riskColor: "#ef4444",
    definition:
      "A predatory combination of seemingly innocuous clauses (e.g., auto-renewal + 90-day certified mail notice + liquidated damages) that together trap the signer into unwanted obligations.",
  },
];

export default function GlossaryPage() {
  const [terms, setTerms] = useState(INITIAL_GLOSSARY);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTerm, setNewTerm] = useState({ term: "", category: "General", risk: "Low", definition: "" });

  const categories = ["All", "Contract Law", "Liability", "Financial", "Dispute Resolution", "Risk Intelligence", "General"];

  const filteredTerms = terms.filter((t) => {
    const matchesCat = category === "All" || t.category === category;
    const matchesSearch =
      t.term.toLowerCase().includes(search.toLowerCase()) ||
      t.definition.toLowerCase().includes(search.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const handleAddSubmit = (e) => {
    e.preventDefault();
    if (!newTerm.term.trim() || !newTerm.definition.trim()) return;
    const colorMap = { "Low": "#10b981", "Medium": "#f59e0b", "High": "#ef4444" };
    const item = { ...newTerm, riskColor: colorMap[newTerm.risk] || "#10b981" };
    setTerms([item, ...terms]);
    setNewTerm({ term: "", category: "General", risk: "Low", definition: "" });
    setShowAddModal(false);
  };

  return (
    <div className="glossary-page-container">
      {/* ── Header ── */}
      <div className="glossary-header-row">
        <div>
          <h1 className="glossary-title">Legal Terms Glossary</h1>
          <p className="glossary-subtitle">
            Plain-English translations of high-stakes contractual legalese, statutory citations, and risk tags.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="btn-add-term"
        >
          <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
          </svg>
          Add New Legal Term
        </button>
      </div>

      {/* ── Controls (Search + Categories) ── */}
      <div className="glossary-controls glass">
        <div className="glossary-search-box">
          <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search encyclopedia by term, keyword, or concept..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="glossary-categories-row">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`cat-pill-btn ${category === cat ? "active" : ""}`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* ── Terms Grid ── */}
      <div className="glossary-grid">
        {filteredTerms.map((t, idx) => (
          <div key={idx} className="glossary-card glass">
            <div className="card-top-row">
              <span className="glossary-cat-tag">{t.category}</span>
              <span
                className="glossary-risk-tag"
                style={{
                  color: t.riskColor,
                  backgroundColor: `${t.riskColor}15`,
                  borderColor: `${t.riskColor}30`,
                }}
              >
                {t.risk} Risk
              </span>
            </div>
            <h3 className="glossary-term-name">{t.term}</h3>
            <p className="glossary-def-text">{t.definition}</p>
          </div>
        ))}
      </div>

      {/* ── Add Modal ── */}
      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Add Term to Legal Glossary</h3>
              <button onClick={() => setShowAddModal(false)} className="modal-close-btn">✕</button>
            </div>
            <form onSubmit={handleAddSubmit} className="vault-add-form">
              <div className="form-group">
                <label className="form-label">Legal Term</label>
                <input
                  type="text"
                  placeholder="e.g. Liquidated Damages"
                  value={newTerm.term}
                  onChange={(e) => setNewTerm({ ...newTerm, term: e.target.value })}
                  className="form-input"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Category</label>
                <select
                  value={newTerm.category}
                  onChange={(e) => setNewTerm({ ...newTerm, category: e.target.value })}
                  className="form-input"
                >
                  <option value="Contract Law">Contract Law</option>
                  <option value="Liability">Liability</option>
                  <option value="Financial">Financial</option>
                  <option value="Dispute Resolution">Dispute Resolution</option>
                  <option value="Risk Intelligence">Risk Intelligence</option>
                  <option value="General">General</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Risk Severity</label>
                <select
                  value={newTerm.risk}
                  onChange={(e) => setNewTerm({ ...newTerm, risk: e.target.value })}
                  className="form-input"
                >
                  <option value="Low">Low Risk</option>
                  <option value="Medium">Medium Risk</option>
                  <option value="High">High Risk</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Plain-English Definition</label>
                <textarea
                  placeholder="Explain what this term means in plain English..."
                  value={newTerm.definition}
                  onChange={(e) => setNewTerm({ ...newTerm, definition: e.target.value })}
                  className="form-input"
                  rows={3}
                  required
                />
              </div>
              <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", marginTop: 16 }}>
                <button type="button" onClick={() => setShowAddModal(false)} className="btn secondary-btn">Cancel</button>
                <button type="submit" className="btn primary-btn">Add Term</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
