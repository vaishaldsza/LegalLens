/**
 * AmbiguityStudio — Shared page shell for all 5 Ambiguity Studio views.
 *
 * Loads ambiguity analysis from localStorage (key: "legallens_ambiguity_data"),
 * which is populated when a contract is uploaded via UploadContract.
 *
 * URL param `?tab=dashboard|inspector|resolver|rewrite|benchmark` selects the active view.
 * Defaults to "dashboard".
 */
import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";

import AmbiguityDashboard from "../components/AmbiguityDashboard";
import AmbiguityInspector from "../components/AmbiguityInspector";
import ResolutionWorkspace from "../components/ResolutionWorkspace";
import ClauseRewriteStudio from "../components/ClauseRewriteStudio";
import AmbiguityEvalTab from "../components/AmbiguityEvalTab";

const TABS = [
  { id: "dashboard", label: "Ambiguity Dashboard", icon: "🔍" },
  { id: "inspector", label: "Ambiguity Inspector", icon: "🔎" },
  { id: "resolver", label: "Resolution Workspace", icon: "💬" },
  { id: "rewrite", label: "Clause Rewrite Studio", icon: "✏️" },
  { id: "benchmark", label: "Ambiguity Benchmark", icon: "⚖️" },
];

const DEFAULT_SAMPLE_AMBIGUITY_DATA = {
  document_name: "Standard Commercial Lease Agreement.pdf",
  summary: {
    total_ambiguities: 0,
    high_severity: 0,
    medium_severity: 0,
    low_severity: 0,
    ambiguity_index: 0,
    clarity_score: 100,
    approved_count: 0,
    clarified_count: 0,
    unresolved_count: 0,
    resolution_progress_pct: 0,
    category_counts: {
      lexical: 0,
      syntactic: 0,
      referential: 0,
      temporal: 0,
      quantitative: 0,
      obligation: 0,
      conditional: 0,
      scope: 0,
      cross_clause: 0,
    },
  },
  cross_clause_analysis: {
    total_inconsistencies: 2,
    conflicting_provisions: [],
    undefined_terms: [
      { term: "The Landlord", first_clause_index: 2, page: 1 },
      { term: "The Tenant", first_clause_index: 3, page: 1 },
    ],
  },
  ambiguities: [],
};

function loadAmbiguityData() {
  try {
    const raw = localStorage.getItem("legallens_ambiguity_data");
    return raw ? JSON.parse(raw) : DEFAULT_SAMPLE_AMBIGUITY_DATA;
  } catch {
    return DEFAULT_SAMPLE_AMBIGUITY_DATA;
  }
}

function saveAmbiguityData(data) {
  try {
    if (data) localStorage.setItem("legallens_ambiguity_data", JSON.stringify(data));
  } catch {}
}

export default function AmbiguityStudio() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const rawTab = searchParams.get("tab") || "dashboard";
  const activeTab = TABS.find((t) => t.id === rawTab) ? rawTab : "dashboard";

  const [ambiguityData, setAmbiguityData] = useState(() => loadAmbiguityData());
  const [focusedAmbiguity, setFocusedAmbiguity] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState("all");

  useEffect(() => {
    const freshData = loadAmbiguityData();
    if (freshData) setAmbiguityData(freshData);
  }, [activeTab]);

  const setTab = useCallback(
    (tab) => {
      setSearchParams({ tab }, { replace: false });
    },
    [setSearchParams]
  );

  const handleUpdateFinding = useCallback(
    (updatedFinding) => {
      setAmbiguityData((prev) => {
        if (!prev?.ambiguities) return prev;
        const nextAmbs = prev.ambiguities.map((a) =>
          a.id === updatedFinding.id ? updatedFinding : a
        );
        const approved = nextAmbs.filter((a) => a.status === "approved").length;
        const clarified = nextAmbs.filter((a) => a.status === "clarified").length;
        const total = nextAmbs.length;
        const next = {
          ...prev,
          ambiguities: nextAmbs,
          summary: {
            ...prev.summary,
            approved_count: approved,
            clarified_count: clarified,
            unresolved_count: total - approved - clarified,
            resolution_progress_pct:
              total > 0
                ? Math.round(((approved + clarified * 0.5) / total) * 100)
                : 0,
          },
        };
        saveAmbiguityData(next);
        return next;
      });
      if (focusedAmbiguity?.id === updatedFinding.id) {
        setFocusedAmbiguity(updatedFinding);
      }
    },
    [focusedAmbiguity]
  );

  const handleOpenResolver = (item) => {
    setFocusedAmbiguity(item);
    setTab("resolver");
  };

  const handleOpenRewriteStudio = (item) => {
    setFocusedAmbiguity(item);
    setTab("rewrite");
  };

  const handleNavigateToTab = (tabKey) => {
    const map = {
      inspector: "inspector",
      resolver: "resolver",
      rewrite: "rewrite",
      benchmark: "benchmark",
    };
    setTab(map[tabKey] || tabKey);
  };

  const currentData = ambiguityData || DEFAULT_SAMPLE_AMBIGUITY_DATA;
  const ambiguities = currentData?.ambiguities || [];
  const crossClauseData = currentData?.cross_clause_analysis || {};

  return (
    <div
      className="min-h-screen ambiguity-studio-page"
      style={{ background: "#f8fafc", color: "#0f172a" }}
    >
      {/* Top bar */}
      <div style={{ background: "#ffffff", borderBottom: "1px solid #e2e8f0" }} className="sticky top-0 z-20 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/analysis"
              style={{ color: "#64748b" }}
              className="text-xs hover:text-slate-900 font-medium flex items-center gap-1 transition"
            >
              ← Back to Analysis
            </Link>
            <span style={{ color: "#cbd5e1" }}>|</span>
            <h1 style={{ color: "#0f172a", fontSize: "1.15rem", fontWeight: "800", letterSpacing: "-0.01em" }} className="flex items-center gap-2">
              <span className="text-xl">🔍</span>
              <span>Ambiguity Studio</span>
            </h1>
            {currentData?.document_name && (
              <span style={{ color: "#4338ca", background: "#e0e7ff", padding: "2px 8px", borderRadius: "6px" }} className="text-xs font-mono hidden sm:inline-block">
                {currentData.document_name}
              </span>
            )}
          </div>
          <Link
            to="/dashboard"
            style={{ color: "#4f46e5", fontWeight: "700" }}
            className="text-xs hover:text-indigo-800 transition px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100"
          >
            Dashboard
          </Link>
        </div>

        {/* Tab nav */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-1">
          <nav className="flex gap-2 overflow-x-auto pb-3">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTab(tab.id)}
                  style={{
                    color: isActive ? "#1d4ed8" : "#475569",
                    backgroundColor: isActive ? "#eff6ff" : "#ffffff",
                    border: isActive ? "1px solid #93c5fd" : "1px solid #cbd5e1",
                    boxShadow: isActive ? "0 2px 6px rgba(37, 99, 235, 0.15)" : "none",
                    fontWeight: isActive ? "800" : "600",
                    fontSize: "0.85rem",
                    borderRadius: "10px",
                    padding: "8px 16px",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    whiteSpace: "nowrap",
                    transition: "all 0.18s ease",
                  }}
                >
                  <span className="text-base">{tab.icon}</span>
                  <span>{tab.label}</span>
                  {tab.id === "inspector" && ambiguities.length > 0 && (
                    <span style={{ background: "#4f46e5", color: "#ffffff", padding: "1px 6px", borderRadius: "999px", fontSize: "11px", fontWeight: "700" }}>
                      {ambiguities.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Page body */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Ambiguity Dashboard */}
        {activeTab === "dashboard" && (
          <AmbiguityDashboard
            ambiguityData={currentData}
            crossClauseData={crossClauseData}
            onSelectCategory={(catId) => {
              setSelectedCategory(catId);
              setTab("inspector");
            }}
            onSelectAmbiguity={handleOpenResolver}
            onNavigateToTab={handleNavigateToTab}
          />
        )}

        {/* Ambiguity Inspector */}
        {activeTab === "inspector" && (
          <AmbiguityInspector
            ambiguities={ambiguities}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            onOpenResolver={handleOpenResolver}
            onOpenRewriteStudio={handleOpenRewriteStudio}
          />
        )}

        {/* Resolution Workspace */}
        {activeTab === "resolver" && (
          <ResolutionWorkspace
            ambiguities={ambiguities}
            focusedAmbiguity={focusedAmbiguity}
            onUpdateFinding={handleUpdateFinding}
            onProceedToRewrite={(amb) => handleOpenRewriteStudio(amb)}
          />
        )}

        {/* Clause Rewrite Studio */}
        {activeTab === "rewrite" && (
          <ClauseRewriteStudio
            ambiguities={ambiguities}
            focusedAmbiguity={focusedAmbiguity}
            onUpdateFinding={handleUpdateFinding}
          />
        )}

        {/* Benchmark Tab */}
        {activeTab === "benchmark" && <AmbiguityEvalTab />}
      </div>
    </div>
  );
}
