import React, { useState, useEffect } from "react";
import { computeRewriteDiff, clarifyAmbiguity } from "../services/api";

const useLanguage = () => ({ t: (k, def) => def || k });

export default function ClauseRewriteStudio({
  ambiguities = [],
  focusedAmbiguity = null,
  onUpdateFinding,
}) {
  const { t } = useLanguage();
  const [selectedAmbiguityId, setSelectedAmbiguityId] = useState(
    focusedAmbiguity?.id || ambiguities[0]?.id || null
  );
  const [selectedRewriteId, setSelectedRewriteId] = useState(null);
  const [editableRevisedText, setEditableRevisedText] = useState("");
  const [diffData, setDiffData] = useState(null);
  const [isDiffLoading, setIsDiffLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [copied, setCopied] = useState(false);
  const [isEditingCustom, setIsEditingCustom] = useState(false);

  const activeFinding = ambiguities.find((a) => a.id === selectedAmbiguityId) || ambiguities[0] || null;

  useEffect(() => {
    if (focusedAmbiguity?.id) {
      setSelectedAmbiguityId(focusedAmbiguity.id);
    }
  }, [focusedAmbiguity]);

  useEffect(() => {
    if (activeFinding) {
      const rewrites = activeFinding.suggested_rewrites || [];
      const initial = rewrites[0] || {
        id: "rw_default",
        label: "Clarified Formulation",
        revised_text: activeFinding.original_text,
        rationale: "Default wording.",
      };
      setSelectedRewriteId(initial.id);
      setEditableRevisedText(initial.revised_text);
      setIsEditingCustom(false);
      setFeedback("");

      if (initial.diff) {
        setDiffData(initial.diff);
      } else {
        loadDiff(activeFinding.original_text, initial.revised_text);
      }
    }
  }, [activeFinding?.id]);

  const loadDiff = async (orig, rev) => {
    setIsDiffLoading(true);
    try {
      const res = await computeRewriteDiff({ originalText: orig, revisedText: rev });
      setDiffData(res);
    } catch {
      setDiffData(null);
    } finally {
      setIsDiffLoading(false);
    }
  };

  const handleSelectRewritePreset = (rw) => {
    setSelectedRewriteId(rw.id);
    setEditableRevisedText(rw.revised_text);
    setIsEditingCustom(false);
    if (rw.diff) {
      setDiffData(rw.diff);
    } else {
      loadDiff(activeFinding.original_text, rw.revised_text);
    }
  };

  const handleCustomTextChange = (e) => {
    const newText = e.target.value;
    setEditableRevisedText(newText);
    setIsEditingCustom(true);
    loadDiff(activeFinding.original_text, newText);
  };

  const handleApproveRevision = async () => {
    if (!activeFinding) return;
    setIsSaving(true);
    try {
      const updated = await clarifyAmbiguity({
        finding: activeFinding,
        selectedAnswer: activeFinding.clarification_prompt?.current_answer || "Approved revised wording",
        customIntent: isEditingCustom ? editableRevisedText : null,
        approvedRewriteId: isEditingCustom ? "rw_user_custom" : selectedRewriteId,
      });

      if (onUpdateFinding) {
        onUpdateFinding(updated);
      }
      setFeedback("✓ Clause revision approved and recorded!");
      setTimeout(() => setFeedback(""), 4000);
    } catch (err) {
      setFeedback(`Error: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleRejectRevision = async () => {
    if (!activeFinding) return;
    setIsSaving(true);
    try {
      const updated = {
        ...activeFinding,
        status: "rejected",
      };
      if (onUpdateFinding) {
        onUpdateFinding(updated);
      }
      setFeedback("Revision rejected. Original clause remains in effect.");
      setTimeout(() => setFeedback(""), 4000);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(editableRevisedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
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
        <div style={{ fontSize: "2.8rem", marginBottom: 12 }}>✏️</div>
        <h3 style={{ color: "#0f172a", fontSize: "1.15rem", fontWeight: 800, margin: "0 0 6px 0" }}>
          No Ambiguity Selected for Rewriting
        </h3>
        <p style={{ color: "#475569", fontSize: "0.88rem", margin: 0, fontStyle: "normal" }}>
          Upload a contract and select an ambiguous clause to suggest clearer wording.
        </p>
      </div>
    );
  }

  const rewrites = activeFinding.suggested_rewrites || [];
  const currentRw = rewrites.find((r) => r.id === selectedRewriteId) || rewrites[0] || {};

  return (
    <div className="clause-rewrite-studio space-y-6" style={{ color: "#0f172a" }}>
      {/* ── Studio Header ── */}
      <div className="playbook-card glass" style={{ marginBottom: 20, padding: "20px 24px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: "1.5rem" }}>✏️</span>
            <div>
              <h3 style={{ display: "flex", alignItems: "center", gap: 10, margin: 0, color: "#0f172a", fontSize: "1.2rem", fontWeight: 800 }}>
                Clause Rewrite Studio & Visual Diff
                <span className="playbook-badge" style={{ background: "#ecfdf5", color: "#059669", border: "1px solid #a7f3d0", margin: 0 }}>
                  Redline Verification
                </span>
              </h3>
              <p style={{ margin: "4px 0 0", color: "#475569", fontSize: "0.85rem" }}>
                Suggest clearer alternative wording while preserving intended meaning. Highlight changes and require explicit user approval.
              </p>
            </div>
          </div>

          {/* Clause Switcher */}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <label style={{ fontSize: "0.82rem", fontWeight: 700, color: "#334155", whiteSpace: "nowrap" }}>Clause:</label>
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

      {/* ── Preset Rewriting Options ── */}
      <div className="playbook-card glass" style={{ marginBottom: 20, padding: "20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <span style={{ fontSize: "0.82rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "#334155" }}>
            Suggested Alternative Formulations ({rewrites.length})
          </span>
          <span style={{ fontSize: "0.75rem", color: "#64748b", fontFamily: "monospace" }}>
            {activeFinding.type_name} • Clause #{activeFinding.clause_index}
          </span>
        </div>

        <div className="playbook-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14 }}>
          {rewrites.map((rw) => {
            const isSelected = selectedRewriteId === rw.id && !isEditingCustom;
            return (
              <div
                key={rw.id}
                onClick={() => handleSelectRewritePreset(rw)}
                className="playbook-entry"
                style={{
                  background: isSelected ? "#f0fdf4" : "#ffffff",
                  borderColor: isSelected ? "#10b981" : "#e2e8f0",
                  boxShadow: isSelected ? "0 2px 8px rgba(16, 185, 129, 0.15)" : "none",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                    <span style={{ fontWeight: 800, color: "#0f172a", fontSize: "0.88rem" }}>{rw.label}</span>
                    {rw.approval_status === "approved" && (
                      <span className="playbook-badge" style={{ background: "#d1fae5", color: "#065f46", margin: 0 }}>
                        ✓ Approved
                      </span>
                    )}
                  </div>
                  <p style={{ color: "#475569", fontSize: "0.82rem", margin: 0, fontStyle: "normal", lineHeight: 1.5 }}>
                    {rw.rationale}
                  </p>
                </div>
                <div style={{ borderTop: "1px solid #f1f5f9", paddingTop: 8, marginTop: 10, fontSize: "0.75rem", color: isSelected ? "#059669" : "#64748b", fontWeight: 700, display: "flex", justifyContent: "space-between" }}>
                  <span>{isSelected ? "● Active in Diff View" : "Click to view diff"}</span>
                  <span>→</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Visual Diff View: Original vs Revised ── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 20, marginBottom: 20 }}>
        {/* Left: Original Clause Text */}
        <div className="playbook-card glass" style={{ padding: "20px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #e2e8f0", paddingBottom: 10, marginBottom: 12 }}>
            <span style={{ fontSize: "0.78rem", fontWeight: 800, textTransform: "uppercase", color: "#b91c1c", display: "flex", alignItems: "center", gap: 6 }}>
              <span>📄</span> Original Contract Clause #{activeFinding.clause_index}
            </span>
            <span style={{ fontSize: "0.75rem", fontFamily: "monospace", color: "#64748b" }}>
              Page {activeFinding.page} • Contract Fact
            </span>
          </div>

          <div
            style={{
              padding: "16px",
              borderRadius: 8,
              background: "#fef2f2",
              border: "1px solid #fecaca",
              fontSize: "0.88rem",
              color: "#1e293b",
              lineHeight: 1.6,
              fontFamily: "serif",
              minHeight: 140,
            }}
          >
            "{activeFinding.original_text}"
          </div>

          <div
            style={{
              fontSize: "0.78rem",
              color: "#991b1b",
              background: "#fee2e2",
              padding: "8px 12px",
              borderRadius: 6,
              border: "1px solid #fecaca",
              marginTop: 10,
              fontFamily: "monospace",
            }}
          >
            Ambiguous Element: <strong>"{activeFinding.ambiguous_span}"</strong>
          </div>
        </div>

        {/* Right: Revised Clause Text (Editable) */}
        <div className="playbook-card glass" style={{ padding: "20px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #e2e8f0", paddingBottom: 10, marginBottom: 12 }}>
            <span style={{ fontSize: "0.78rem", fontWeight: 800, textTransform: "uppercase", color: "#047857", display: "flex", alignItems: "center", gap: 6 }}>
              <span>✏️</span> Suggested Clearer Revision
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="btn-text-link"
              style={{ fontSize: "0.78rem", cursor: "pointer" }}
            >
              {copied ? "✓ Copied!" : "📋 Copy"}
            </button>
          </div>

          <textarea
            rows={5}
            value={editableRevisedText}
            onChange={handleCustomTextChange}
            style={{
              width: "100%",
              padding: "16px",
              borderRadius: 8,
              background: "#f0fdf4",
              border: "1px solid #a7f3d0",
              fontSize: "0.88rem",
              color: "#1e293b",
              lineHeight: 1.6,
              fontFamily: "serif",
              minHeight: 140,
              boxSizing: "border-box",
              outline: "none",
            }}
          />

          <div
            style={{
              fontSize: "0.78rem",
              color: "#065f46",
              background: "#d1fae5",
              padding: "8px 12px",
              borderRadius: 6,
              border: "1px solid #a7f3d0",
              marginTop: 10,
              display: "flex",
              justifyContent: "space-between",
            }}
          >
            <span>Rationale: {currentRw.rationale || "Rewritten to eliminate subjective interpretation while preserving intent."}</span>
            {isEditingCustom && <strong style={{ color: "#b45309" }}>(Custom Edits)</strong>}
          </div>
        </div>
      </div>

      {/* ── Visual Token Diff Highlights ── */}
      <div className="playbook-card glass" style={{ marginBottom: 20, padding: "20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #e2e8f0", paddingBottom: 10, marginBottom: 12 }}>
          <h4 style={{ margin: 0, fontSize: "0.82rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "#334155", display: "flex", alignItems: "center", gap: 6 }}>
            <span>🔬</span> Token-Level Change Redline
          </h4>

          {diffData && (
            <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: "0.78rem", fontFamily: "monospace" }}>
              <span style={{ color: "#047857", fontWeight: 700 }}>+{diffData.words_added} words</span>
              <span style={{ color: "#b91c1c", fontWeight: 700 }}>-{diffData.words_deleted} words</span>
              <span style={{ color: "#475569" }}>Similarity: {Math.round(diffData.similarity_score * 100)}%</span>
            </div>
          )}
        </div>

        {/* Diff Display Tokens */}
        <div
          style={{
            padding: "16px",
            borderRadius: 8,
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            fontSize: "0.88rem",
            lineHeight: 1.8,
            fontFamily: "serif",
          }}
        >
          {diffData?.tokens ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4, alignItems: "center" }}>
              {diffData.tokens.map((tok, idx) => {
                if (tok.type === "equal") {
                  return <span key={idx} style={{ color: "#1e293b" }}>{tok.text}</span>;
                } else if (tok.type === "delete") {
                  return (
                    <del
                      key={idx}
                      style={{
                        background: "#fee2e2",
                        color: "#991b1b",
                        textDecoration: "line-through",
                        padding: "2px 6px",
                        borderRadius: 4,
                        border: "1px solid #fecaca",
                      }}
                      title="Removed ambiguous text"
                    >
                      {tok.text}
                    </del>
                  );
                } else if (tok.type === "insert") {
                  return (
                    <ins
                      key={idx}
                      style={{
                        background: "#dcfce7",
                        color: "#166534",
                        textDecoration: "none",
                        fontWeight: 700,
                        padding: "2px 6px",
                        borderRadius: 4,
                        border: "1px solid #bbf7d0",
                      }}
                      title="Clarified objective wording"
                    >
                      {tok.text}
                    </ins>
                  );
                }
                return null;
              })}
            </div>
          ) : (
            <div style={{ color: "#64748b", fontSize: "0.85rem", fontStyle: "italic" }}>
              {isDiffLoading ? "Calculating redline tokens..." : "Diff view ready."}
            </div>
          )}
        </div>
      </div>

      {/* ── User Approval Workflow & Mandatory Disclaimer ── */}
      <div className="playbook-card glass" style={{ padding: "20px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 14, marginBottom: 12 }}>
          <div>
            <h4 style={{ margin: 0, fontSize: "0.85rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "#0f172a", display: "flex", alignItems: "center", gap: 6 }}>
              <span>✍️</span> Explicit User Review & Approval
            </h4>
            <p style={{ margin: "4px 0 0", fontSize: "0.82rem", color: "#475569" }}>
              LegalLens requires explicit human approval before any rewritten clause is adopted.
            </p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button
              type="button"
              disabled={isSaving}
              onClick={handleRejectRevision}
              style={{
                background: "#ffffff",
                border: "1px solid #cbd5e1",
                color: "#475569",
                padding: "8px 16px",
                borderRadius: 8,
                fontSize: "0.82rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Reject / Keep Original
            </button>

            <button
              type="button"
              disabled={isSaving}
              onClick={handleApproveRevision}
              style={{
                background: "linear-gradient(135deg, #059669 0%, #047857 100%)",
                color: "#ffffff",
                padding: "8px 18px",
                borderRadius: 8,
                fontSize: "0.82rem",
                fontWeight: 700,
                cursor: "pointer",
                border: "none",
                boxShadow: "0 2px 8px rgba(5, 150, 105, 0.25)",
              }}
            >
              <span>{isSaving ? "Saving..." : "✓ Approve Revision"}</span>
            </button>
          </div>
        </div>

        {feedback && (
          <div
            style={{
              padding: "10px",
              borderRadius: 8,
              fontSize: "0.82rem",
              fontFamily: "monospace",
              marginBottom: 12,
              background: feedback.startsWith("✓") ? "#ecfdf5" : "#fee2e2",
              color: feedback.startsWith("✓") ? "#065f46" : "#b91c1c",
              border: feedback.startsWith("✓") ? "1px solid #a7f3d0" : "1px solid #fecaca",
            }}
          >
            {feedback}
          </div>
        )}

        {/* Mandatory Enforceability & Grounding Disclaimer */}
        <div
          style={{
            padding: "12px 16px",
            borderRadius: 8,
            background: "#f8fafc",
            border: "1px solid #e2e8f0",
            fontSize: "0.78rem",
            color: "#64748b",
            lineHeight: 1.5,
          }}
        >
          <div style={{ fontWeight: 700, color: "#475569", display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
            <span>⚠️</span> Statutory Notice & Non-Enforceability Disclaimer
          </div>
          <p style={{ margin: 0 }}>
            LegalLens does not claim 100% accuracy, zero hallucinations, or legally enforceable generated clauses.
            The revised clauses and redline differences provided above are AI-assisted draft suggestions based on
            clarification prompts. They do not constitute formal legal counsel, statutory interpretations, or guaranteed
            binding contracts. Both parties must seek qualified legal counsel prior to formal execution.
          </p>
        </div>
      </div>
    </div>
  );
}
