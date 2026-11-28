import React, { useState } from "react";

const useLanguage = () => ({ t: (k, def) => def || k });

export default function AmbiguityInspector({
  ambiguities = [],
  selectedCategory = "all",
  onSelectCategory,
  onOpenResolver,
  onOpenRewriteStudio,
}) {
  const { t } = useLanguage();
  const [categoryFilter, setCategoryFilter] = useState(selectedCategory || "all");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [expandedId, setExpandedId] = useState(ambiguities[0]?.id || null);

  const filteredAmbiguities = ambiguities.filter((a) => {
    if (categoryFilter !== "all" && a.type !== categoryFilter) return false;
    if (severityFilter !== "all" && a.severity !== severityFilter) return false;
    if (statusFilter !== "all" && a.status !== statusFilter) return false;
    return true;
  });

  return (
    <div className="ambiguity-inspector space-y-5" style={{ color: "#0f172a" }}>
      {/* ── Filters Bar ── */}
      <div className="playbook-card glass" style={{ marginBottom: 20, padding: "16px 24px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 18 }}>
            {/* Category Filter */}
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <label style={{ fontSize: "0.82rem", fontWeight: 700, color: "#334155" }}>Category:</label>
              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  if (onSelectCategory) onSelectCategory(e.target.value);
                }}
                style={{
                  background: "#ffffff",
                  border: "1px solid #cbd5e1",
                  borderRadius: 8,
                  padding: "6px 12px",
                  fontSize: "0.82rem",
                  color: "#0f172a",
                  fontWeight: 600,
                  outline: "none",
                }}
              >
                <option value="all">All 9 Dimensions</option>
                <option value="lexical">📖 Lexical</option>
                <option value="syntactic">🔀 Syntactic</option>
                <option value="referential">👥 Referential</option>
                <option value="temporal">⏳ Temporal</option>
                <option value="quantitative">🔢 Quantitative</option>
                <option value="obligation">⚖️ Obligation</option>
                <option value="conditional">❓ Conditional</option>
                <option value="scope">🌐 Scope</option>
                <option value="cross_clause">🔄 Cross-Clause</option>
              </select>
            </div>

            {/* Severity Filter */}
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <label style={{ fontSize: "0.82rem", fontWeight: 700, color: "#334155" }}>Severity:</label>
              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
                style={{
                  background: "#ffffff",
                  border: "1px solid #cbd5e1",
                  borderRadius: 8,
                  padding: "6px 12px",
                  fontSize: "0.82rem",
                  color: "#0f172a",
                  fontWeight: 600,
                  outline: "none",
                }}
              >
                <option value="all">All Severities</option>
                <option value="high">🔴 High Exposure</option>
                <option value="medium">🟡 Medium Exposure</option>
                <option value="low">🟢 Low Exposure</option>
              </select>
            </div>

            {/* Status Filter */}
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <label style={{ fontSize: "0.82rem", fontWeight: 700, color: "#334155" }}>Resolution:</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{
                  background: "#ffffff",
                  border: "1px solid #cbd5e1",
                  borderRadius: 8,
                  padding: "6px 12px",
                  fontSize: "0.82rem",
                  color: "#0f172a",
                  fontWeight: 600,
                  outline: "none",
                }}
              >
                <option value="all">All Statuses</option>
                <option value="unresolved">Pending Clarification</option>
                <option value="clarified">Clarified</option>
                <option value="approved">Approved & Resolved</option>
              </select>
            </div>
          </div>

          <div style={{ fontSize: "0.82rem", color: "#64748b", fontFamily: "monospace" }}>
            Showing <strong style={{ color: "#0f172a" }}>{filteredAmbiguities.length}</strong> of {ambiguities.length} clauses
          </div>
        </div>
      </div>

      {/* ── Main List / Empty State ── */}
      {filteredAmbiguities.length === 0 ? (
        <div
          className="playbook-card glass empty-state-box"
          style={{
            background: "rgba(255, 255, 255, 0.95)",
            border: "2px dashed #cbd5e1",
            borderRadius: 16,
            padding: "48px 24px",
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: "2.8rem", marginBottom: 12 }}>🔍</div>
          <h3 style={{ color: "#0f172a", fontSize: "1.15rem", fontWeight: 800, margin: "0 0 6px 0" }}>
            No ambiguous clauses match selected filters
          </h3>
          <p style={{ color: "#475569", fontSize: "0.88rem", margin: 0, fontStyle: "normal" }}>
            Try resetting the category, severity, or resolution status filters.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredAmbiguities.map((item) => {
            const isExpanded = expandedId === item.id;
            const interpretations = item.interpretations || [];

            return (
              <div
                key={item.id}
                id={`ambiguity-card-${item.id}`}
                className="playbook-card glass"
                style={{
                  padding: 0,
                  overflow: "hidden",
                  border: isExpanded ? "1px solid #6366f1" : "1px solid #e2e8f0",
                  boxShadow: isExpanded ? "0 4px 14px rgba(99, 102, 241, 0.15)" : "var(--shadow-soft)",
                  marginBottom: 16,
                }}
              >
                {/* Header Row */}
                <div
                  onClick={() => setExpandedId(isExpanded ? null : item.id)}
                  style={{
                    padding: "16px 20px",
                    cursor: "pointer",
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    background: isExpanded ? "#f8fafc" : "#ffffff",
                    borderBottom: isExpanded ? "1px solid #e2e8f0" : "none",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span style={{ fontSize: "1.4rem" }}>{item.icon || "📄"}</span>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <span style={{ fontWeight: 800, color: "#0f172a", fontSize: "0.95rem" }}>
                          Clause #{item.clause_index}
                        </span>
                        <span className="playbook-badge" style={{ margin: 0 }}>
                          {item.type_name}
                        </span>
                        <span style={{ fontSize: "0.75rem", color: "#64748b", fontFamily: "monospace" }}>
                          Page {item.page}
                        </span>
                      </div>
                      <div style={{ fontSize: "0.82rem", color: "#334155", marginTop: 4 }}>
                        Ambiguous Span:{" "}
                        <mark
                          style={{
                            background: "#fef3c7",
                            color: "#92400e",
                            padding: "2px 6px",
                            borderRadius: 4,
                            border: "1px solid #fde68a",
                            fontWeight: 600,
                          }}
                        >
                          {item.ambiguous_span}
                        </mark>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {/* Severity Badge */}
                    <span
                      className="playbook-badge"
                      style={{
                        margin: 0,
                        background:
                          item.severity === "high"
                            ? "#fee2e2"
                            : item.severity === "medium"
                            ? "#fef3c7"
                            : "#ecfdf5",
                        color:
                          item.severity === "high"
                            ? "#b91c1c"
                            : item.severity === "medium"
                            ? "#b45309"
                            : "#047857",
                        border:
                          item.severity === "high"
                            ? "1px solid #fecaca"
                            : item.severity === "medium"
                            ? "1px solid #fde68a"
                            : "1px solid #a7f3d0",
                      }}
                    >
                      {item.severity ? item.severity.toUpperCase() : "MEDIUM"} RISK
                    </span>

                    {/* Status Badge */}
                    <span
                      className="playbook-badge"
                      style={{
                        margin: 0,
                        background:
                          item.status === "approved"
                            ? "#d1fae5"
                            : item.status === "clarified"
                            ? "#ede9fe"
                            : "#f1f5f9",
                        color:
                          item.status === "approved"
                            ? "#065f46"
                            : item.status === "clarified"
                            ? "#6d28d9"
                            : "#475569",
                        border:
                          item.status === "approved"
                            ? "1px solid #a7f3d0"
                            : item.status === "clarified"
                            ? "1px solid #ddd6fe"
                            : "1px solid #cbd5e1",
                      }}
                    >
                      {item.status === "approved"
                        ? "✓ APPROVED"
                        : item.status === "clarified"
                        ? "💬 CLARIFIED"
                        : "PENDING"}
                    </span>

                    <span style={{ color: "#64748b", fontSize: "0.85rem", marginLeft: 4 }}>
                      {isExpanded ? "▲" : "▼"}
                    </span>
                  </div>
                </div>

                {/* Expanded Details */}
                {isExpanded && (
                  <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: 18, background: "#f8fafc" }}>
                    {/* Original Text Fact Grounding */}
                    <div className="playbook-entry" style={{ background: "#ffffff", padding: "16px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, fontSize: "0.78rem" }}>
                        <span style={{ color: "#4f46e5", fontWeight: 700, display: "flex", alignItems: "center", gap: 4 }}>
                          <span>📌</span> Contract Fact Grounding Citation
                        </span>
                        <span style={{ color: "#64748b", fontFamily: "monospace" }}>
                          Clause #{item.clause_index} • Page {item.page}
                        </span>
                      </div>
                      <div
                        style={{
                          fontSize: "0.88rem",
                          color: "#1e293b",
                          lineHeight: 1.6,
                          fontFamily: "serif",
                          background: "#f1f5f9",
                          padding: "12px",
                          borderRadius: 8,
                          border: "1px solid #e2e8f0",
                        }}
                      >
                        "{item.original_text}"
                      </div>
                      <div style={{ fontSize: "0.8rem", color: "#64748b", marginTop: 8, fontStyle: "italic" }}>
                        {item.explanation}
                      </div>
                    </div>

                    {/* Strict Distinctions Breakdown */}
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
                      <div className="playbook-entry" style={{ background: "#ffffff", borderLeft: "4px solid #3b82f6" }}>
                        <div style={{ fontWeight: 700, color: "#1d4ed8", fontSize: "0.82rem", marginBottom: 4 }}>
                          📄 Contract Fact
                        </div>
                        <p style={{ color: "#334155", fontSize: "0.8rem", margin: 0, fontStyle: "normal" }}>
                          {item.distinctions?.contract_fact || `Clause #${item.clause_index} verbatim text.`}
                        </p>
                      </div>

                      <div className="playbook-entry" style={{ background: "#ffffff", borderLeft: "4px solid #8b5cf6" }}>
                        <div style={{ fontWeight: 700, color: "#6d28d9", fontSize: "0.82rem", marginBottom: 4 }}>
                          🤖 AI Interpretation
                        </div>
                        <p style={{ color: "#334155", fontSize: "0.8rem", margin: 0, fontStyle: "normal" }}>
                          {item.distinctions?.ai_interpretation || "Identified as ambiguous language with divergent readings."}
                        </p>
                      </div>

                      <div className="playbook-entry" style={{ background: "#ffffff", borderLeft: "4px solid #10b981" }}>
                        <div style={{ fontWeight: 700, color: "#047857", fontSize: "0.82rem", marginBottom: 4 }}>
                          ✍️ User Clarification
                        </div>
                        <p style={{ color: "#334155", fontSize: "0.8rem", margin: 0, fontStyle: "normal" }}>
                          {item.distinctions?.user_clarification ||
                            (item.clarification_prompt?.current_answer
                              ? `User selected: "${item.clarification_prompt.current_answer}"`
                              : "Pending human review in Resolution Workspace.")}
                        </p>
                      </div>
                    </div>

                    {/* Plausible Multiple Interpretations */}
                    <div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                        <h5 style={{ margin: 0, fontSize: "0.82rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "#334155" }}>
                          ⚖️ Plausible Multiple Legal Interpretations ({interpretations.length})
                        </h5>
                        <span style={{ fontSize: "0.75rem", color: "#64748b" }}>
                          Identifies legal and financial consequences for each party
                        </span>
                      </div>

                      <div className="playbook-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14 }}>
                        {interpretations.map((interp, idx) => (
                          <div
                            key={interp.id || idx}
                            className="playbook-entry"
                            style={{
                              background: "#ffffff",
                              borderColor: item.selected_interpretation_id === interp.id ? "#6366f1" : "#e2e8f0",
                              boxShadow: item.selected_interpretation_id === interp.id ? "0 2px 8px rgba(99, 102, 241, 0.15)" : "none",
                            }}
                          >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                              <span style={{ fontWeight: 800, color: "#0f172a", fontSize: "0.85rem" }}>
                                {idx === 0 ? "🔵" : "🟣"} {interp.label || `Reading ${idx + 1}`}
                              </span>
                              <span
                                className="playbook-badge"
                                style={{
                                  margin: 0,
                                  background: interp.risk_level === "High Risk" ? "#fee2e2" : "#fef3c7",
                                  color: interp.risk_level === "High Risk" ? "#b91c1c" : "#b45309",
                                  fontSize: "0.7rem",
                                }}
                              >
                                {interp.risk_level || "Moderate Risk"}
                              </span>
                            </div>

                            <div style={{ fontWeight: 700, color: "#0f172a", fontSize: "0.88rem", marginBottom: 4 }}>
                              {interp.title}
                            </div>
                            <p style={{ color: "#475569", fontSize: "0.82rem", lineHeight: 1.5, margin: 0, fontStyle: "normal" }}>
                              {interp.description}
                            </p>

                            {interp.favored_party && (
                              <div style={{ fontSize: "0.78rem", color: "#64748b", marginTop: 8 }}>
                                Favored Party: <strong style={{ color: "#0f172a" }}>{interp.favored_party}</strong>
                              </div>
                            )}

                            {interp.consequences?.length > 0 && (
                              <div style={{ borderTop: "1px solid #f1f5f9", paddingTop: 8, marginTop: 8 }}>
                                <span style={{ fontSize: "0.72rem", textTransform: "uppercase", fontWeight: 700, color: "#dc2626" }}>
                                  Potential Consequences:
                                </span>
                                <ul style={{ margin: "4px 0 0 16px", padding: 0, fontSize: "0.78rem", color: "#64748b" }}>
                                  {interp.consequences.map((c, cIdx) => (
                                    <li key={cIdx}>{c}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div style={{ borderTop: "1px solid #e2e8f0", paddingTop: 14, display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                      <div style={{ fontSize: "0.82rem" }}>
                        {item.status === "approved" && (
                          <span style={{ color: "#059669", fontWeight: 700, fontFamily: "monospace" }}>
                            ✓ Clarified wording approved by user
                          </span>
                        )}
                        {item.status === "clarified" && (
                          <span style={{ color: "#6d28d9", fontWeight: 700, fontFamily: "monospace" }}>
                            💬 Clarified intent recorded: "{item.clarification_prompt?.current_answer}"
                          </span>
                        )}
                        {item.status === "unresolved" && (
                          <span style={{ color: "#d97706", fontWeight: 700, fontFamily: "monospace" }}>
                            ⚡ Requires user clarification to eliminate dispute risk
                          </span>
                        )}
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <button
                          type="button"
                          onClick={() => onOpenResolver && onOpenResolver(item)}
                          className="btn-primary"
                          style={{
                            background: "linear-gradient(135deg, #4f46e5 0%, #4338ca 100%)",
                            color: "#ffffff",
                            padding: "8px 16px",
                            borderRadius: 8,
                            fontSize: "0.82rem",
                            fontWeight: 700,
                            cursor: "pointer",
                            border: "none",
                          }}
                        >
                          💬 Clarification Engine
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenRewriteStudio && onOpenRewriteStudio(item)}
                          style={{
                            background: "#ffffff",
                            border: "1px solid #cbd5e1",
                            color: "#1e293b",
                            padding: "8px 16px",
                            borderRadius: 8,
                            fontSize: "0.82rem",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          ✏️ Clause Rewrite Studio
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
