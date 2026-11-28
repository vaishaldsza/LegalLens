import React, { useState, useEffect } from "react";
import { clarifyAmbiguity } from "../services/api";

const useLanguage = () => ({ t: (k, def) => def || k });

export default function ResolutionWorkspace({
  ambiguities = [],
  focusedAmbiguity = null,
  onUpdateFinding,
  onProceedToRewrite,
}) {
  const { t } = useLanguage();
  const [selectedAmbiguityId, setSelectedAmbiguityId] = useState(
    focusedAmbiguity?.id || ambiguities[0]?.id || null
  );
  const [selectedOption, setSelectedOption] = useState("");
  const [customIntent, setCustomIntent] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState("");

  const activeFinding = ambiguities.find((a) => a.id === selectedAmbiguityId) || ambiguities[0] || null;

  useEffect(() => {
    if (focusedAmbiguity?.id) {
      setSelectedAmbiguityId(focusedAmbiguity.id);
    }
  }, [focusedAmbiguity]);

  useEffect(() => {
    if (activeFinding) {
      const prompt = activeFinding.clarification_prompt;
      if (prompt?.current_answer) {
        setSelectedOption(prompt.current_answer);
      } else if (prompt?.options?.length > 0) {
        const defaultIdx = prompt.recommended_index ?? 0;
        setSelectedOption(prompt.options[defaultIdx] || prompt.options[0]);
      }
      setCustomIntent("");
      setFeedbackMsg("");
    }
  }, [activeFinding?.id]);

  const handleApplyClarification = async (approvedRewriteId = null) => {
    if (!activeFinding) return;
    setIsSubmitting(true);
    setFeedbackMsg("");

    const answerToSubmit = customIntent.trim() || selectedOption;

    try {
      const updatedFinding = await clarifyAmbiguity({
        finding: activeFinding,
        selectedAnswer: answerToSubmit,
        customIntent: customIntent.trim() ? customIntent.trim() : null,
        approvedRewriteId: approvedRewriteId,
      });

      if (onUpdateFinding) {
        onUpdateFinding(updatedFinding);
      }

      setFeedbackMsg("✓ Clarification applied! Interpretations and suggested rewrites updated.");
      setTimeout(() => setFeedbackMsg(""), 4000);
    } catch (err) {
      setFeedbackMsg(`Error updating clarification: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!activeFinding) {
    return (
      <div
        className="playbook-card glass empty-state-box"
        style={{
          background: "rgba(255, 255, 255, 0.95)",
          border: "2px dashed #cbd5e1",
          borderRadius: 16,
          padding: "48px 24px",
          textAlign: "center",
          color: "#0f172a",
        }}
      >
        <div style={{ fontSize: "2.8rem", marginBottom: 12 }}>💬</div>
        <h3 style={{ color: "#0f172a", fontSize: "1.15rem", fontWeight: 800, margin: "0 0 6px 0" }}>
          No Ambiguities Available for Resolution
        </h3>
        <p style={{ color: "#475569", fontSize: "0.88rem", margin: 0, fontStyle: "normal" }}>
          Upload a contract to identify clauses requiring clarification.
        </p>
      </div>
    );
  }

  const prompt = activeFinding.clarification_prompt || {};
  const interpretations = activeFinding.interpretations || [];

  return (
    <div className="resolution-workspace space-y-6" style={{ color: "#0f172a" }}>
      {/* ── Top Header & Clause Picker ── */}
      <div className="playbook-card glass" style={{ marginBottom: 20, padding: "20px 24px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: "1.5rem" }}>💬</span>
            <div>
              <h3 style={{ display: "flex", alignItems: "center", gap: 10, margin: 0, color: "#0f172a", fontSize: "1.2rem", fontWeight: 800 }}>
                Interactive Clarification Engine
                <span className="playbook-badge" style={{ background: "#ede9fe", color: "#6d28d9", border: "1px solid #ddd6fe", margin: 0 }}>
                  Ground-Truth Alignment
                </span>
              </h3>
              <p style={{ margin: "4px 0 0", color: "#475569", fontSize: "0.85rem" }}>
                Eliminate legal vagueness by answering targeted questions. Your answers dynamically update interpretations and draft clear alternative clauses.
              </p>
            </div>
          </div>

          {/* Clause Selector Dropdown */}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <label style={{ fontSize: "0.82rem", fontWeight: 700, color: "#334155", whiteSpace: "nowrap" }}>Select Clause:</label>
            <select
              value={selectedAmbiguityId || ""}
              onChange={(e) => setSelectedAmbiguityId(e.target.value)}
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
              {ambiguities.map((a) => (
                <option key={a.id} value={a.id}>
                  Clause #{a.clause_index} - {a.type_name} ({a.status})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* ── Main Resolution Workspace Grid ── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 20 }}>
        {/* Left Column: Original Clause Fact & Targeted Clarification Form */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {/* Card 1: Original Contract Grounding */}
          <div className="playbook-card glass" style={{ padding: "20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontWeight: 800, color: "#0f172a", fontSize: "0.95rem" }}>
                  Clause #{activeFinding.clause_index}
                </span>
                <span className="playbook-badge" style={{ margin: 0 }}>
                  {activeFinding.type_name}
                </span>
                <span style={{ fontSize: "0.75rem", color: "#64748b", fontFamily: "monospace" }}>
                  Page {activeFinding.page}
                </span>
              </div>
              <span
                className="playbook-badge"
                style={{
                  margin: 0,
                  background: activeFinding.status === "approved" ? "#d1fae5" : activeFinding.status === "clarified" ? "#ede9fe" : "#f1f5f9",
                  color: activeFinding.status === "approved" ? "#065f46" : activeFinding.status === "clarified" ? "#6d28d9" : "#475569",
                  border: activeFinding.status === "approved" ? "1px solid #a7f3d0" : activeFinding.status === "clarified" ? "1px solid #ddd6fe" : "1px solid #cbd5e1",
                }}
              >
                {activeFinding.status?.toUpperCase() || "PENDING"}
              </span>
            </div>

            <div
              style={{
                fontSize: "0.88rem",
                color: "#1e293b",
                lineHeight: 1.6,
                fontFamily: "serif",
                background: "#f8fafc",
                padding: "12px",
                borderRadius: 8,
                border: "1px solid #e2e8f0",
              }}
            >
              "{activeFinding.original_text}"
            </div>

            <div
              style={{
                fontSize: "0.8rem",
                color: "#92400e",
                background: "#fef3c7",
                border: "1px solid #fde68a",
                borderRadius: 8,
                padding: "8px 12px",
                marginTop: 10,
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <span>⚠️</span>
              <span>Ambiguous Span: <strong>"{activeFinding.ambiguous_span}"</strong></span>
            </div>
          </div>

          {/* Card 2: Targeted Clarification Question & Options */}
          <div className="playbook-card glass" style={{ padding: "20px" }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 10, marginBottom: 14 }}>
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  background: "rgba(109, 40, 217, 0.1)",
                  border: "1px solid rgba(109, 40, 217, 0.2)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "1.1rem",
                }}
              >
                ❓
              </div>
              <div>
                <span style={{ fontSize: "0.72rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "#6d28d9" }}>
                  Targeted Clarification Question
                </span>
                <h4 style={{ margin: "2px 0 0", fontSize: "0.95rem", fontWeight: 800, color: "#0f172a" }}>
                  {prompt.question || `How should '${activeFinding.ambiguous_span}' be clarified?`}
                </h4>
              </div>
            </div>

            {/* Multiple Choice Options */}
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "#475569" }}>Select intended commercial meaning:</span>
              {(prompt.options || []).map((opt, idx) => {
                const isSelected = selectedOption === opt && !customIntent;
                return (
                  <label
                    key={idx}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 10,
                      padding: "12px",
                      borderRadius: 10,
                      border: isSelected ? "1px solid #6366f1" : "1px solid #e2e8f0",
                      background: isSelected ? "#eff6ff" : "#ffffff",
                      boxShadow: isSelected ? "0 2px 6px rgba(99, 102, 241, 0.12)" : "none",
                      cursor: "pointer",
                      fontSize: "0.82rem",
                      transition: "all 0.15s ease",
                    }}
                  >
                    <input
                      type="radio"
                      name="clarification_option"
                      value={opt}
                      checked={isSelected}
                      onChange={() => {
                        setSelectedOption(opt);
                        setCustomIntent("");
                      }}
                      style={{ marginTop: 2 }}
                    />
                    <div style={{ flex: 1 }}>
                      <span style={{ fontWeight: 700, color: "#0f172a" }}>{opt}</span>
                      {idx === (prompt.recommended_index ?? 0) && (
                        <span className="playbook-badge" style={{ marginLeft: 8, background: "#ecfdf5", color: "#059669", border: "1px solid #a7f3d0" }}>
                          Balanced Standard
                        </span>
                      )}
                    </div>
                  </label>
                );
              })}

              {/* Custom Intent Option */}
              <div style={{ marginTop: 6 }}>
                <label style={{ fontSize: "0.78rem", fontWeight: 700, color: "#475569", display: "block", marginBottom: 6 }}>
                  Or provide custom commercial deal terms:
                </label>
                <textarea
                  rows={2}
                  value={customIntent}
                  onChange={(e) => setCustomIntent(e.target.value)}
                  placeholder="e.g., within seven (7) business days following receipt of written invoice..."
                  style={{
                    width: "100%",
                    background: "#ffffff",
                    border: "1px solid #cbd5e1",
                    borderRadius: 8,
                    padding: "10px",
                    fontSize: "0.82rem",
                    color: "#0f172a",
                    fontFamily: "monospace",
                    boxSizing: "border-box",
                  }}
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div style={{ borderTop: "1px solid #e2e8f0", paddingTop: 14, marginTop: 14, display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 10 }}>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleApplyClarification()}
                style={{
                  background: "linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)",
                  color: "#ffffff",
                  padding: "8px 16px",
                  borderRadius: 8,
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  border: "none",
                }}
              >
                <span>{isSubmitting ? "Updating..." : "💾 Save Clarification"}</span>
              </button>

              <button
                type="button"
                onClick={() => onProceedToRewrite && onProceedToRewrite(activeFinding)}
                style={{
                  background: "linear-gradient(135deg, #059669 0%, #047857 100%)",
                  color: "#ffffff",
                  padding: "8px 16px",
                  borderRadius: 8,
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  border: "none",
                }}
              >
                <span>✏️ Proceed to Clause Rewrite Studio →</span>
              </button>
            </div>

            {feedbackMsg && (
              <div
                style={{
                  padding: "10px",
                  borderRadius: 8,
                  fontSize: "0.82rem",
                  marginTop: 10,
                  fontFamily: "monospace",
                  background: feedbackMsg.startsWith("✓") ? "#ecfdf5" : "#fee2e2",
                  color: feedbackMsg.startsWith("✓") ? "#065f46" : "#b91c1c",
                  border: feedbackMsg.startsWith("✓") ? "1px solid #a7f3d0" : "1px solid #fecaca",
                }}
              >
                {feedbackMsg}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Evidence Grounding & Updated Interpretations */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {/* Strict Evidence Partition */}
          <div className="playbook-card glass" style={{ padding: "20px" }}>
            <h4 style={{ margin: "0 0 12px 0", fontSize: "0.82rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "#334155" }}>
              🛡️ Grounding & Information Lineage
            </h4>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div className="playbook-entry" style={{ background: "#ffffff", borderLeft: "4px solid #3b82f6" }}>
                <span style={{ fontSize: "0.72rem", fontWeight: 800, textTransform: "uppercase", color: "#1d4ed8", display: "block", marginBottom: 2 }}>
                  📌 Contract Fact (Unmodified)
                </span>
                <p style={{ color: "#334155", fontSize: "0.8rem", margin: 0, fontStyle: "normal" }}>
                  Original Clause #{activeFinding.clause_index} (Page {activeFinding.page}): verbatim contract text.
                </p>
              </div>

              <div className="playbook-entry" style={{ background: "#ffffff", borderLeft: "4px solid #8b5cf6" }}>
                <span style={{ fontSize: "0.72rem", fontWeight: 800, textTransform: "uppercase", color: "#6d28d9", display: "block", marginBottom: 2 }}>
                  🤖 AI Interpretation Model
                </span>
                <p style={{ color: "#334155", fontSize: "0.8rem", margin: 0, fontStyle: "normal" }}>
                  Identified as {activeFinding.type_name}. Multiple readings modeled without fabricating terms.
                </p>
              </div>

              <div className="playbook-entry" style={{ background: "#ffffff", borderLeft: "4px solid #10b981" }}>
                <span style={{ fontSize: "0.72rem", fontWeight: 800, textTransform: "uppercase", color: "#047857", display: "block", marginBottom: 2 }}>
                  ✍️ User Clarification
                </span>
                <p style={{ color: "#0f172a", fontSize: "0.8rem", margin: 0, fontWeight: 700, fontStyle: "normal" }}>
                  {customIntent ? `"${customIntent}"` : selectedOption ? `"${selectedOption}"` : "Pending user input"}
                </p>
              </div>
            </div>
          </div>

          {/* Active Interpretation Real-time Preview */}
          <div className="playbook-card glass" style={{ padding: "20px" }}>
            <h4 style={{ margin: "0 0 12px 0", fontSize: "0.82rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "#334155" }}>
              ⚖️ Active Plausible Interpretation
            </h4>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {interpretations.map((interp, idx) => {
                const isSelected = activeFinding.selected_interpretation_id === interp.id || idx === 0;
                return (
                  <div
                    key={interp.id || idx}
                    className="playbook-entry"
                    style={{
                      background: "#ffffff",
                      borderColor: isSelected ? "#6366f1" : "#e2e8f0",
                      boxShadow: isSelected ? "0 2px 6px rgba(99, 102, 241, 0.12)" : "none",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                      <span style={{ fontWeight: 800, color: "#0f172a", fontSize: "0.85rem" }}>
                        {interp.label || `Interpretation ${idx + 1}`}
                      </span>
                      {isSelected && (
                        <span className="playbook-badge" style={{ margin: 0, background: "#e0e7ff", color: "#3730a3" }}>
                          Active Alignment
                        </span>
                      )}
                    </div>
                    <div style={{ fontWeight: 700, color: "#334155", fontSize: "0.82rem" }}>{interp.title}</div>
                    <p style={{ color: "#64748b", fontSize: "0.8rem", margin: "4px 0 0", fontStyle: "normal" }}>{interp.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
