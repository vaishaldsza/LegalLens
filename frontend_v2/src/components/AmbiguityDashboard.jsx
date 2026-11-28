import React, { useState } from "react";
import { useLanguage } from "../LanguageContext";

export default function AmbiguityDashboard({
  ambiguityData,
  crossClauseData,
  onSelectCategory,
  onSelectAmbiguity,
  onNavigateToTab,
}) {
  const { t } = useLanguage();
  const summary = ambiguityData?.summary || {};
  const taxonomy = ambiguityData?.taxonomy || {};
  const categoryCounts = summary?.category_counts || {};
  const ambiguities = ambiguityData?.ambiguities || [];
  const crossClause = crossClauseData || ambiguityData?.cross_clause_analysis || {};

  const totalAmbiguities = summary.total_ambiguities || ambiguities.length || 0;
  const highSeverity = summary.high_severity || ambiguities.filter((a) => a.severity === "high").length;
  const medSeverity = summary.medium_severity || ambiguities.filter((a) => a.severity === "medium").length;
  const lowSeverity = summary.low_severity || ambiguities.filter((a) => a.severity === "low").length;

  const approvedCount = ambiguities.filter((a) => a.status === "approved").length;
  const clarifiedCount = ambiguities.filter((a) => a.status === "clarified").length;
  const unresolvedCount = totalAmbiguities - approvedCount - clarifiedCount;
  const resolutionPct = totalAmbiguities > 0 ? Math.round(((approvedCount + clarifiedCount * 0.5) / totalAmbiguities) * 100) : 0;

  const ambiguityIndex = summary.ambiguity_index ?? 35;
  const clarityScore = summary.clarity_score ?? (100 - ambiguityIndex);

  return (
    <div className="ambiguity-dashboard space-y-6">
      {/* Top Banner Alert / Grounding Notice */}
      <div className="bg-slate-900/80 border border-indigo-500/30 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-lg backdrop-blur">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-xl text-indigo-400">
            🔍
          </div>
          <div>
            <h3 className="font-semibold text-slate-100 flex items-center gap-2">
              Resurrect 2026: Ambiguity Identification & Resolution
              <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono">
                PS-6 Engine Active
              </span>
            </h3>
            <p className="text-xs text-slate-400">
              Taxonomy-driven multi-interpretation analysis, evidence-grounded clarification prompts, and interactive clause diff rewriting.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded bg-slate-800 text-slate-300 border border-slate-700 font-mono">
            📌 Grounded in Original Contract
          </span>
          <span className="px-2.5 py-1 rounded bg-slate-800 text-slate-300 border border-slate-700 font-mono">
            ⚖️ Non-Enforceable Advice Disclaimer
          </span>
        </div>
      </div>

      {/* Primary KPI Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Ambiguity Index */}
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-4 shadow flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">Ambiguity Exposure Index</span>
            <span className="text-base">🧭</span>
          </div>
          <div className="my-2 flex items-baseline gap-2">
            <span className={`text-3xl font-extrabold ${ambiguityIndex > 50 ? "text-amber-400" : ambiguityIndex > 25 ? "text-indigo-400" : "text-emerald-400"}`}>
              {ambiguityIndex}
            </span>
            <span className="text-xs text-slate-500 font-mono">/ 100</span>
          </div>
          <div className="w-full bg-slate-700/60 rounded-full h-2 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${ambiguityIndex > 50 ? "bg-amber-500" : "bg-indigo-500"}`}
              style={{ width: `${Math.min(100, Math.max(5, ambiguityIndex))}%` }}
            />
          </div>
          <span className="text-[11px] text-slate-400 mt-2">
            Contract Clarity: <strong className="text-slate-200">{clarityScore}%</strong>
          </span>
        </div>

        {/* Metric 2: Ambiguities Found */}
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-4 shadow flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">Total Ambiguous Clauses</span>
            <span className="text-base">🔎</span>
          </div>
          <div className="my-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-100">{totalAmbiguities}</span>
            <span className="text-xs text-slate-400">flagged clauses</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-mono text-[11px] border border-rose-500/30">
              {highSeverity} High
            </span>
            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[11px] border border-amber-500/30">
              {medSeverity} Med
            </span>
            <span className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-300 font-mono text-[11px]">
              {lowSeverity} Low
            </span>
          </div>
          <span className="text-[11px] text-slate-400 mt-2">Across 9 distinct legal linguistic categories</span>
        </div>

        {/* Metric 3: Resolution Progress */}
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-4 shadow flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">Resolution Progress</span>
            <span className="text-base">✅</span>
          </div>
          <div className="my-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-emerald-400">{resolutionPct}%</span>
            <span className="text-xs text-slate-400">resolved / clarified</span>
          </div>
          <div className="w-full bg-slate-700/60 rounded-full h-2 overflow-hidden flex">
            <div className="bg-emerald-500 h-full transition-all" style={{ width: `${totalAmbiguities ? (approvedCount / totalAmbiguities) * 100 : 0}%` }} title="Approved" />
            <div className="bg-indigo-400 h-full transition-all" style={{ width: `${totalAmbiguities ? (clarifiedCount / totalAmbiguities) * 100 : 0}%` }} title="Clarified" />
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2 font-mono">
            <span className="text-emerald-400">{approvedCount} Approved</span>
            <span className="text-indigo-400">{clarifiedCount} Clarified</span>
            <span className="text-slate-400">{unresolvedCount} Pending</span>
          </div>
        </div>

        {/* Metric 4: Cross-Clause Inconsistencies */}
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-4 shadow flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">Cross-Clause Clashes</span>
            <span className="text-base">🔗</span>
          </div>
          <div className="my-2 flex items-baseline gap-2">
            <span className={`text-3xl font-extrabold ${(crossClause.total_inconsistencies || 0) > 0 ? "text-amber-400" : "text-slate-200"}`}>
              {crossClause.total_inconsistencies || 0}
            </span>
            <span className="text-xs text-slate-400">structural issues</span>
          </div>
          <div className="text-[11px] text-slate-400 space-y-0.5">
            <div>⚡ Conflicts: <strong className="text-slate-200">{crossClause.conflicting_provisions?.length || 0}</strong></div>
            <div>🏷️ Undefined Terms: <strong className="text-slate-200">{crossClause.undefined_terms?.length || 0}</strong></div>
          </div>
          <span className="text-[11px] text-slate-500 mt-2">Deadlines & unassigned responsibilities</span>
        </div>
      </div>

      {/* 9-Taxonomy Categories Grid */}
      <div className="bg-slate-800/60 border border-slate-700/70 rounded-xl p-5 shadow">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-3 border-b border-slate-700/60 gap-2">
          <div>
            <h4 className="font-semibold text-slate-100 flex items-center gap-2">
              <span>📚</span> Ambiguity Breakdown by Category (9 Dimensions)
            </h4>
            <p className="text-xs text-slate-400">
              Click any category to filter and inspect underlying ambiguous clauses and multiple interpretations.
            </p>
          </div>
          <button
            type="button"
            className="text-xs text-indigo-400 hover:text-indigo-300 font-medium flex items-center gap-1 transition"
            onClick={() => onNavigateToTab && onNavigateToTab("inspector")}
          >
            Open Ambiguity Inspector →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 mt-4">
          {Object.entries(taxonomy).map(([catId, meta]) => {
            const count = categoryCounts[catId] || ambiguities.filter((a) => a.type === catId).length;
            return (
              <div
                key={catId}
                onClick={() => {
                  if (onSelectCategory) onSelectCategory(catId);
                  if (onNavigateToTab) onNavigateToTab("inspector");
                }}
                className={`p-3.5 rounded-lg border transition-all cursor-pointer flex flex-col justify-between ${
                  count > 0
                    ? "bg-slate-900/60 border-slate-700 hover:border-indigo-500/60 hover:bg-slate-900/90 shadow-sm"
                    : "bg-slate-900/30 border-slate-800/80 opacity-70 hover:opacity-100"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-sm font-semibold text-slate-200 flex items-center gap-1.5">
                      <span>{meta.icon || "📄"}</span> {meta.name}
                    </span>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-mono font-bold ${
                        count > 0
                          ? "bg-indigo-600/30 text-indigo-300 border border-indigo-500/40"
                          : "bg-slate-800 text-slate-500"
                      }`}
                    >
                      {count}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                    {meta.description}
                  </p>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500">
                  <span>{count > 0 ? "Inspect clauses" : "No clauses flagged"}</span>
                  <span className="text-indigo-400 group-hover:translate-x-0.5 transition">→</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Cross-Clause Analysis Section */}
      {crossClause.total_inconsistencies > 0 && (
        <div className="bg-slate-800/60 border border-slate-700/70 rounded-xl p-5 shadow">
          <div className="flex items-center justify-between pb-3 border-b border-slate-700/60">
            <h4 className="font-semibold text-slate-100 flex items-center gap-2">
              <span>⚡</span> Cross-Clause Inconsistencies & Structural Clashes
            </h4>
            <span className="text-xs px-2.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono">
              {crossClause.total_inconsistencies} issues detected
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            {/* Conflicting provisions */}
            {crossClause.conflicting_provisions?.length > 0 && (
              <div className="space-y-2">
                <h5 className="text-xs font-semibold text-rose-300 uppercase tracking-wider flex items-center gap-1.5">
                  <span>⚔️</span> Direct Clause Contradictions
                </h5>
                {crossClause.conflicting_provisions.map((conf, idx) => (
                  <div key={idx} className="bg-slate-900/70 border border-rose-500/30 rounded-lg p-3 text-xs space-y-1.5">
                    <div className="font-semibold text-rose-200">{conf.conflict_type}</div>
                    <p className="text-slate-300">{conf.explanation}</p>
                    <div className="text-[11px] text-slate-400 font-mono space-y-0.5 bg-slate-950/50 p-2 rounded">
                      <div>Clause A: {conf.evidence_a}</div>
                      <div>Clause B: {conf.evidence_b}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Inconsistent Deadlines */}
            {crossClause.inconsistent_deadlines?.length > 0 && (
              <div className="space-y-2">
                <h5 className="text-xs font-semibold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                  <span>⏱️</span> Inconsistent Deadlines
                </h5>
                {crossClause.inconsistent_deadlines.map((dl, idx) => (
                  <div key={idx} className="bg-slate-900/70 border border-amber-500/30 rounded-lg p-3 text-xs space-y-1.5">
                    <div className="font-semibold text-amber-200">{dl.deadline_category}</div>
                    <p className="text-slate-300">{dl.explanation}</p>
                    <div className="text-[11px] text-slate-400 font-mono space-y-0.5 bg-slate-950/50 p-2 rounded">
                      <div>Clause #{dl.clause_a}: {dl.days_a} days</div>
                      <div>Clause #{dl.clause_b}: {dl.days_b} days</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Undefined Terms */}
            {crossClause.undefined_terms?.length > 0 && (
              <div className="space-y-2">
                <h5 className="text-xs font-semibold text-indigo-300 uppercase tracking-wider flex items-center gap-1.5">
                  <span>🏷️</span> Undefined Defined Terms
                </h5>
                <div className="bg-slate-900/70 border border-slate-700 rounded-lg p-3 text-xs space-y-2">
                  <p className="text-slate-300">
                    The following terms appear in Title Case as formal defined terms but lack explicit definitions:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {crossClause.undefined_terms.map((ut, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded bg-indigo-950/70 text-indigo-300 border border-indigo-500/30 font-mono text-[11px]"
                        title={`First seen in Clause #${ut.first_clause_index} (Page ${ut.page})`}
                      >
                        "{ut.term}" (Clause #{ut.first_clause_index})
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Unclear Responsibilities */}
            {crossClause.unclear_responsibilities?.length > 0 && (
              <div className="space-y-2">
                <h5 className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  <span>👥</span> Unclear Responsibilities (Passive Voice)
                </h5>
                <div className="bg-slate-900/70 border border-slate-700 rounded-lg p-3 text-xs space-y-1.5">
                  {crossClause.unclear_responsibilities.slice(0, 3).map((ur, idx) => (
                    <div key={idx} className="pb-1.5 border-b border-slate-800 last:border-0 last:pb-0">
                      <div className="font-mono text-amber-300 text-[11px]">Clause #{ur.clause_index}: "{ur.passive_span}"</div>
                      <p className="text-slate-400 text-[11px] mt-0.5">{ur.explanation}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Quick Navigation to Interactive Tools */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          onClick={() => onNavigateToTab && onNavigateToTab("inspector")}
          className="bg-gradient-to-br from-indigo-950/40 to-slate-900 border border-indigo-500/30 hover:border-indigo-400/60 rounded-xl p-4 cursor-pointer transition shadow hover:shadow-indigo-500/10 group"
        >
          <div className="text-2xl mb-2">🔎</div>
          <h4 className="font-semibold text-slate-100 group-hover:text-indigo-300 transition">Ambiguity Inspector</h4>
          <p className="text-xs text-slate-400 mt-1">
            Deep-dive into every clause, inspect side-by-side interpretations A & B, and assess litigation consequences.
          </p>
          <div className="mt-3 text-xs text-indigo-400 font-medium flex items-center gap-1">
            Inspect all clauses →
          </div>
        </div>

        <div
          onClick={() => onNavigateToTab && onNavigateToTab("resolver")}
          className="bg-gradient-to-br from-purple-950/40 to-slate-900 border border-purple-500/30 hover:border-purple-400/60 rounded-xl p-4 cursor-pointer transition shadow hover:shadow-purple-500/10 group"
        >
          <div className="text-2xl mb-2">💬</div>
          <h4 className="font-semibold text-slate-100 group-hover:text-purple-300 transition">Resolution Workspace</h4>
          <p className="text-xs text-slate-400 mt-1">
            Answer targeted clarification prompts to eliminate uncertainty and dynamically re-align clause interpretations.
          </p>
          <div className="mt-3 text-xs text-purple-400 font-medium flex items-center gap-1">
            Start clarifying →
          </div>
        </div>

        <div
          onClick={() => onNavigateToTab && onNavigateToTab("rewrite")}
          className="bg-gradient-to-br from-emerald-950/40 to-slate-900 border border-emerald-500/30 hover:border-emerald-400/60 rounded-xl p-4 cursor-pointer transition shadow hover:shadow-emerald-500/10 group"
        >
          <div className="text-2xl mb-2">✏️</div>
          <h4 className="font-semibold text-slate-100 group-hover:text-emerald-300 transition">Clause Rewrite Studio</h4>
          <p className="text-xs text-slate-400 mt-1">
            Review original vs revised redline diffs, evaluate clarity enhancements, and provide explicit user approval.
          </p>
          <div className="mt-3 text-xs text-emerald-400 font-medium flex items-center gap-1">
            Open Rewrite Studio →
          </div>
        </div>
      </div>
    </div>
  );
}
