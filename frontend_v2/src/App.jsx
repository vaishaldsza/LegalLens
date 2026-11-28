import React, { useState, useEffect, useRef } from "react";
import { fetchHealth, fetchRisks, fetchMap, fetchSearch, fetchUploadedContractInfo } from "./api";
import Banner from "./components/Banner";
import SteerPanel from "./components/SteerPanel";
import SemanticMap from "./components/SemanticMap";
import ResultList from "./components/ResultList";
import EvalTab from "./components/EvalTab";
import HowItWorksTab from "./components/HowItWorksTab";
import HomePage from "./components/HomePage";
import SignInPage from "./components/SignInPage";
import SignUpPage from "./components/SignUpPage";
import DashboardPage from "./components/DashboardPage";
import VaultPage from "./components/VaultPage";
import LegalAIPage from "./components/LegalAIPage";
import GlossaryPage from "./components/GlossaryPage";
import CommunityPage from "./components/CommunityPage";
import LanguageSelector from "./components/LanguageSelector";
import { useLanguage } from "./LanguageContext";

const DEMO_PROFILES = [
  { id: "lead_analyst", name: "Lead Risk Analyst", role: "Contract Risk Assessment", email: "analyst@legallense.ai" },
  { id: "counsel", name: "Commercial Counsel", role: "Enterprise Risk Assessment", email: "counsel@enterprise.law" },
  { id: "procurement", name: "Procurement Lead", role: "Vendor Contract Review", email: "procurement@globalcorp.io" },
  { id: "researcher", name: "NLP Researcher", role: "Activation Steering Analysis", email: "researcher@nlp-lab.org" },
];

// Navigation menu options (Home removed as requested)
// ── Workspace 1: Contract Understanding Navigation ──
const UNDERSTANDING_NAV_ITEMS = [
  {
    id: "dashboard",
    label: "Dashboard",
    icon: (
      <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
      </svg>
    ),
  },
  {
    id: "explore",
    label: "Risk Explorer",
    icon: (
      <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 2a10 10 0 100 20 10 10 0 000-20zm0 18a8 8 0 110-16 8 8 0 010 16zm-1-13l4 4-7 3 3-7z" />
      </svg>
    ),
  },
  {
    id: "vault",
    label: "Vault",
    icon: (
      <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
      </svg>
    ),
  },
  {
    id: "legal_ai",
    label: "Legal AI",
    icon: (
      <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
      </svg>
    ),
  },
  {
    id: "glossary",
    label: "Glossary",
    icon: (
      <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
      </svg>
    ),
  },
  {
    id: "community",
    label: "Community",
    icon: (
      <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
      </svg>
    ),
  },
  {
    id: "eval",
    label: "Evaluations",
    icon: (
      <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
  },
  {
    id: "how_it_works",
    label: "How it works",
    icon: (
      <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
];

// ── Workspace 2: Ambiguity Studio Navigation ──
const AMBIGUITY_NAV_ITEMS = [
  {
    id: "ambiguity_dashboard",
    label: "Ambiguity Dashboard",
    isShared: false,
    icon: (
      <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
  },
  {
    id: "ambiguity_inspector",
    label: "Ambiguity Inspector",
    isShared: false,
    icon: (
      <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <circle cx="11" cy="11" r="8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-4.35-4.35" />
      </svg>
    ),
  },
  {
    id: "ambiguity_resolver",
    label: "Resolution Workspace",
    isShared: false,
    icon: (
      <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
  {
    id: "ambiguity_rewrite",
    label: "Clause Rewrite Studio",
    isShared: false,
    icon: (
      <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
      </svg>
    ),
  },
  {
    id: "ambiguity_eval",
    label: "Ambiguity Benchmark",
    isShared: false,
    icon: (
      <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
      </svg>
    ),
  },
  // Shared Navigation Accessible from Ambiguity Studio
  {
    id: "vault",
    label: "Vault",
    isShared: true,
    icon: (
      <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
      </svg>
    ),
  },
  {
    id: "explore",
    label: "Risk Explorer",
    isShared: true,
    icon: (
      <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 2a10 10 0 100 20 10 10 0 000-20zm0 18a8 8 0 110-16 8 8 0 010 16zm-1-13l4 4-7 3 3-7z" />
      </svg>
    ),
  },
  {
    id: "legal_ai",
    label: "Legal AI",
    isShared: true,
    icon: (
      <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
      </svg>
    ),
  },
  {
    id: "glossary",
    label: "Glossary",
    isShared: true,
    icon: (
      <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
      </svg>
    ),
  },
  {
    id: "community",
    label: "Community",
    isShared: true,
    icon: (
      <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
      </svg>
    ),
  },
  {
    id: "how_it_works",
    label: "How it works",
    isShared: true,
    icon: (
      <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
];

export default function App() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState("home");
  const [health, setHealth] = useState(null);
  const [apiError, setApiError] = useState(false);
  const [risks, setRisks] = useState([]);

  const [query, setQuery] = useState("");
  const [steer, setSteer] = useState({});
  const [method, setMethod] = useState("umap");
  const [activeSet, setActiveSet] = useState("after");
  const [corpusSource, setCorpusSource] = useState("dataset"); // "dataset" | "uploaded"
  const [uploadedInfo, setUploadedInfo] = useState(null);

  // Active Workspace: "understanding" | "ambiguity" (persisted across reloads)
  const [activeWorkspace, setActiveWorkspace] = useState(() => {
    try {
      return localStorage.getItem("legallens_active_workspace") || "understanding";
    } catch {
      return "understanding";
    }
  });

  // Global analysis result (shared across workspaces and preserved across refreshes)
  const [analysisResult, setAnalysisResult] = useState(() => {
    try {
      const cached = localStorage.getItem("legallens_current_analysis");
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });

  const [mapData, setMapData] = useState(null);
  const [searchData, setSearchData] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const debounceTimer = useRef(null);

  // Demo Login State
  const [demoUser, setDemoUser] = useState(() => {
    try {
      return (
        JSON.parse(localStorage.getItem("userInfo")) ||
        JSON.parse(localStorage.getItem("legallens_demo_user"))
      );
    } catch {
      return null;
    }
  });
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState(DEMO_PROFILES[0]);

  const checkUploadedContract = () => {
    fetchUploadedContractInfo()
      .then((info) => {
        if (info && info.loaded) {
          setUploadedInfo(info);
        } else {
          setUploadedInfo(null);
        }
      })
      .catch(() => setUploadedInfo(null));
  };

  const handleContractUploaded = (data) => {
    setAnalysisResult(data);
    try {
      if (data) {
        localStorage.setItem("legallens_current_analysis", JSON.stringify(data));
      } else {
        localStorage.removeItem("legallens_current_analysis");
      }
    } catch {}
    const info = {
      loaded: true,
      filename: data?.document_name || "Uploaded Contract",
      clauses_count: data?.overall_summary?.total_clauses || data?.clauses?.length || 0,
    };
    setUploadedInfo(info);
    setCorpusSource("uploaded");
    setSearchData(null);
  };

  const handleWorkspaceChange = (newWs) => {
    setActiveWorkspace(newWs);
    try {
      localStorage.setItem("legallens_active_workspace", newWs);
    } catch {}

    if (newWs === "understanding") {
      if (["ambiguity_dashboard", "ambiguity_inspector", "ambiguity_resolver", "ambiguity_rewrite", "ambiguity_eval"].includes(activeTab)) {
        setActiveTab("dashboard");
      }
    } else if (newWs === "ambiguity") {
      if (activeTab === "dashboard" || activeTab === "eval") {
        setActiveTab("ambiguity_dashboard");
      }
    }
  };

  useEffect(() => {
    if (analysisResult && !uploadedInfo) {
      setUploadedInfo({
        loaded: true,
        filename: analysisResult.document_name || "Uploaded Contract",
        clauses_count: analysisResult.overall_summary?.total_clauses || analysisResult.clauses?.length || 0,
      });
    }
  }, [analysisResult]);

  useEffect(() => {
    fetchHealth()
      .then((h) => {
        setHealth(h);
        setApiError(false);
      })
      .catch(() => setApiError(true));
    fetchRisks()
      .then((r) => setRisks(r.risks || []))
      .catch(() => {});
    checkUploadedContract();
  }, []);

  useEffect(() => {
    if (activeTab === "explore") {
      checkUploadedContract();
    }
  }, [activeTab]);

  useEffect(() => {
    fetchMap(method, corpusSource)
      .then((data) => {
        setMapData(data);
        if (data?.method_used && data.method_used !== method) {
          setMethod(data.method_used);
        }
      })
      .catch(() => {});
  }, [method, corpusSource]);

  const executeSearch = (customSteer = steer, customMethod = method, customSource = corpusSource) => {
    if (!query.trim()) return;
    setSearchLoading(true);
    fetchSearch({ query, steer: customSteer, k: 10, method: customMethod, source: customSource })
      .then(setSearchData)
      .catch((err) => console.error("Search failed:", err))
      .finally(() => setSearchLoading(false));
  };

  const handleCorpusSourceChange = (newSource) => {
    setCorpusSource(newSource);
    setSearchData(null);
    if (query.trim()) {
      executeSearch(steer, method, newSource);
    }
  };

  const handleSteerChange = (riskId, val) => {
    const nextSteer = { ...steer, [riskId]: val };
    setSteer(nextSteer);
    if (query.trim()) {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      debounceTimer.current = setTimeout(() => executeSearch(nextSteer, method, corpusSource), 300);
    }
  };

  const handleReset = () => {
    const emptySteer = {};
    risks.forEach((r) => {
      emptySteer[r.id] = 0;
    });
    setSteer(emptySteer);
    if (query.trim()) executeSearch(emptySteer, method, corpusSource);
  };

  const handleMethodChange = (m) => {
    setMethod(m);
    if (query.trim() && searchData) executeSearch(steer, m, corpusSource);
  };

  const handleLoginConfirm = () => {
    setDemoUser(selectedProfile);
    try {
      localStorage.setItem("legallens_demo_user", JSON.stringify(selectedProfile));
      localStorage.setItem("userInfo", JSON.stringify(selectedProfile));
    } catch {}
    setShowLoginModal(false);
    setActiveTab("dashboard");
  };

  const handleDirectDemo = (prof = DEMO_PROFILES[0]) => {
    setDemoUser(prof);
    try {
      localStorage.setItem("legallens_demo_user", JSON.stringify(prof));
      localStorage.setItem("userInfo", JSON.stringify(prof));
    } catch {}
    setActiveTab("dashboard");
  };

  const handleLogout = () => {
    setDemoUser(null);
    try {
      localStorage.removeItem("legallens_demo_user");
      localStorage.removeItem("userInfo");
    } catch {}
    setActiveTab("home");
  };

  // Sidebar is only visible after login and when inside the app (not on home, signin, or register)
  const showSidebar = Boolean(demoUser) && activeTab !== "home" && activeTab !== "signin" && activeTab !== "register";

  return (
    <div className="app-container" style={{ flexDirection: showSidebar ? "row" : "column" }}>
      {/* ── Left Side Vertical Navigation Menu (Visible only when logged in) ── */}
      {showSidebar && (
        <aside className="app-sidebar">
          <div>
            {/* Clicking Legal Lense AI redirects to Home page */}
            <div className="sidebar-header">
              <div
                className="sidebar-brand"
                onClick={() => setActiveTab("home")}
                title="Go to Home Page"
                style={{ cursor: "pointer" }}
              >
                <h1 className="logo">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l7.88-7.88" />
                  </svg>
                  Legal <span className="logo-accent">Lense</span> AI
                </h1>
              </div>
              <span className="sidebar-tagline">Semantic Risk Intelligence</span>

              {/* ── Workspace Selector (Contract Understanding vs Ambiguity Studio) ── */}
              <div className="sidebar-workspace-wrap">
                <div className="workspace-selector-label">Workspace</div>
                <div className="workspace-segmented-control">
                  <button
                    type="button"
                    className={`workspace-segmented-btn ${activeWorkspace === "understanding" ? "active understanding" : ""}`}
                    onClick={() => handleWorkspaceChange("understanding")}
                    title="Switch to Contract Understanding workspace"
                  >
                    <span className="ws-btn-dot"></span>
                    <span className="ws-btn-label">Contract Understanding</span>
                  </button>
                  <button
                    type="button"
                    className={`workspace-segmented-btn ${activeWorkspace === "ambiguity" ? "active ambiguity" : ""}`}
                    onClick={() => handleWorkspaceChange("ambiguity")}
                    title="Switch to Ambiguity Studio workspace"
                  >
                    <span className="ws-btn-dot"></span>
                    <span className="ws-btn-label">Ambiguity Studio</span>
                  </button>
                </div>
              </div>

              <div style={{ marginTop: "12px", display: "flex", justifyContent: "flex-start" }}>
                <LanguageSelector />
              </div>
            </div>

            <div className="sidebar-section-label">
              {activeWorkspace === "understanding" ? "Contract Understanding" : "Ambiguity Studio"}
            </div>

            {/* Vertical Menu Items dynamically organized by active workspace */}
            <nav className="sidebar-nav">
              {(activeWorkspace === "understanding" ? UNDERSTANDING_NAV_ITEMS : AMBIGUITY_NAV_ITEMS).map((item, idx) => {
                const isActive = activeTab === item.id;
                const isAmbiguityActive = activeWorkspace === "ambiguity" && isActive && !item.isShared;
                return (
                  <React.Fragment key={item.id}>
                    {activeWorkspace === "ambiguity" && item.isShared && idx === 5 && (
                      <div className="sidebar-section-label" style={{ marginTop: 14, paddingTop: 10, borderTop: "1px solid #f1f5f9" }}>
                        Shared Navigation
                      </div>
                    )}
                    <button
                      onClick={() => setActiveTab(item.id)}
                      className={`sidebar-nav-btn ${isActive ? "active" : ""} ${isAmbiguityActive ? "ambiguity-nav-active" : ""}`}
                    >
                      <span className="nav-icon">{item.icon}</span>
                      <span className="nav-label-text">{t("nav_" + item.id, item.label)}</span>
                    </button>
                  </React.Fragment>
                );
              })}
            </nav>
          </div>

          {/* Sidebar Footer with User Controls */}
          <div className="sidebar-footer">
            <div className="sidebar-user-card">
              <div className="sidebar-user-info">
                <div className="sidebar-user-avatar">
                  {demoUser?.name ? demoUser.name.charAt(0) : "U"}
                </div>
                <div className="sidebar-user-text">
                  <span className="sidebar-user-name">{demoUser?.name || t("nav_active_reviewer", "Active Reviewer")}</span>
                  <span className="sidebar-user-role">{demoUser?.role || "Contract Reviewer"}</span>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="sign-out-btn"
                title="Sign out to home"
              >
                {t("nav_signout", "Sign out")}
              </button>
            </div>

            <div className="sidebar-status-tag">
              <span className="status-dot-pulse"></span>
              <span>{t("nav_vector_active", "Vector Engine: Active")}</span>
            </div>
          </div>
        </aside>
      )}

      {/* ── Main Area (View on Right when sidebar is active, or Full-Page on Home/SignIn/Register) ── */}
      <div className="app-main-area" style={{ width: showSidebar ? "calc(100% - 270px)" : "100%" }}>
        <main
          className="main-content"
          style={{
            padding: activeTab === "home" || activeTab === "signin" || activeTab === "register" ? 0 : "24px 32px",
            width: "100%",
          }}
        >
          {activeTab === "home" && (
            <HomePage
              onNavigate={(tab) => setActiveTab(tab)}
              onDemoLogin={() => handleDirectDemo()}
              onLogout={handleLogout}
              user={demoUser}
            />
          )}

          {activeTab === "signin" && (
            <SignInPage
              onNavigate={(tab) => setActiveTab(tab)}
              onLoginSuccess={(user) => {
                setDemoUser(user);
                setActiveTab("dashboard");
              }}
            />
          )}

          {activeTab === "register" && (
            <SignUpPage
              onNavigate={(tab) => setActiveTab(tab)}
              onLoginSuccess={(user) => {
                setDemoUser(user);
                setActiveTab("dashboard");
              }}
            />
          )}

          {["dashboard", "ambiguity_dashboard", "ambiguity_inspector", "ambiguity_resolver", "ambiguity_rewrite", "ambiguity_eval"].includes(activeTab) && (
            <DashboardPage
              onNavigate={(tab) => setActiveTab(tab)}
              onContractUploaded={handleContractUploaded}
              onExploreContract={() => {
                setCorpusSource("uploaded");
                setActiveTab("explore");
              }}
              activeWorkspace={activeWorkspace}
              onWorkspaceChange={handleWorkspaceChange}
              activeTab={activeTab}
              onSelectTab={setActiveTab}
              analysisResult={analysisResult}
              setAnalysisResult={handleContractUploaded}
            />
          )}

          {activeTab === "explore" && (
            <>
              <Banner health={health} error={apiError} />
              <div className="explore-grid">
                <SteerPanel
                  query={query}
                  setQuery={setQuery}
                  risks={risks}
                  steer={steer}
                  onSteerChange={handleSteerChange}
                  onSearch={() => executeSearch(steer, method, corpusSource)}
                  onReset={handleReset}
                  warning={searchData?.warning}
                  loading={searchLoading}
                  corpusSource={corpusSource}
                  onCorpusSourceChange={handleCorpusSourceChange}
                  uploadedInfo={uploadedInfo}
                  onNavigate={setActiveTab}
                />
                <SemanticMap
                  mapData={mapData}
                  searchData={searchData}
                  method={method}
                  onMethodChange={handleMethodChange}
                  risks={risks}
                  activeSet={activeSet}
                  setActiveSet={setActiveSet}
                  corpusSource={corpusSource}
                  onCorpusSourceChange={handleCorpusSourceChange}
                  uploadedInfo={uploadedInfo}
                />
                <ResultList
                  searchData={searchData}
                  risks={risks}
                  activeSet={activeSet}
                  setActiveSet={setActiveSet}
                />
              </div>
            </>
          )}

          {activeTab === "vault" && (
            <VaultPage onNavigate={(tab) => setActiveTab(tab)} />
          )}

          {activeTab === "legal_ai" && <LegalAIPage />}

          {activeTab === "glossary" && <GlossaryPage />}

          {activeTab === "community" && (
            <CommunityPage onNavigate={(tab) => setActiveTab(tab)} />
          )}

          {activeTab === "eval" && (
            <div style={{ padding: "0 12px" }}>
              <EvalTab risks={risks} />
            </div>
          )}

          {activeTab === "how_it_works" && (
            <div style={{ padding: "0 12px" }}>
              <HowItWorksTab />
            </div>
          )}
        </main>

        {/* ── Fixed Footer on App Explorer views ── */}
        {activeTab !== "home" && activeTab !== "signin" && (
          <footer
            className="fixed-footer"
            style={{
              left: showSidebar ? "270px" : "0px",
              width: showSidebar ? "calc(100% - 270px)" : "100%",
            }}
          >
            Legal Lense AI · Enterprise Contract Understanding & Risk Exploration Platform. Document understanding only, not legal advice. Searches a held-out test corpus of CUAD commercial contracts.
          </footer>
        )}
      </div>

      {/* ── Modal for Profile Selection ── */}
      {showLoginModal && (
        <div className="modal-overlay" onClick={() => setShowLoginModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Demo Session Access</h3>
              <button onClick={() => setShowLoginModal(false)} className="modal-close-btn" aria-label="Close">
                ✕
              </button>
            </div>
            <p className="modal-desc">
              Select a reviewer role to customize your demo session. All search, latent steering, and evaluation functions are fully functional locally without requiring server-side authentication.
            </p>
            <div className="demo-roles-list">
              {DEMO_PROFILES.map((prof) => (
                <button
                  key={prof.id}
                  type="button"
                  onClick={() => setSelectedProfile(prof)}
                  className={`role-option-btn ${selectedProfile.id === prof.id ? "selected" : ""}`}
                >
                  <span className="role-name">{prof.name}</span>
                  <span className="role-desc">{prof.role}</span>
                </button>
              ))}
            </div>
            <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end", marginTop: 16 }}>
              <button
                type="button"
                onClick={() => setShowLoginModal(false)}
                className="btn secondary-btn"
              >
                Continue as Guest
              </button>
              <button
                type="button"
                onClick={handleLoginConfirm}
                className="btn primary-btn"
              >
                Sign In as {selectedProfile.name}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
