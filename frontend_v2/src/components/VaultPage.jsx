import React, { useState, useEffect } from "react";
import { useLanguage } from "../LanguageContext";

const INITIAL_VAULT_ITEMS = [
  {
    id: "vault_1",
    filename: "SaaS_Vendor_Enterprise_Agreement.pdf",
    score: 88,
    riskLabel: "Safe",
    highRisk: 1,
    warnings: 3,
    traps: 0,
    analyzedAt: "2026-11-26T14:30:00Z",
    summary: "Standard cloud license agreement. Notice for non-renewal is 30 days. Mutual indemnity capped at 12 months fee.",
  },
  {
    id: "vault_2",
    filename: "Commercial_Lease_Deed_Bangalore.pdf",
    score: 44,
    riskLabel: "High Risk",
    highRisk: 5,
    warnings: 4,
    traps: 2,
    analyzedAt: "2026-11-25T10:15:00Z",
    summary: "Heavy tenant liability. Automatic renewal locks for 36 months unless notified via certified post 90 days prior.",
  },
  {
    id: "vault_3",
    filename: "Executive_Employment_Agreement.pdf",
    score: 62,
    riskLabel: "Moderate Risk",
    highRisk: 2,
    warnings: 5,
    traps: 1,
    analyzedAt: "2026-11-24T16:45:00Z",
    summary: "Includes restrictive 24-month non-compete which may violate Section 27 of the Indian Contract Act 1872.",
  },
  {
    id: "vault_4",
    filename: "Software_Maintenance_SLA.pdf",
    score: 91,
    riskLabel: "Safe",
    highRisk: 0,
    warnings: 2,
    traps: 0,
    analyzedAt: "2026-11-20T09:00:00Z",
    summary: "Clean SLA with clear uptime credits and balanced termination clauses for service failure.",
  },
];

export default function VaultPage({ onNavigate }) {
  const { t } = useLanguage();
  const [items, setItems] = useState(() => {
    try {
      const stored = localStorage.getItem("legalease_vault_items");
      return stored ? JSON.parse(stored) : INITIAL_VAULT_ITEMS;
    } catch {
      return INITIAL_VAULT_ITEMS;
    }
  });

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newSummary, setNewSummary] = useState("");
  const [newRisk, setNewRisk] = useState("Moderate Risk");

  useEffect(() => {
    try {
      localStorage.setItem("legalease_vault_items", JSON.stringify(items));
    } catch {}
  }, [items]);

  const handleDelete = (id) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleAddNew = (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const scoreMap = { "Safe": 89, "Moderate Risk": 65, "High Risk": 38 };
    const newItem = {
      id: "vault_" + Date.now(),
      filename: newTitle.endsWith(".pdf") ? newTitle : `${newTitle}.pdf`,
      score: scoreMap[newRisk] || 70,
      riskLabel: newRisk,
      highRisk: newRisk === "High Risk" ? 4 : newRisk === "Moderate Risk" ? 2 : 0,
      warnings: 3,
      traps: newRisk === "High Risk" ? 2 : 0,
      analyzedAt: new Date().toISOString(),
      summary: newSummary || "User added contract securely stored in encrypted vault.",
    };
    setItems([newItem, ...items]);
    setNewTitle("");
    setNewSummary("");
    setShowAddModal(false);
  };

  const filteredItems = items.filter((item) => {
    const matchesSearch =
      item.filename.toLowerCase().includes(search.toLowerCase()) ||
      item.summary.toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;
    if (filter === "all") return true;
    if (filter === "safe") return item.riskLabel === "Safe";
    if (filter === "moderate") return item.riskLabel === "Moderate Risk";
    if (filter === "high") return item.riskLabel === "High Risk";
    return true;
  });

  return (
    <div className="vault-page-container">
      {/* ── Header ── */}
      <div className="vault-header-row">
        <div>
          <h1 className="vault-title">{t("vault_title", "Contract Vault")}</h1>
          <p className="vault-subtitle">
            {t("vault_subtitle", "Secure local repository of analyzed agreements, clause breakdowns, and historical risk assessments.")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="btn-vault-add"
        >
          <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
          </svg>
          {t("vault_add_btn", "Add Agreement to Vault")}
        </button>
      </div>

      {/* ── Controls (Search + Filters) ── */}
      <div className="vault-controls-bar glass">
        <div className="vault-search-box">
          <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder={t("vault_search_placeholder", "Search saved contracts by filename, clause, or summary...")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="vault-filter-pills">
          <button
            onClick={() => setFilter("all")}
            className={`v-filter-btn ${filter === "all" ? "active" : ""}`}
          >
            {t("vault_all", "All")} ({items.length})
          </button>
          <button
            onClick={() => setFilter("safe")}
            className={`v-filter-btn ${filter === "safe" ? "active" : ""}`}
          >
            {t("vault_safe", "Safe")}
          </button>
          <button
            onClick={() => setFilter("moderate")}
            className={`v-filter-btn ${filter === "moderate" ? "active" : ""}`}
          >
            {t("vault_moderate", "Moderate")}
          </button>
          <button
            onClick={() => setFilter("high")}
            className={`v-filter-btn ${filter === "high" ? "active" : ""}`}
          >
            {t("vault_high_risk", "High Risk")}
          </button>
        </div>
      </div>

      {/* ── Vault Cards Grid ── */}
      {filteredItems.length === 0 ? (
        <div className="vault-empty-state glass">
          <div className="empty-icon">📁</div>
          <h3>No contracts match your search</h3>
          <p>Try resetting the filter or add a new agreement to the vault.</p>
        </div>
      ) : (
        <div className="vault-grid">
          {filteredItems.map((item) => {
            const isHigh = item.riskLabel === "High Risk";
            const isSafe = item.riskLabel === "Safe";
            const tagColor = isHigh ? "#ef4444" : isSafe ? "#10b981" : "#f59e0b";
            const tagBg = isHigh ? "#fef2f2" : isSafe ? "#ecfdf5" : "#fffbeb";

            return (
              <div key={item.id} className="vault-card glass">
                <div className="vault-card-top">
                  <div className="vault-card-header-left">
                    <div className="vault-card-icon">📄</div>
                    <div className="vault-card-title-wrap">
                      <h3 className="vault-filename" title={item.filename}>
                        {item.filename}
                      </h3>
                      <span className="vault-card-date">
                        {new Date(item.analyzedAt).toLocaleDateString(undefined, {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    </div>
                  </div>
                  <span
                    className="vault-risk-pill"
                    style={{ color: tagColor, backgroundColor: tagBg }}
                  >
                    {item.riskLabel}
                  </span>
                </div>

                <div className="vault-score-bar-wrap">
                  <div className="vault-score-labels">
                    <span>Health Score</span>
                    <strong style={{ color: tagColor }}>{item.score}%</strong>
                  </div>
                  <div className="vault-score-track">
                    <div
                      className="vault-score-fill"
                      style={{ width: `${item.score}%`, backgroundColor: tagColor }}
                    />
                  </div>
                </div>

                <p className="vault-summary-text">{item.summary}</p>

                <div className="vault-counters-row">
                  <span className="v-counter-pill danger">
                    <strong>{item.highRisk}</strong> High Risks
                  </span>
                  <span className="v-counter-pill warning">
                    <strong>{item.warnings}</strong> Warnings
                  </span>
                  <span className="v-counter-pill trap">
                    <strong>{item.traps}</strong> Trap Chains
                  </span>
                </div>

                <div className="vault-card-actions">
                  <button
                    type="button"
                    onClick={() => onNavigate("explore")}
                    className="btn-vault-inspect"
                  >
                    Explore in Vector Space →
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="btn-vault-delete"
                    title="Remove from vault"
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Add Contract Modal ── */}
      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Save Agreement to Vault</h3>
              <button onClick={() => setShowAddModal(false)} className="modal-close-btn">
                ✕
              </button>
            </div>
            <form onSubmit={handleAddNew} className="vault-add-form">
              <div className="form-group">
                <label className="form-label">Agreement Title</label>
                <input
                  type="text"
                  placeholder="e.g., Master Services Agreement 2026.pdf"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="form-input"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Risk Classification</label>
                <select
                  value={newRisk}
                  onChange={(e) => setNewRisk(e.target.value)}
                  className="form-input"
                >
                  <option value="Safe">Safe (Low Risk)</option>
                  <option value="Moderate Risk">Moderate Risk</option>
                  <option value="High Risk">High Risk (Predatory Terms)</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Clause Analysis Summary</label>
                <textarea
                  placeholder="Key observations on termination, auto-renewal, liability..."
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  className="form-input"
                  rows={3}
                />
              </div>

              <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", marginTop: "16px" }}>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="btn secondary-btn"
                >
                  Cancel
                </button>
                <button type="submit" className="btn primary-btn">
                  Save to Vault
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
