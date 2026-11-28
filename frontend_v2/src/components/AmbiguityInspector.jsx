import React, { useState } from "react";
import { useLanguage } from "../LanguageContext";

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
    <div className="ambiguity-inspector space-y-5">
      {/* Filters Bar */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-4 shadow flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Category Filter */}
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-400">Category:</label>
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                if (onSelectCategory) onSelectCategory(e.target.value);
              }}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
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
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-400">Severity:</label>
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
            >
              <option value="all">All Severities</option>
              <option value="high">🔴 High Exposure</option>
              <option value="medium">🟡 Medium Exposure</option>
              <option value="low">🟢 Low Exposure</option>
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-400">Resolution:</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
            >
              <option value="all">All Statuses</option>
              <option value="unresolved">Pending Clarification</option>
              <option value="clarified">Clarified</option>
              <option value="approved">Approved & Resolved</option>
            </select>
          </div>
        </div>

        <div className="text-xs text-slate-400 font-mono">
          Showing <strong className="text-slate-200">{filteredAmbiguities.length}</strong> of {ambiguities.length} clauses
        </div>
      </div>

      {/* Main List */}
      {filteredAmbiguities.length === 0 ? (
        <div className="bg-slate-800/40 border border-slate-700/60 rounded-xl p-12 text-center text-slate-400">
          <div className="text-3xl mb-2">🔍</div>
          <div className="font-semibold text-slate-300">No ambiguous clauses match selected filters</div>
          <p className="text-xs mt-1">Try resetting the category, severity, or resolution status filters.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredAmbiguities.map((item) => {
            const isExpanded = expandedId === item.id;
            const interpretations = item.interpretations || [];
            const rewrites = item.suggested_rewrites || [];

            return (
              <div
                key={item.id}
                id={`ambiguity-card-${item.id}`}
                className={`bg-slate-800/70 border rounded-xl transition-all shadow-md overflow-hidden ${
                  isExpanded ? "border-indigo-500/60 ring-1 ring-indigo-500/20" : "border-slate-700/70 hover:border-slate-600"
                }`}
              >
                {/* Header Row */}
                <div
                  onClick={() => setExpandedId(isExpanded ? null : item.id)}
                  className="p-4 cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-850/50 hover:bg-slate-800 transition"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xl">{item.icon || "📄"}</span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-100 text-sm">
                          Clause #{item.clause_index}
                        </span>
                        <span className="text-xs px-2 py-0.5 rounded-full font-mono bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                          {item.type_name}
                        </span>
                        <span className="text-xs text-slate-400 font-mono">
                          Page {item.page}
                        </span>
                      </div>
                      <div className="text-xs text-slate-300 mt-1 font-mono">
                        Ambiguous Span: <mark className="bg-amber-500/25 text-amber-200 px-1.5 py-0.5 rounded border border-amber-500/40">{item.ambiguous_span}</mark>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Severity Badge */}
                    <span
                      className={`text-xs px-2.5 py-1 rounded-full font-mono font-medium ${
                        item.severity === "high"
                          ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                          : item.severity === "medium"
                          ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                          : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                      }`}
                    >
                      {item.severity ? item.severity.toUpperCase() : "MEDIUM"} RISK
                    </span>

                    {/* Status Badge */}
                    <span
                      className={`text-xs px-2.5 py-1 rounded-full font-mono font-medium ${
                        item.status === "approved"
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                          : item.status === "clarified"
                          ? "bg-purple-500/20 text-purple-300 border border-purple-500/40"
                          : "bg-slate-700 text-slate-300"
                      }`}
                    >
                      {item.status === "approved"
                        ? "✓ APPROVED"
                        : item.status === "clarified"
                        ? "💬 CLARIFIED"
                        : "PENDING"}
                    </span>

                    <span className="text-slate-400 text-sm ml-2">
                      {isExpanded ? "▲" : "▼"}
                    </span>
                  </div>
                </div>

                {/* Expanded Card Details */}
                {isExpanded && (
                  <div className="p-5 border-t border-slate-700/60 space-y-5 bg-slate-900/60">
                    {/* Evidence & Original Text */}
                    <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3.5 space-y-2">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span className="font-mono text-indigo-400 flex items-center gap-1.5">
                          <span>📌</span> Contract Fact Grounding Citation
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                          Clause #{item.clause_index} • Page {item.page}
                        </span>
                      </div>
                      <div className="text-xs text-slate-200 leading-relaxed font-serif bg-slate-900/60 p-3 rounded border border-slate-800/80">
                        "{item.original_text}"
                      </div>
                      <div className="text-[11px] text-slate-400 italic">
                        {item.explanation}
                      </div>
                    </div>

                    {/* Strict Distinctions Breakdown */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      <div className="bg-slate-900/80 border border-blue-500/30 rounded-lg p-3">
                        <div className="font-semibold text-blue-300 mb-1 flex items-center gap-1.5">
                          <span>📄</span> Contract Fact
                        </div>
                        <p className="text-slate-300 text-[11px]">
                          {item.distinctions?.contract_fact || `Clause #${item.clause_index} verbatim text.`}
                        </p>
                      </div>

                      <div className="bg-slate-900/80 border border-purple-500/30 rounded-lg p-3">
                        <div className="font-semibold text-purple-300 mb-1 flex items-center gap-1.5">
                          <span>🤖</span> AI Interpretation
                        </div>
                        <p className="text-slate-300 text-[11px]">
                          {item.distinctions?.ai_interpretation || "Identified as ambiguous language with divergent readings."}
                        </p>
                      </div>

                      <div className="bg-slate-900/80 border border-emerald-500/30 rounded-lg p-3">
                        <div className="font-semibold text-emerald-300 mb-1 flex items-center gap-1.5">
                          <span>✍️</span> User Clarification
                        </div>
                        <p className="text-slate-300 text-[11px]">
                          {item.distinctions?.user_clarification || (item.clarification_prompt?.current_answer ? `User selected: "${item.clarification_prompt.current_answer}"` : "Pending human review in Resolution Workspace.")}
                        </p>
                      </div>
                    </div>

                    {/* Plausible Multiple Interpretations */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h5 className="font-semibold text-slate-200 text-xs uppercase tracking-wider flex items-center gap-1.5">
                          <span>⚖️</span> Plausible Multiple Legal Interpretations ({interpretations.length})
                        </h5>
                        <span className="text-[11px] text-slate-400">
                          Identifies legal and financial consequences for each party
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        {interpretations.map((interp, idx) => (
                          <div
                            key={interp.id || idx}
                            className={`p-3.5 rounded-lg border text-xs space-y-2 transition ${
                              item.selected_interpretation_id === interp.id
                                ? "bg-indigo-950/40 border-indigo-500/60 ring-1 ring-indigo-500/30"
                                : "bg-slate-900/70 border-slate-700/80"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-100 flex items-center gap-1">
                                {idx === 0 ? "🔵" : "🟣"} {interp.label || `Reading ${idx + 1}`}
                              </span>
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded font-mono font-medium ${
                                  interp.risk_level === "High Risk"
                                    ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                                    : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                }`}
                              >
                                {interp.risk_level || "Moderate Risk"}
                              </span>
                            </div>

                            <div className="font-semibold text-slate-200">{interp.title}</div>
                            <p className="text-slate-300 text-[11px] leading-relaxed">
                              {interp.description}
                            </p>

                            {interp.favored_party && (
                              <div className="text-[11px] text-slate-400">
                                Favored Party: <strong className="text-slate-200">{interp.favored_party}</strong>
                              </div>
                            )}

                            {interp.consequences?.length > 0 && (
                              <div className="pt-2 border-t border-slate-850 space-y-1">
                                <span className="text-[10px] uppercase tracking-wider font-semibold text-rose-300">
                                  Potential Consequences:
                                </span>
                                <ul className="list-disc list-inside text-[11px] text-slate-400 space-y-0.5">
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
                    <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-slate-400 flex items-center gap-2">
                        {item.status === "approved" && (
                          <span className="text-emerald-400 font-mono flex items-center gap-1">
                            <span>✓</span> Clarified wording approved by user
                          </span>
                        )}
                        {item.status === "clarified" && (
                          <span className="text-purple-400 font-mono flex items-center gap-1">
                            <span>💬</span> Clarified intent recorded: "{item.clarification_prompt?.current_answer}"
                          </span>
                        )}
                        {item.status === "unresolved" && (
                          <span className="text-amber-400 font-mono">
                            ⚡ Requires user clarification to eliminate dispute risk
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => onOpenResolver && onOpenResolver(item)}
                          className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow transition flex items-center gap-1.5"
                        >
                          <span>💬</span> Clarification Engine
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenRewriteStudio && onOpenRewriteStudio(item)}
                          className="px-3.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-100 text-xs font-semibold shadow transition flex items-center gap-1.5"
                        >
                          <span>✏️</span> Clause Rewrite Studio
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
