import React, { useState, useEffect } from "react";
import { useLanguage } from "../LanguageContext";
import { computeRewriteDiff, clarifyAmbiguity } from "../api";

export default function ClauseRewriteStudio({
  ambiguities = [],
  focusedAmbiguity = null,
  onUpdateFinding,
}) {
  const { t } = useLanguage();
  const [selectedAmbiguityId, setSelectedAmbiguityId] = useState(
    focusedAmbiguity?.id || ambiguities[0]?.id || null
  );

  const activeFinding = ambiguities.find((a) => a.id === selectedAmbiguityId) || ambiguities[0] || null;

  const [selectedRewriteId, setSelectedRewriteId] = useState(null);
  const [editableRevisedText, setEditableRevisedText] = useState("");
  const [isEditingCustom, setIsEditingCustom] = useState(false);
  const [diffData, setDiffData] = useState(null);
  const [isDiffLoading, setIsDiffLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (focusedAmbiguity?.id) {
      setSelectedAmbiguityId(focusedAmbiguity.id);
    }
  }, [focusedAmbiguity]);

  useEffect(() => {
    if (activeFinding) {
      const rewrites = activeFinding.suggested_rewrites || [];
      const defaultRw = rewrites.find((r) => r.id === activeFinding.active_rewrite_id) || rewrites[0] || null;
      if (defaultRw) {
        setSelectedRewriteId(defaultRw.id);
        setEditableRevisedText(defaultRw.revised_text);
        if (defaultRw.diff) {
          setDiffData(defaultRw.diff);
        } else {
          loadDiff(activeFinding.original_text, defaultRw.revised_text);
        }
      } else {
        setEditableRevisedText(activeFinding.original_text);
        setDiffData(null);
      }
      setIsEditingCustom(false);
      setFeedback("");
    }
  }, [activeFinding?.id]);

  const loadDiff = async (orig, rev) => {
    setIsDiffLoading(true);
    try {
      const res = await computeRewriteDiff({ originalText: orig, revisedText: rev });
      setDiffData(res);
    } catch {
      // Fallback simple word diff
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
      <div className="bg-slate-800/60 border border-slate-700/80 rounded-xl p-12 text-center text-slate-400">
        <div className="text-3xl mb-2">✏️</div>
        <h4 className="font-semibold text-slate-200">No Ambiguity Selected for Rewriting</h4>
        <p className="text-xs text-slate-400 mt-1">Upload a contract and select an ambiguous clause to suggest clearer wording.</p>
      </div>
    );
  }

  const rewrites = activeFinding.suggested_rewrites || [];
  const currentRw = rewrites.find((r) => r.id === selectedRewriteId) || rewrites[0] || {};

  return (
    <div className="clause-rewrite-studio space-y-6">
      {/* Studio Header */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-4 shadow flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h3 className="font-semibold text-slate-100 flex items-center gap-2">
            <span>✏️</span> Clause Rewrite Studio & Visual Diff
            <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono">
              Redline Verification
            </span>
          </h3>
          <p className="text-xs text-slate-400">
            Suggest clearer alternative wording while preserving intended meaning. Highlight changes and require explicit user approval.
          </p>
        </div>

        {/* Clause Switcher */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          <label className="text-xs text-slate-400 font-medium whitespace-nowrap">Clause:</label>
          <select
            value={selectedAmbiguityId || ""}
            onChange={(e) => setSelectedAmbiguityId(e.target.value)}
            className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 w-full md:w-64 font-mono"
          >
            {ambiguities.map((a) => (
              <option key={a.id} value={a.id}>
                Clause #{a.clause_index} - {a.type_name} ({a.status})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Preset Rewriting Options */}
      <div className="bg-slate-800/60 border border-slate-700/70 rounded-xl p-4 shadow space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Suggested Alternative Formulations ({rewrites.length})
          </span>
          <span className="text-xs text-slate-400 font-mono">
            {activeFinding.type_name} • Clause #{activeFinding.clause_index}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {rewrites.map((rw) => (
            <div
              key={rw.id}
              onClick={() => handleSelectRewritePreset(rw)}
              className={`p-3 rounded-lg border text-xs cursor-pointer transition flex flex-col justify-between ${
                selectedRewriteId === rw.id && !isEditingCustom
                  ? "bg-emerald-950/40 border-emerald-500/70 ring-1 ring-emerald-500/30 text-slate-100"
                  : "bg-slate-900/60 border-slate-700/80 hover:bg-slate-900/90 text-slate-300"
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-200">{rw.label}</span>
                  {rw.approval_status === "approved" && (
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono">
                      ✓ Approved
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 line-clamp-2">
                  {rw.rationale}
                </p>
              </div>
              <div className="mt-2 text-[10px] text-emerald-400 font-mono flex items-center justify-between">
                <span>{selectedRewriteId === rw.id && !isEditingCustom ? "● Active in Diff View" : "Click to view diff"}</span>
                <span>→</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Visual Diff View: Original vs Revised */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left: Original Clause Text */}
        <div className="bg-slate-800/70 border border-slate-700/80 rounded-xl p-4 shadow space-y-3">
          <div className="flex items-center justify-between border-b border-slate-700/60 pb-2.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-rose-300 flex items-center gap-1.5 font-mono">
              <span>📄</span> Original Contract Clause #{activeFinding.clause_index}
            </span>
            <span className="text-[11px] font-mono text-slate-400">
              Page {activeFinding.page} • Contract Fact
            </span>
          </div>

          <div className="p-4 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-slate-200 leading-relaxed font-serif min-h-[160px]">
            "{activeFinding.original_text}"
          </div>

          <div className="text-[11px] text-rose-300/80 font-mono bg-rose-500/10 p-2 rounded border border-rose-500/20">
            Ambiguous Element: <strong>"{activeFinding.ambiguous_span}"</strong>
          </div>
        </div>

        {/* Right: Revised Clause Text (Editable) */}
        <div className="bg-slate-800/70 border border-emerald-500/40 rounded-xl p-4 shadow space-y-3">
          <div className="flex items-center justify-between border-b border-slate-700/60 pb-2.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5 font-mono">
              <span>✏️</span> Suggested Clearer Revision
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="text-[11px] text-slate-300 hover:text-emerald-300 font-mono transition"
              >
                {copied ? "✓ Copied!" : "📋 Copy"}
              </button>
            </div>
          </div>

          <textarea
            rows={6}
            value={editableRevisedText}
            onChange={handleCustomTextChange}
            className="w-full p-4 rounded-lg bg-slate-950/80 border border-emerald-500/30 text-xs text-slate-100 leading-relaxed font-serif focus:outline-none focus:border-emerald-500 min-h-[160px]"
          />

          <div className="text-[11px] text-emerald-300/90 font-mono bg-emerald-500/10 p-2 rounded border border-emerald-500/20 flex items-center justify-between">
            <span>Rationale: {currentRw.rationale || "Rewritten to eliminate subjective interpretation while preserving intent."}</span>
            {isEditingCustom && <span className="text-amber-300 font-bold ml-2">(Custom Edits)</span>}
          </div>
        </div>
      </div>

      {/* Visual Token Diff Highlights */}
      <div className="bg-slate-800/70 border border-slate-700/80 rounded-xl p-5 shadow space-y-3">
        <div className="flex items-center justify-between border-b border-slate-700/60 pb-2.5">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-200 flex items-center gap-2">
            <span>🔬</span> Token-Level Change Redline
          </h4>

          {diffData && (
            <div className="flex items-center gap-3 text-xs font-mono">
              <span className="text-emerald-400">+{diffData.words_added} words</span>
              <span className="text-rose-400">-{diffData.words_deleted} words</span>
              <span className="text-slate-400">Similarity: {Math.round(diffData.similarity_score * 100)}%</span>
            </div>
          )}
        </div>

        {/* Diff Display Tokens */}
        <div className="p-4 rounded-lg bg-slate-950/80 border border-slate-800 text-xs leading-relaxed font-serif">
          {diffData?.tokens ? (
            <div className="flex flex-wrap gap-1 items-center">
              {diffData.tokens.map((tok, idx) => {
                if (tok.type === "equal") {
                  return <span key={idx} className="text-slate-200">{tok.text}</span>;
                } else if (tok.type === "delete") {
                  return (
                    <del
                      key={idx}
                      className="bg-rose-500/25 text-rose-300 line-through px-1 rounded border border-rose-500/40"
                      title="Removed ambiguous text"
                    >
                      {tok.text}
                    </del>
                  );
                } else if (tok.type === "insert") {
                  return (
                    <ins
                      key={idx}
                      className="bg-emerald-500/25 text-emerald-200 no-underline font-semibold px-1 rounded border border-emerald-500/40"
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
            <div className="text-slate-400 text-xs italic">
              {isDiffLoading ? "Calculating redline tokens..." : "Diff view ready."}
            </div>
          )}
        </div>
      </div>

      {/* User Approval Workflow & Mandatory Disclaimer */}
      <div className="bg-slate-900/90 border border-slate-700 rounded-xl p-5 shadow space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h4 className="text-xs font-semibold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
              <span>✍️</span> Explicit User Review & Approval
            </h4>
            <p className="text-xs text-slate-400 mt-0.5">
              LegalLens requires explicit human approval before any rewritten clause is adopted.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={isSaving}
              onClick={handleRejectRevision}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-semibold transition"
            >
              Reject / Keep Original
            </button>

            <button
              type="button"
              disabled={isSaving}
              onClick={handleApproveRevision}
              className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold shadow-lg shadow-emerald-600/20 transition flex items-center gap-1.5"
            >
              <span>{isSaving ? "Saving..." : "✓ Approve Revision"}</span>
            </button>
          </div>
        </div>

        {feedback && (
          <div className={`p-2.5 rounded-lg text-xs font-mono ${feedback.startsWith("✓") ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" : "bg-rose-500/20 text-rose-300"}`}>
            {feedback}
          </div>
        )}

        {/* Mandatory Enforceability & Grounding Disclaimer */}
        <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800/80 text-[11px] text-slate-500 space-y-1">
          <div className="font-semibold text-slate-400 flex items-center gap-1.5">
            <span>⚠️</span> Statutory Notice & Non-Enforceability Disclaimer
          </div>
          <p>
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
