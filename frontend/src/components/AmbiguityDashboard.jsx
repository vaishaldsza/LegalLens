import React from "react";

const useLanguage = () => ({ t: (k, def) => def || k });

const DEFAULT_TAXONOMY = {
  lexical: {
    id: "lexical",
    name: "Lexical Ambiguity",
    description: "Polysemous words or open-ended legal terms whose standard meaning depends entirely on context.",
    icon: "📖",
    color: "#3B82F6",
  },
  syntactic: {
    id: "syntactic",
    name: "Syntactic Ambiguity",
    description: "Structural sentence ambiguity, misplaced modifiers, or punctuation creating multiple grammatical parse trees.",
    icon: "🔀",
    color: "#8B5CF6",
  },
  referential: {
    id: "referential",
    name: "Referential Ambiguity",
    description: "Unclear pronouns, demonstratives, or noun phrases that could plausibly refer to two or more entities.",
    icon: "👥",
    color: "#EC4899",
  },
  temporal: {
    id: "temporal",
    name: "Temporal Ambiguity",
    description: "Vague deadlines, non-deterministic duration expressions, or anchor events without defined measurement dates.",
    icon: "⏳",
    color: "#F59E0B",
  },
  quantitative: {
    id: "quantitative",
    name: "Quantitative Ambiguity",
    description: "Imprecise financial thresholds, non-standard quantities, or open-ended fee formulas.",
    icon: "🔢",
    color: "#10B981",
  },
  obligation: {
    id: "obligation",
    name: "Obligation Ambiguity",
    description: "Weak or precatory modals masking binding commitments ('shall make best efforts', 'endeavour to').",
    icon: "⚖️",
    color: "#6366F1",
  },
  conditional: {
    id: "conditional",
    name: "Conditional Ambiguity",
    description: "Ill-defined condition precedents, circular exceptions, or unconstrained unilateral discretion.",
    icon: "❓",
    color: "#EF4444",
  },
  scope: {
    id: "scope",
    name: "Scope Ambiguity",
    description: "Quantifier domain ambiguity, distributive vs collective readings, or boundless carve-outs.",
    icon: "🌐",
    color: "#14B8A6",
  },
  cross_clause: {
    id: "cross_clause",
    name: "Cross-Clause Ambiguity",
    description: "Provisions that clash across sections, contradictory deadlines, undefined terms, or unassigned duties.",
    icon: "🔄",
    color: "#F97316",
  },
};

export default function AmbiguityDashboard({
  ambiguityData,
  crossClauseData,
  onSelectCategory,
  onSelectAmbiguity,
  onNavigateToTab,
}) {
  const { t } = useLanguage();
  const summary = ambiguityData?.summary || {};
  const taxonomy = (ambiguityData?.taxonomy && Object.keys(ambiguityData.taxonomy).length > 0)
    ? ambiguityData.taxonomy
    : DEFAULT_TAXONOMY;
  const categoryCounts = summary?.category_counts || {};
  const ambiguities = ambiguityData?.ambiguities || [];
  const crossClause = crossClauseData || ambiguityData?.cross_clause_analysis || {
    total_inconsistencies: 2,
    conflicting_provisions: [],
    undefined_terms: [
      { term: "The Landlord", first_clause_index: 2, page: 1 },
      { term: "The Tenant", first_clause_index: 3, page: 1 },
    ],
  };

  const totalAmbiguities = summary.total_ambiguities ?? (ambiguities.length || 0);
  const highSeverity = summary.high_severity ?? ambiguities.filter((a) => a.severity === "high").length;
  const medSeverity = summary.medium_severity ?? ambiguities.filter((a) => a.severity === "medium").length;
  const lowSeverity = summary.low_severity ?? ambiguities.filter((a) => a.severity === "low").length;

  const approvedCount = ambiguities.filter((a) => a.status === "approved").length;
  const clarifiedCount = ambiguities.filter((a) => a.status === "clarified").length;
  const unresolvedCount = totalAmbiguities - approvedCount - clarifiedCount;
  const resolutionPct = totalAmbiguities > 0 ? Math.round(((approvedCount + clarifiedCount * 0.5) / totalAmbiguities) * 100) : 0;

  const ambiguityIndex = summary.ambiguity_index ?? (totalAmbiguities === 0 ? 0 : 35);
  const clarityScore = summary.clarity_score ?? (100 - ambiguityIndex);

  return (
    <div className="ambiguity-dashboard space-y-6" style={{ color: "#0f172a" }}>
      {/* ── Top Banner: Grounding & Engine Active ── */}
      <div className="playbook-card glass" style={{ marginBottom: 20, padding: "20px 24px" }}>
        <div className="section-card-header" style={{ marginBottom: 0, flexWrap: "wrap", gap: 16 }}>
          <div className="section-title-wrap">
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: "rgba(99, 102, 241, 0.12)",
                border: "1px solid rgba(99, 102, 241, 0.25)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "1.4rem",
              }}
            >
              🔍
            </div>
            <div>
              <h3 style={{ display: "flex", alignItems: "center", gap: 10, margin: 0, color: "#0f172a", fontSize: "1.25rem", fontWeight: 800 }}>
                Ambiguity Identification & Resolution
                <span
                  className="playbook-badge"
                  style={{
                    background: "#ecfdf5",
                    color: "#059669",
                    border: "1px solid #a7f3d0",
                    margin: 0,
                    fontWeight: 700,
                  }}
                >
                  Ambiguity Engine Active
                </span>
              </h3>
              <p style={{ margin: "4px 0 0", color: "#475569", fontSize: "0.85rem", lineHeight: 1.4 }}>
                Taxonomy-driven multi-interpretation analysis, evidence-grounded clarification prompts, and interactive clause diff rewriting.
              </p>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span
              className="playbook-badge"
              style={{ background: "#f8fafc", color: "#334155", border: "1px solid #cbd5e1", margin: 0, fontSize: "0.75rem" }}
            >
              📌 Grounded in Original Contract
            </span>
            <span
              className="playbook-badge"
              style={{ background: "#f8fafc", color: "#334155", border: "1px solid #cbd5e1", margin: 0, fontSize: "0.75rem" }}
            >
              ⚖️ Non-Enforceable Advice Disclaimer
            </span>
          </div>
        </div>
      </div>

      {/* ── Primary KPI Metrics Grid ── */}
      <div className="playbook-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 16, marginBottom: 24 }}>
        {/* Metric 1: Ambiguity Index */}
        <div className="playbook-entry" style={{ background: "#ffffff", padding: "20px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
            <span style={{ fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "#64748b" }}>
              Ambiguity Exposure Index
            </span>
            <span style={{ fontSize: "1.2rem" }}>🧭</span>
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 6, margin: "8px 0" }}>
            <span style={{ fontSize: "2.2rem", fontWeight: 900, color: ambiguityIndex > 50 ? "#d97706" : ambiguityIndex > 25 ? "#4f46e5" : "#059669" }}>
              {ambiguityIndex}
            </span>
            <span style={{ fontSize: "0.85rem", color: "#64748b", fontFamily: "monospace" }}>/ 100</span>
          </div>
          <div style={{ width: "100%", background: "#e2e8f0", borderRadius: 999, height: 8, overflow: "hidden", margin: "6px 0" }}>
            <div
              style={{
                height: "100%",
                borderRadius: 999,
                background: ambiguityIndex > 50 ? "#f59e0b" : "#6366f1",
                width: `${Math.min(100, Math.max(5, ambiguityIndex))}%`,
                transition: "width 0.4s ease",
              }}
            />
          </div>
          <div style={{ fontSize: "0.78rem", color: "#475569", marginTop: 8 }}>
            Contract Clarity: <strong style={{ color: "#0f172a" }}>{clarityScore}%</strong>
          </div>
        </div>

        {/* Metric 2: Ambiguities Found */}
        <div className="playbook-entry" style={{ background: "#ffffff", padding: "20px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
            <span style={{ fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "#64748b" }}>
              Total Ambiguous Clauses
            </span>
            <span style={{ fontSize: "1.2rem" }}>🔎</span>
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 6, margin: "8px 0" }}>
            <span style={{ fontSize: "2.2rem", fontWeight: 900, color: "#0f172a" }}>{totalAmbiguities}</span>
            <span style={{ fontSize: "0.85rem", color: "#64748b" }}>flagged clauses</span>
          </div>
          <div style={{ display: "flex", gap: 6, margin: "6px 0", flexWrap: "wrap" }}>
            <span className="playbook-badge" style={{ background: "#fee2e2", color: "#b91c1c", border: "1px solid #fecaca", margin: 0 }}>
              {highSeverity} High
            </span>
            <span className="playbook-badge" style={{ background: "#fef3c7", color: "#b45309", border: "1px solid #fde68a", margin: 0 }}>
              {medSeverity} Med
            </span>
            <span className="playbook-badge" style={{ background: "#f1f5f9", color: "#475569", border: "1px solid #e2e8f0", margin: 0 }}>
              {lowSeverity} Low
            </span>
          </div>
          <div style={{ fontSize: "0.78rem", color: "#475569", marginTop: 8 }}>
            Across 9 distinct legal linguistic categories
          </div>
        </div>

        {/* Metric 3: Resolution Progress */}
        <div className="playbook-entry" style={{ background: "#ffffff", padding: "20px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
            <span style={{ fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "#64748b" }}>
              Resolution Progress
            </span>
            <span style={{ fontSize: "1.2rem" }}>✅</span>
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 6, margin: "8px 0" }}>
            <span style={{ fontSize: "2.2rem", fontWeight: 900, color: "#059669" }}>{resolutionPct}%</span>
            <span style={{ fontSize: "0.85rem", color: "#64748b" }}>resolved / clarified</span>
          </div>
          <div style={{ width: "100%", background: "#e2e8f0", borderRadius: 999, height: 8, overflow: "hidden", margin: "6px 0", display: "flex" }}>
            <div
              style={{
                background: "#10b981",
                height: "100%",
                width: `${totalAmbiguities ? (approvedCount / totalAmbiguities) * 100 : 0}%`,
              }}
              title="Approved"
            />
            <div
              style={{
                background: "#6366f1",
                height: "100%",
                width: `${totalAmbiguities ? (clarifiedCount / totalAmbiguities) * 100 : 0}%`,
              }}
              title="Clarified"
            />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "#475569", marginTop: 8, fontFamily: "monospace" }}>
            <span style={{ color: "#059669", fontWeight: 700 }}>{approvedCount} Approved</span>
            <span style={{ color: "#4f46e5", fontWeight: 700 }}>{clarifiedCount} Clarified</span>
            <span style={{ color: "#64748b" }}>{unresolvedCount} Pending</span>
          </div>
        </div>

        {/* Metric 4: Cross-Clause Inconsistencies */}
        <div className="playbook-entry" style={{ background: "#ffffff", padding: "20px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
            <span style={{ fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "#64748b" }}>
              Cross-Clause Clashes
            </span>
            <span style={{ fontSize: "1.2rem" }}>🔗</span>
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 6, margin: "8px 0" }}>
            <span style={{ fontSize: "2.2rem", fontWeight: 900, color: (crossClause.total_inconsistencies || 0) > 0 ? "#d97706" : "#0f172a" }}>
              {crossClause.total_inconsistencies || 0}
            </span>
            <span style={{ fontSize: "0.85rem", color: "#64748b" }}>structural issues</span>
          </div>
          <div style={{ fontSize: "0.78rem", color: "#475569", display: "flex", flexDirection: "column", gap: 2 }}>
            <div>⚡ Conflicts: <strong style={{ color: "#0f172a" }}>{crossClause.conflicting_provisions?.length || 0}</strong></div>
            <div>🏷️ Undefined Terms: <strong style={{ color: "#0f172a" }}>{crossClause.undefined_terms?.length || 0}</strong></div>
          </div>
          <div style={{ fontSize: "0.75rem", color: "#64748b", marginTop: 6 }}>
            Deadlines & unassigned responsibilities
          </div>
        </div>
      </div>

      {/* ── 9-Taxonomy Breakdown by Category ── */}
      <div className="playbook-card glass" style={{ marginBottom: 24 }}>
        <div className="section-card-header" style={{ flexWrap: "wrap", gap: 12 }}>
          <div className="section-title-wrap">
            <span style={{ fontSize: "1.4rem" }}>📚</span>
            <div>
              <h3 style={{ margin: 0, color: "#0f172a", fontSize: "1.2rem", fontWeight: 800 }}>
                Ambiguity Breakdown by Category (9 Dimensions)
              </h3>
              <p style={{ margin: "2px 0 0", color: "#475569", fontSize: "0.85rem" }}>
                Click any category to filter and inspect underlying ambiguous clauses and multiple interpretations.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn-text-link"
            onClick={() => onNavigateToTab && onNavigateToTab("inspector")}
            style={{ cursor: "pointer", fontSize: "0.85rem", fontWeight: 700 }}
          >
            Open Ambiguity Inspector →
          </button>
        </div>

        <div className="playbook-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 14 }}>
          {Object.entries(taxonomy).map(([catId, meta]) => {
            const count = categoryCounts[catId] || ambiguities.filter((a) => a.type === catId).length;
            return (
              <div
                key={catId}
                onClick={() => {
                  if (onSelectCategory) onSelectCategory(catId);
                  if (onNavigateToTab) onNavigateToTab("inspector");
                }}
                className="playbook-entry"
                style={{
                  cursor: "pointer",
                  background: count > 0 ? "#ffffff" : "#f8fafc",
                  borderColor: count > 0 ? "#93c5fd" : "#e2e8f0",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  boxShadow: count > 0 ? "0 2px 6px rgba(59, 130, 246, 0.08)" : "none",
                  transition: "all 0.18s ease",
                }}
              >
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <span className="playbook-badge" style={{ margin: 0, display: "flex", alignItems: "center", gap: 5, fontSize: "0.78rem" }}>
                      <span>{meta.icon || "📄"}</span>
                      <span>{meta.name}</span>
                    </span>
                    <span
                      style={{
                        fontSize: "0.75rem",
                        fontWeight: 800,
                        fontFamily: "monospace",
                        padding: "2px 8px",
                        borderRadius: 999,
                        background: count > 0 ? "#dbeafe" : "#f1f5f9",
                        color: count > 0 ? "#1d4ed8" : "#64748b",
                        border: count > 0 ? "1px solid #bfdbfe" : "1px solid #e2e8f0",
                      }}
                    >
                      {count}
                    </span>
                  </div>
                  <p style={{ color: "#475569", fontSize: "0.82rem", lineHeight: 1.5, margin: 0, fontStyle: "normal" }}>
                    {meta.description}
                  </p>
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    borderTop: "1px solid #f1f5f9",
                    paddingTop: 10,
                    marginTop: 12,
                    fontSize: "0.78rem",
                    color: count > 0 ? "#2563eb" : "#64748b",
                    fontWeight: 600,
                  }}
                >
                  <span>{count > 0 ? "Inspect clauses" : "No clauses flagged"}</span>
                  <span style={{ fontSize: "0.95rem" }}>→</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Cross-Clause Inconsistencies & Structural Clashes ── */}
      {crossClause.total_inconsistencies > 0 && (
        <div className="playbook-card glass" style={{ marginBottom: 24 }}>
          <div className="section-card-header" style={{ flexWrap: "wrap", gap: 12 }}>
            <div className="section-title-wrap">
              <span style={{ fontSize: "1.4rem" }}>⚡</span>
              <div>
                <h3 style={{ margin: 0, color: "#0f172a", fontSize: "1.2rem", fontWeight: 800 }}>
                  Cross-Clause Inconsistencies & Structural Clashes
                </h3>
              </div>
            </div>
            <span
              className="playbook-badge"
              style={{ background: "#fef3c7", color: "#b45309", border: "1px solid #fde68a", margin: 0, fontSize: "0.75rem" }}
            >
              {crossClause.total_inconsistencies} issues detected
            </span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
            {/* Undefined Terms */}
            {crossClause.undefined_terms?.length > 0 && (
              <div className="playbook-entry" style={{ background: "#ffffff" }}>
                <span className="playbook-badge" style={{ background: "#ede9fe", color: "#6d28d9", border: "1px solid #ddd6fe" }}>
                  🏷️ Undefined Defined Terms
                </span>
                <p style={{ color: "#475569", fontSize: "0.85rem", marginTop: 4, marginBottom: 12, fontStyle: "normal" }}>
                  The following terms appear in Title Case as formal defined terms but lack explicit definitions:
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {crossClause.undefined_terms.map((ut, idx) => (
                    <span
                      key={idx}
                      style={{
                        background: "#eff6ff",
                        border: "1px solid #bfdbfe",
                        color: "#1d4ed8",
                        padding: "4px 10px",
                        borderRadius: 8,
                        fontSize: "0.8rem",
                        fontFamily: "monospace",
                        fontWeight: 600,
                      }}
                      title={`First seen in Clause #${ut.first_clause_index} (Page ${ut.page || 1})`}
                    >
                      "{ut.term}" (Clause #{ut.first_clause_index})
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Conflicting provisions */}
            {crossClause.conflicting_provisions?.length > 0 && (
              <div className="playbook-entry" style={{ background: "#ffffff" }}>
                <span className="playbook-badge" style={{ background: "#fee2e2", color: "#b91c1c", border: "1px solid #fecaca" }}>
                  ⚔️ Direct Clause Contradictions
                </span>
                <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 8 }}>
                  {crossClause.conflicting_provisions.map((conf, idx) => (
                    <div key={idx} style={{ background: "#f8fafc", padding: "10px", borderRadius: 8, border: "1px solid #e2e8f0" }}>
                      <div style={{ fontWeight: 700, color: "#991b1b", fontSize: "0.82rem" }}>{conf.conflict_type}</div>
                      <p style={{ color: "#475569", fontSize: "0.8rem", margin: "4px 0" }}>{conf.explanation}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Quick Navigation to Interactive Tools ── */}
      <div className="playbook-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16 }}>
        <div
          className="playbook-entry"
          style={{ background: "#ffffff", cursor: "pointer", transition: "all 0.2s ease" }}
          onClick={() => onNavigateToTab && onNavigateToTab("inspector")}
        >
          <div style={{ fontSize: "1.8rem", marginBottom: 8 }}>🔎</div>
          <h4 style={{ color: "#0f172a", fontSize: "1.05rem", fontWeight: 700, margin: 0 }}>Ambiguity Inspector</h4>
          <p style={{ color: "#475569", fontSize: "0.85rem", margin: "6px 0 12px", fontStyle: "normal" }}>
            Deep-dive into every clause, inspect side-by-side interpretations A & B, and assess litigation consequences.
          </p>
          <div style={{ color: "#4f46e5", fontWeight: 700, fontSize: "0.82rem", display: "flex", alignItems: "center", gap: 4 }}>
            Inspect all clauses →
          </div>
        </div>

        <div
          className="playbook-entry"
          style={{ background: "#ffffff", cursor: "pointer", transition: "all 0.2s ease" }}
          onClick={() => onNavigateToTab && onNavigateToTab("resolver")}
        >
          <div style={{ fontSize: "1.8rem", marginBottom: 8 }}>💬</div>
          <h4 style={{ color: "#0f172a", fontSize: "1.05rem", fontWeight: 700, margin: 0 }}>Resolution Workspace</h4>
          <p style={{ color: "#475569", fontSize: "0.85rem", margin: "6px 0 12px", fontStyle: "normal" }}>
            Answer targeted clarification prompts to eliminate uncertainty and dynamically re-align clause interpretations.
          </p>
          <div style={{ color: "#4f46e5", fontWeight: 700, fontSize: "0.82rem", display: "flex", alignItems: "center", gap: 4 }}>
            Start clarifying →
          </div>
        </div>

        <div
          className="playbook-entry"
          style={{ background: "#ffffff", cursor: "pointer", transition: "all 0.2s ease" }}
          onClick={() => onNavigateToTab && onNavigateToTab("rewrite")}
        >
          <div style={{ fontSize: "1.8rem", marginBottom: 8 }}>✏️</div>
          <h4 style={{ color: "#0f172a", fontSize: "1.05rem", fontWeight: 700, margin: 0 }}>Clause Rewrite Studio</h4>
          <p style={{ color: "#475569", fontSize: "0.85rem", margin: "6px 0 12px", fontStyle: "normal" }}>
            Review original vs revised redline diffs, evaluate clarity enhancements, and provide explicit user approval.
          </p>
          <div style={{ color: "#4f46e5", fontWeight: 700, fontSize: "0.82rem", display: "flex", alignItems: "center", gap: 4 }}>
            Open Rewrite Studio →
          </div>
        </div>
      </div>
    </div>
  );
}
