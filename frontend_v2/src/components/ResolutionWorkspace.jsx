import React, { useState, useEffect } from "react";
import { useLanguage } from "../LanguageContext";
import { clarifyAmbiguity } from "../api";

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
      <div className="bg-slate-800/60 border border-slate-700/80 rounded-xl p-12 text-center text-slate-400">
        <div className="text-3xl mb-2">💬</div>
        <h4 className="font-semibold text-slate-200">No Ambiguities Available for Resolution</h4>
        <p className="text-xs text-slate-400 mt-1">Upload a contract to identify clauses requiring clarification.</p>
      </div>
    );
  }

  const prompt = activeFinding.clarification_prompt || {};
  const interpretations = activeFinding.interpretations || [];

  return (
    <div className="resolution-workspace space-y-6">
      {/* Top Header & Clause Picker */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-4 shadow flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h3 className="font-semibold text-slate-100 flex items-center gap-2">
            <span>💬</span> Interactive Clarification Engine
            <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 font-mono">
              Ground-Truth Alignment
            </span>
          </h3>
          <p className="text-xs text-slate-400">
            Eliminate legal vagueness by answering targeted questions. Your answers dynamically update interpretations and draft clear alternative clauses.
          </p>
        </div>

        {/* Clause Selector Dropdown */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          <label className="text-xs text-slate-400 font-medium whitespace-nowrap">Select Clause:</label>
          <select
            value={selectedAmbiguityId || ""}
            onChange={(e) => setSelectedAmbiguityId(e.target.value)}
            className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-purple-500 w-full md:w-64 font-mono"
          >
            {ambiguities.map((a) => (
              <option key={a.id} value={a.id}>
                Clause #{a.clause_index} - {a.type_name} ({a.status})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Resolution Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (7 cols): Original Clause Fact & Targeted Clarification Form */}
        <div className="lg:col-span-7 space-y-5">
          {/* Card 1: Original Contract Grounding */}
          <div className="bg-slate-800/70 border border-slate-700/80 rounded-xl p-4 shadow space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-200 font-mono">
                  Clause #{activeFinding.clause_index}
                </span>
                <span className="text-xs px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-mono border border-indigo-500/30">
                  {activeFinding.type_name}
                </span>
                <span className="text-xs text-slate-400 font-mono">
                  Page {activeFinding.page}
                </span>
              </div>
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full font-mono font-medium ${
                  activeFinding.status === "approved"
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                    : activeFinding.status === "clarified"
                    ? "bg-purple-500/20 text-purple-300 border border-purple-500/40"
                    : "bg-slate-700 text-slate-300"
                }`}
              >
                {activeFinding.status?.toUpperCase() || "PENDING"}
              </span>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-950/70 border border-slate-800 text-xs text-slate-200 leading-relaxed font-serif">
              "{activeFinding.original_text}"
            </div>

            <div className="text-xs text-amber-300 font-mono flex items-center gap-2 bg-amber-500/10 p-2 rounded border border-amber-500/20">
              <span>⚠️</span>
              <span>Ambiguous Span: <strong>"{activeFinding.ambiguous_span}"</strong></span>
            </div>
          </div>

          {/* Card 2: Targeted Clarification Question & Options */}
          <div className="bg-slate-800/70 border border-purple-500/40 rounded-xl p-5 shadow space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-purple-600/20 border border-purple-500/40 flex items-center justify-center text-lg text-purple-400">
                ❓
              </div>
              <div>
                <span className="text-[11px] font-semibold text-purple-300 uppercase tracking-wider">
                  Targeted Clarification Question
                </span>
                <h4 className="text-sm font-bold text-slate-100 mt-0.5">
                  {prompt.question || `How should '${activeFinding.ambiguous_span}' be clarified?`}
                </h4>
              </div>
            </div>

            {/* Multiple Choice Options */}
            <div className="space-y-2.5 pt-2">
              <span className="text-xs text-slate-400 font-medium">Select intended commercial meaning:</span>
              {(prompt.options || []).map((opt, idx) => (
                <label
                  key={idx}
                  className={`flex items-start gap-3 p-3 rounded-lg border text-xs cursor-pointer transition ${
                    selectedOption === opt && !customIntent
                      ? "bg-purple-950/40 border-purple-500/70 ring-1 ring-purple-500/30 text-slate-100"
                      : "bg-slate-900/60 border-slate-700/80 hover:bg-slate-900/90 text-slate-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="clarification_option"
                    value={opt}
                    checked={selectedOption === opt && !customIntent}
                    onChange={() => {
                      setSelectedOption(opt);
                      setCustomIntent("");
                    }}
                    className="mt-0.5 text-purple-600 focus:ring-purple-500"
                  />
                  <div className="flex-1">
                    <span className="font-semibold text-slate-200">{opt}</span>
                    {idx === (prompt.recommended_index ?? 0) && (
                      <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono border border-emerald-500/30">
                        Balanced Standard
                      </span>
                    )}
                  </div>
                </label>
              ))}

              {/* Custom Intent Option */}
              <div className="pt-2">
                <label className="text-xs text-slate-400 font-medium block mb-1.5">
                  Or provide custom commercial deal terms:
                </label>
                <textarea
                  rows={2}
                  value={customIntent}
                  onChange={(e) => setCustomIntent(e.target.value)}
                  placeholder="e.g., within seven (7) business days following receipt of written invoice..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-xs text-slate-100 focus:outline-none focus:border-purple-500 placeholder-slate-500 font-mono"
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-3 border-t border-slate-700/60 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleApplyClarification()}
                className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs font-semibold shadow transition flex items-center gap-1.5"
              >
                <span>{isSubmitting ? "Updating..." : "💾 Save Clarification"}</span>
              </button>

              <button
                type="button"
                onClick={() => onProceedToRewrite && onProceedToRewrite(activeFinding)}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow transition flex items-center gap-1.5"
              >
                <span>✏️ Proceed to Clause Rewrite Studio →</span>
              </button>
            </div>

            {feedbackMsg && (
              <div className={`p-2.5 rounded-lg text-xs font-mono ${feedbackMsg.startsWith("✓") ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" : "bg-rose-500/20 text-rose-300"}`}>
                {feedbackMsg}
              </div>
            )}
          </div>
        </div>

        {/* Right Column (5 cols): Evidence Grounding & Updated Interpretations */}
        <div className="lg:col-span-5 space-y-5">
          {/* Strict Evidence Partition */}
          <div className="bg-slate-800/70 border border-slate-700/80 rounded-xl p-4 shadow space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <span>🛡️</span> Grounding & Information Lineage
            </h4>

            <div className="space-y-2 text-xs">
              <div className="p-2.5 rounded bg-slate-900/80 border border-blue-500/30">
                <span className="text-[10px] font-mono font-bold text-blue-300 uppercase block mb-1">
                  📌 Contract Fact (Unmodified)
                </span>
                <p className="text-slate-300 text-[11px]">
                  Original Clause #{activeFinding.clause_index} (Page {activeFinding.page}): verbatim contract text.
                </p>
              </div>

              <div className="p-2.5 rounded bg-slate-900/80 border border-purple-500/30">
                <span className="text-[10px] font-mono font-bold text-purple-300 uppercase block mb-1">
                  🤖 AI Interpretation Model
                </span>
                <p className="text-slate-300 text-[11px]">
                  Identified as {activeFinding.type_name}. Multiple readings modeled without fabricating terms.
                </p>
              </div>

              <div className="p-2.5 rounded bg-slate-900/80 border border-emerald-500/30">
                <span className="text-[10px] font-mono font-bold text-emerald-300 uppercase block mb-1">
                  ✍️ User Clarification
                </span>
                <p className="text-slate-200 text-[11px] font-semibold">
                  {customIntent ? `"${customIntent}"` : selectedOption ? `"${selectedOption}"` : "Pending user input"}
                </p>
              </div>
            </div>
          </div>

          {/* Active Interpretation Real-time Preview */}
          <div className="bg-slate-800/70 border border-slate-700/80 rounded-xl p-4 shadow space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <span>⚖️</span> Active Plausible Interpretation
            </h4>

            {interpretations.map((interp, idx) => {
              const isSelected = activeFinding.selected_interpretation_id === interp.id || idx === 0;
              return (
                <div
                  key={interp.id || idx}
                  className={`p-3 rounded-lg border text-xs space-y-1.5 transition ${
                    isSelected
                      ? "bg-indigo-950/40 border-indigo-500/60 ring-1 ring-indigo-500/20"
                      : "bg-slate-900/50 border-slate-800 opacity-60"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-200">
                      {interp.label || `Interpretation ${idx + 1}`}
                    </span>
                    {isSelected && (
                      <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-mono">
                        Active Alignment
                      </span>
                    )}
                  </div>
                  <div className="font-semibold text-slate-300 text-[11px]">{interp.title}</div>
                  <p className="text-slate-400 text-[11px]">{interp.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
