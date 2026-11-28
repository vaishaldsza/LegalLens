import React, { useState, useRef, useEffect } from "react";
import { useLanguage } from "../LanguageContext";
import { uploadContract } from "../api";
import ContractKnowledgeGraph from "./ContractKnowledgeGraph";
import ObligationExplorer from "./ObligationExplorer";
import GuidedExploration from "./GuidedExploration";
import ClauseRelationships from "./ClauseRelationships";
import GroundedAssistant from "./GroundedAssistant";
import KnowledgeCoverage from "./KnowledgeCoverage";
import InternalizationEval from "./InternalizationEval";
import AmbiguityDashboard from "./AmbiguityDashboard";
import AmbiguityInspector from "./AmbiguityInspector";
import ResolutionWorkspace from "./ResolutionWorkspace";
import ClauseRewriteStudio from "./ClauseRewriteStudio";
import AmbiguityEvalTab from "./AmbiguityEvalTab";

export default function DashboardPage({
  onNavigate,
  onExploreContract,
  onContractUploaded,
  activeWorkspace = "understanding",
  onWorkspaceChange,
  activeTab = "dashboard",
  onSelectTab,
  analysisResult: propAnalysisResult,
  setAnalysisResult: propSetAnalysisResult,
}) {
  const { t } = useLanguage();
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatusText, setUploadStatusText] = useState("");
  const [localAnalysisResult, setLocalAnalysisResult] = useState(null);
  const [uploadError, setUploadError] = useState(null);

  const analysisResult = propAnalysisResult !== undefined ? propAnalysisResult : localAnalysisResult;
  const setAnalysisResult = (res) => {
    setLocalAnalysisResult(res);
    if (propSetAnalysisResult) propSetAnalysisResult(res);
  };

  // Active view inside the workspace
  const [activeKnowledgeTab, setActiveKnowledgeTab] = useState(() => {
    if (activeTab && activeTab !== "dashboard") return activeTab;
    return activeWorkspace === "ambiguity" ? "ambiguity_dashboard" : "overview";
  });

  const [isNavDropdownOpen, setIsNavDropdownOpen] = useState(false);
  const navDropdownRef = useRef(null);
  const [cognitiveMode, setCognitiveMode] = useState("plain"); // "plain" vs "expert"
  const [highlightedClauseIndex, setHighlightedClauseIndex] = useState(null);

  // Sync activeKnowledgeTab when activeTab or activeWorkspace changes from parent/sidebar
  useEffect(() => {
    if (activeTab && activeTab !== "dashboard") {
      setActiveKnowledgeTab(activeTab);
    } else if (activeTab === "dashboard") {
      if (activeWorkspace === "understanding") {
        if (["ambiguity_dashboard", "ambiguity_inspector", "ambiguity_resolver", "ambiguity_rewrite", "ambiguity_eval"].includes(activeKnowledgeTab)) {
          setActiveKnowledgeTab("overview");
        }
      } else if (activeWorkspace === "ambiguity") {
        setActiveKnowledgeTab("ambiguity_dashboard");
      }
    }
  }, [activeTab, activeWorkspace]);

  // Ambiguity Identification & Resolution State
  const [focusedAmbiguity, setFocusedAmbiguity] = useState(null);
  const [selectedAmbiguityCategory, setSelectedAmbiguityCategory] = useState("all");

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (navDropdownRef.current && !navDropdownRef.current.contains(event.target)) {
        setIsNavDropdownOpen(false);
      }
    }
    if (isNavDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isNavDropdownOpen]);

  const handleUpdateAmbiguityFinding = (updatedFinding) => {
    if (!analysisResult?.ambiguity_analysis?.ambiguities) return;
    const currentAmbs = analysisResult.ambiguity_analysis.ambiguities;
    const nextAmbs = currentAmbs.map((a) => (a.id === updatedFinding.id ? updatedFinding : a));
    
    // Recompute summary counts
    const approved = nextAmbs.filter((a) => a.status === "approved").length;
    const clarified = nextAmbs.filter((a) => a.status === "clarified").length;
    const total = nextAmbs.length;

    setAnalysisResult({
      ...analysisResult,
      ambiguity_analysis: {
        ...analysisResult.ambiguity_analysis,
        ambiguities: nextAmbs,
        summary: {
          ...analysisResult.ambiguity_analysis.summary,
          approved_count: approved,
          clarified_count: clarified,
          unresolved_count: total - approved - clarified,
          resolution_progress_pct: total > 0 ? Math.round(((approved + clarified * 0.5) / total) * 100) : 0,
        },
      },
    });

    if (focusedAmbiguity?.id === updatedFinding.id) {
      setFocusedAmbiguity(updatedFinding);
    }
  };

  const handleOpenResolver = (ambiguityItem) => {
    setFocusedAmbiguity(ambiguityItem);
    setActiveKnowledgeTab("ambiguity_resolver");
    if (onSelectTab) onSelectTab("ambiguity_resolver");
  };

  const handleOpenRewriteStudio = (ambiguityItem) => {
    setFocusedAmbiguity(ambiguityItem);
    setActiveKnowledgeTab("ambiguity_rewrite");
    if (onSelectTab) onSelectTab("ambiguity_rewrite");
  };

  // Clause filtering state for results explorer
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState("all");
  const [selectedSeverityFilter, setSelectedSeverityFilter] = useState("all");

  const handleSelectClause = (clauseIndex) => {
    setActiveKnowledgeTab("overview");
    setHighlightedClauseIndex(clauseIndex);
    setTimeout(() => {
      const el = document.getElementById(`clause-card-${clauseIndex}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 120);
  };

  // Camera State
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  // Mobile Scan Modal & Toast
  const [showMobileModal, setShowMobileModal] = useState(false);
  const [driveSyncing, setDriveSyncing] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  // Recent Scans & Playbook states (loaded from localStorage)
  const [recentScans, setRecentScans] = useState(() => {
    try {
      const stored = localStorage.getItem("legallens_recent_scans");
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const [playbookItems, setPlaybookItems] = useState([
    {
      category: "Auto-Renewal",
      title: "Notice Requirement Redline",
      snippet: "Require written notice at least 30 days prior via email; convert to month-to-month if unrenewed.",
    },
    {
      category: "Liability",
      title: "Mutual Damages Cap",
      snippet: "Total aggregate liability of either party shall not exceed fees paid in prior 12 months.",
    },
  ]);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 4000);
  };

  const handleFile = (selected) => {
    if (!selected) return;

    // Validate extension
    const allowed = [".pdf", ".docx", ".doc", ".txt"];
    const nameLower = selected.name.toLowerCase();
    const isAllowed = allowed.some((ext) => nameLower.endsWith(ext));

    if (!isAllowed) {
      showToast("Unsupported format. Please select a PDF, DOCX, DOC, or TXT file.");
      return;
    }

    // Validate size (max 25 MB)
    if (selected.size > 25 * 1024 * 1024) {
      showToast("File exceeds 25 MB limit. Please select a smaller contract.");
      return;
    }

    setFile(selected);
    setAnalysisResult(null);
    setUploadError(null);
    showToast(`Loaded: ${selected.name} (${(selected.size / 1024).toFixed(1)} KB)`);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  // Camera Controls
  const openCamera = async () => {
    setCameraError(null);
    setIsCameraOpen(true);
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } else {
        setCameraError("Webcam not supported by browser environment.");
      }
    } catch (err) {
      setCameraError("Camera access denied or unavailable.");
    }
  };

  const closeCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsCameraOpen(false);
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement("canvas");
    canvas.width = videoRef.current.videoWidth || 640;
    canvas.height = videoRef.current.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (blob) {
        const capturedFile = new File([blob], `webcam_contract_${Date.now()}.png`, { type: "image/png" });
        handleFile(capturedFile);
        closeCamera();
      }
    }, "image/png", 0.95);
  };

  // Sample Contract Import
  const handleDriveImport = () => {
    setDriveSyncing(true);
    showToast("Importing sample commercial agreement...");
    setTimeout(() => {
      setDriveSyncing(false);
      const sampleText = `COMMERCIAL MASTER SERVICES AGREEMENT

This Agreement is entered into by and between Enterprise Cloud Corp ("Company") and Global Systems Vendor Ltd ("Service Provider").

1. TERM AND AUTOMATIC RENEWAL
This Agreement shall commence on the Effective Date and shall automatically renew for consecutive periods of twelve (12) months each, unless either party delivers written notice of non-renewal to the other party at least ninety (90) days prior to the expiration of the then-current term.

2. TERMINATION FOR CONVENIENCE
Company may terminate this Agreement without cause at any time upon thirty (30) days prior written notice. Service Provider may terminate only upon one hundred eighty (180) days advance notice.

3. STANDARD OF DILIGENCE AND PERFORMANCE
Service Provider shall use commercially reasonable efforts to deliver the platform deliverables in a timely manner and maintain prevailing standards of uptime.

4. MATERIAL BREACH AND CURE
Either party may terminate this Agreement if the other party commits a material breach and fails to cure such breach to the satisfaction of the non-breaching party.

5. THIRD-PARTY INDEMNIFICATION SCOPE
The indemnification obligations hereunder shall cover claims against contractors or agents that are registered in Delaware.

6. REFERENTIAL NOTICE DUTIES
When Customer delivers written notice to Service Provider, it shall take immediate corrective action to remediate any operational failure.

7. SOFTWARE MAINTENANCE TIMING
Service Provider shall provide updated system documentation and bug remediation as soon as practicable following each software deployment.

8. EXPENSE ALLOCATION AND FEES
Client shall be responsible for paying a substantial portion of all common platform infrastructure fees and customary charges.

9. DATA PRESERVATION OBLIGATIONS
The Service Provider is expected to maintain backup copies of all customer data on a weekly basis and should endeavour to minimize downtime.

10. DISCRETIONARY TERMINATION RIGHTS
Company may suspend or terminate this Agreement in its sole discretion upon written notice if it determines that continued performance is undesirable.

11. COVENANT SCOPE AND GEOGRAPHY
During the term and for twenty-four (24) months thereafter, Service Provider covenants not to engage in competing business throughout the territory.

12. CROSS-CLAUSE NOTICE INCONSISTENCY
Notwithstanding Clause 2, either party may terminate this Agreement immediately upon fifteen (15) days prior written notice for convenience.

13. UNDEFINED CAPITALIZED TERMS
Client shall remit payment of the Annual Maintenance Surcharge within thirty (30) days of receipt of invoice.

14. RESPONSIBILITY ASSIGNMENT
Data protection audits shall be performed every calendar quarter, and reports shall be provided without undue delay.`;

      const sampleFile = new File([sampleText], "Enterprise_SaaS_Master_Agreement.txt", { type: "text/plain" });
      handleFile(sampleFile);
      showToast("Loaded sample contract: Enterprise_SaaS_Master_Agreement.txt");
    }, 700);
  };

  // Real Contract Analysis Handler calling FastAPI backend
  const handleAnalyze = async () => {
    if (!file) {
      showToast("Please select or scan a contract first!");
      return;
    }

    setIsUploading(true);
    setUploadError(null);
    setUploadProgress(15);
    setUploadStatusText("Uploading contract to FastAPI ML engine...");

    const pTimer1 = setTimeout(() => {
      setUploadProgress(40);
      setUploadStatusText("Parsing document & extracting page references...");
    }, 300);

    const pTimer2 = setTimeout(() => {
      setUploadProgress(70);
      setUploadStatusText("Projecting into 384-dim semantic space & evaluating risk probes...");
    }, 600);

    try {
      const data = await uploadContract(file);
      clearTimeout(pTimer1);
      clearTimeout(pTimer2);
      setUploadProgress(100);
      setUploadStatusText("Analysis complete! Rendering legal intelligence...");

      setTimeout(() => {
        setIsUploading(false);
        setAnalysisResult(data);
        if (onContractUploaded) {
          onContractUploaded(data);
        }

        // Record in recent scans
        const newScan = {
          id: "scan_" + Date.now(),
          filename: data.document_name,
          createdAt: new Date().toISOString(),
          risk_label: data.overall_summary.risk_label,
          risksCount: data.overall_summary.high_risk_clauses,
          healthScore: data.overall_summary.health_score,
          dominant_risk: data.overall_summary.dominant_risk,
          total_clauses: data.overall_summary.total_clauses,
        };

        const updatedScans = [newScan, ...recentScans.slice(0, 9)];
        setRecentScans(updatedScans);
        try {
          localStorage.setItem("legallens_recent_scans", JSON.stringify(updatedScans));

          // Also sync to vault items so user can view it in Vault
          const existingVault = JSON.parse(localStorage.getItem("legalease_vault_items") || "[]");
          const vaultEntry = {
            id: newScan.id,
            filename: newScan.filename,
            score: newScan.healthScore,
            riskLabel: newScan.risk_label,
            highRisk: newScan.risksCount,
            warnings: data.overall_summary.moderate_risk_clauses,
            traps: data.overall_summary.high_risk_clauses > 0 ? 1 : 0,
            analyzedAt: newScan.createdAt,
            summary: data.overall_summary.executive_summary,
          };
          localStorage.setItem("legalease_vault_items", JSON.stringify([vaultEntry, ...existingVault]));
        } catch {}

        showToast(`Analysis complete: ${data.overall_summary.risk_label} (${data.overall_summary.high_risk_clauses} high risk clauses flagged)`);
      }, 400);
    } catch (err) {
      clearTimeout(pTimer1);
      clearTimeout(pTimer2);
      setIsUploading(false);
      setUploadProgress(0);
      setUploadStatusText("");

      if (err.isScannedNoOcr || err.message?.includes("SCANNED_PDF_NO_OCR")) {
        setUploadError({
          type: "scanned_pdf_no_ocr",
          title: "Scanned Document Detected – OCR Unavailable",
          message:
            "This document consists of scanned images without selectable text. Optical Character Recognition (OCR) is currently unavailable on this server host. Please upload a digitally created PDF or DOCX file with selectable text.",
        });
      } else {
        setUploadError({
          type: "general",
          title: "Analysis Failed",
          message: err.message || "Failed to analyze contract. Please verify backend service on port 8000.",
        });
      }
      showToast("Analysis error occurred.");
    }
  };

  // Filter clauses based on active filters
  const filteredClauses = (analysisResult?.clauses || []).filter((clause) => {
    if (selectedCategoryFilter !== "all") {
      const pScore = clause.probe_scores?.[selectedCategoryFilter] || 0;
      if (pScore < 0.28) return false;
    }
    if (selectedSeverityFilter !== "all") {
      if (selectedSeverityFilter === "high" && clause.severity !== "High Risk") return false;
      if (selectedSeverityFilter === "moderate" && clause.severity !== "Moderate") return false;
      if (selectedSeverityFilter === "low" && clause.severity !== "Low") return false;
    }
    return true;
  });

  return (
    <div className="dashboard-page-container">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="dash-floating-toast">
          <span>🔔 {toastMsg}</span>
        </div>
      )}

      {/* Top Welcome Header */}
      <div className="dashboard-welcome-banner glass">
        <div className="welcome-text">
          <div className="welcome-tag">
            <span>●</span> {t("dash_welcome_tag", "Legal Risk Intelligence Overview")}
          </div>
          <h2>{t("dash_welcome_title", "Contract Intelligence Dashboard")}</h2>
          <p>
            {t("dash_welcome_desc", "Analyze real contracts with independent risk probes, explore latent semantic projections, and detect predatory clauses.")}
          </p>
        </div>
        <div className="welcome-actions">
          <button
            type="button"
            onClick={() => onNavigate("explore")}
            className="btn-dash-primary"
          >
            <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            {t("dash_launch_explorer", "Launch Risk Explorer")}
          </button>
        </div>
      </div>

      {/* ── Main Two-Column Layout ── */}
      <div className="dashboard-main-grid">
        {/* Left Column: Upload & Contract Analysis Card + Results */}
        <div className="dashboard-primary-col">
          {/* Analyze New Contract Container */}
          <div className="contract-upload-card glass">
            <div className="upload-card-header">
              <div className="upload-card-titles">
                <h2 className="upload-main-title">{t("dash_analyze_new", "Analyze New Contract")}</h2>
                <p className="upload-subtitle">
                  Upload PDF or DOCX contracts to extract clauses and evaluate 5 independent risk dimensions.
                </p>
              </div>
              <div className="ai-badge-pill">
                <span>⚡ Real ML Engine</span>
              </div>
            </div>

            {/* Inner Contract Analysis Section */}
            <div className="contract-analysis-box">
              <div className="analysis-box-header">
                <h3 className="analysis-box-title">{t("dash_contract_analysis", "Contract Ingestion")}</h3>
                <p className="analysis-box-desc">Accepts PDF (.pdf), Word (.docx, .doc), or Text (.txt)</p>
              </div>

              {/* Camera view if open */}
              {isCameraOpen ? (
                <div className="webcam-scanner-box">
                  <div className="webcam-viewport">
                    <video ref={videoRef} autoPlay playsInline className="webcam-video" />
                    <div className="webcam-scan-overlay">
                      <div className="webcam-scan-line"></div>
                      <span className="webcam-guide-text">Align contract page inside frame</span>
                    </div>
                  </div>
                  {cameraError && <div className="camera-err-msg">{cameraError}</div>}
                  <div className="webcam-actions">
                    <button type="button" onClick={closeCamera} className="btn-cam-cancel">
                      Cancel
                    </button>
                    <button type="button" onClick={capturePhoto} className="btn-cam-capture">
                      📸 Capture Scan
                    </button>
                  </div>
                </div>
              ) : (
                /* Drag & Drop Zone */
                <div
                  className={`contract-dropzone ${isDragging ? "dropzone-dragging" : ""} ${file ? "dropzone-has-file" : ""}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.txt"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        handleFile(e.target.files[0]);
                      }
                    }}
                  />

                  {file ? (
                    <div className="selected-file-preview animate-scale-in">
                      <div className="file-icon-badge">📄</div>
                      <div className="file-details">
                        <strong className="file-name-text">{file.name}</strong>
                        <span className="file-size-text">
                          {(file.size / 1024).toFixed(1)} KB · Ready to analyze with real ML models
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFile(null);
                          setAnalysisResult(null);
                          setUploadError(null);
                        }}
                        className="btn-remove-file"
                      >
                        ✕ Remove
                      </button>
                    </div>
                  ) : (
                    <div className="dropzone-empty-state">
                      <div className="dropzone-icon-circle">
                        <svg width="36" height="36" fill="none" stroke="#2563eb" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                        </svg>
                      </div>
                      <h4 className="dropzone-prompt">{t("dash_drag_drop", "Drag & drop your contract")}</h4>
                      <div className="dropzone-actions-links">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            fileInputRef.current?.click();
                          }}
                          className="link-action-btn"
                        >
                          {t("dash_browse_files", "browse files")}
                        </button>
                        <span className="link-divider">|</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowMobileModal(true);
                          }}
                          className="link-action-btn"
                        >
                          {t("dash_scan_mobile", "scan from mobile")}
                        </button>
                        <span className="link-divider">|</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDriveImport();
                          }}
                          disabled={driveSyncing}
                          className="link-action-btn"
                        >
                          {driveSyncing ? "loading..." : "load sample contract"}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Upload / Analysis Progress Bar */}
                  {isUploading && (
                    <div className="analysis-progress-container animate-fade-in">
                      <div className="progress-bar-track">
                        <div
                          className="progress-bar-fill"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                      <div className="progress-status-row">
                        <span>{uploadStatusText}</span>
                        <span>{uploadProgress}%</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Direct Web-Cam Scan Button */}
              {!isCameraOpen && (
                <button
                  type="button"
                  onClick={openCamera}
                  className="btn-webcam-scan"
                >
                  <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  {t("dash_webcam_scan", "Direct Web-Cam Scan")}
                </button>
              )}

              {/* Error Notice Box (e.g. Scanned PDF with No OCR) */}
              {uploadError && (
                <div className="scanned-ocr-alert animate-fade-in">
                  <div className="scanned-ocr-alert-header">
                    <span>⚠️</span>
                    <span>{uploadError.title}</span>
                  </div>
                  <p>{uploadError.message}</p>
                </div>
              )}

              {/* Analyze Contract Button */}
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={!file || isUploading || isCameraOpen}
                className="btn-analyze-contract"
              >
                {isUploading ? (
                  <span>⏳ Processing Contract Vectors...</span>
                ) : (
                  <span>Run Real Risk Intelligence Analysis →</span>
                )}
              </button>
            </div>
          </div>

          {/* ── Real Analysis Structured Results Container ── */}
          {analysisResult && (
            <div className="analysis-results-container">
              {/* Knowledge Understanding Platform Ribbon with Navigation Menu Button */}
              {(() => {
                const allNavCategories = [
                  {
                    id: "understanding",
                    label: "Contract Understanding",
                    shortLabel: "Understanding",
                    icon: "📊",
                    items: [
                      { id: "overview", label: "Overview & Risks", icon: "📊" },
                      { id: "graph", label: "Knowledge Graph", icon: "🕸️", count: analysisResult.knowledge_graph?.total_nodes ?? 0 },
                      { id: "obligations", label: "Obligation Explorer", icon: "📋", count: analysisResult.obligations?.length ?? 0 },
                      { id: "journey", label: "Guided Journey", icon: "🧭" },
                      { id: "relationships", label: "Relationships & Conflicts", icon: "🔗", count: analysisResult.clause_relationships?.conflicts?.length ?? 0 },
                    ],
                  },
                  {
                    id: "verification",
                    label: "Evidence AI & Audit",
                    shortLabel: "AI & Audit",
                    icon: "🛡️",
                    items: [
                      { id: "assistant", label: "Evidence-Based AI", icon: "💬" },
                      { id: "coverage", label: "Coverage & Audit", icon: "🛡️", count: `${analysisResult.knowledge_coverage?.coverage_percentage || 100}%` },
                      { id: "eval", label: "Internalization Eval", icon: "⚖️" },
                    ],
                  },
                  {
                    id: "ambiguity",
                    label: "Ambiguity Studio",
                    shortLabel: "Ambiguity Studio",
                    icon: "🔍",
                    items: [
                      { id: "ambiguity_dashboard", label: "Ambiguity Dashboard", icon: "🔍", count: analysisResult.ambiguity_analysis?.summary?.total_ambiguities ?? 0 },
                      { id: "ambiguity_inspector", label: "Ambiguity Inspector", icon: "🔎" },
                      { id: "ambiguity_resolver", label: "Resolution Workspace", icon: "💬" },
                      { id: "ambiguity_rewrite", label: "Clause Rewrite Studio", icon: "✏️" },
                      { id: "ambiguity_eval", label: "Ambiguity Benchmark", icon: "⚖️" },
                    ],
                  },
                ];

                const navCategories = activeWorkspace === "ambiguity"
                  ? allNavCategories.filter((c) => c.id === "ambiguity")
                  : allNavCategories.filter((c) => c.id !== "ambiguity");

                const allItems = navCategories.flatMap((c) =>
                  c.items.map((it) => ({ ...it, categoryId: c.id, categoryLabel: c.label }))
                );
                const activeItem = allItems.find((it) => it.id === activeKnowledgeTab) || allItems[0];
                const activeCat = navCategories.find((c) => c.id === activeItem?.categoryId) || navCategories[0];

                return (
                  <div className="knowledge-platform-ribbon glass">
                    {/* Left: 🧭 Navigation Menu Dropdown Button */}
                    <div className="kp-nav-menu-wrapper" ref={navDropdownRef}>
                      <button
                        type="button"
                        className="kp-nav-menu-btn"
                        onClick={() => setIsNavDropdownOpen((prev) => !prev)}
                        title={`Click to switch dashboard view (${allItems.length} views)`}
                      >
                        <span className="kp-nav-menu-icon">{activeItem?.icon}</span>
                        <span className="kp-nav-menu-label">
                          <span className="kp-nav-menu-cat-prefix">{activeCat?.shortLabel} /</span>
                          <strong className="kp-nav-menu-item-name">{activeItem?.label}</strong>
                          {activeItem?.count !== undefined && (
                            <span className="kp-nav-menu-badge">{activeItem.count}</span>
                          )}
                        </span>
                        <span className="kp-nav-menu-arrow">{isNavDropdownOpen ? "▲" : "▼"}</span>
                      </button>

                      {/* Dropdown Popup Menu */}
                      {isNavDropdownOpen && (
                        <div className="kp-nav-dropdown-menu animate-scale-in">
                          <div className="kp-nav-dropdown-header">
                            <span className="dropdown-heading">
                              🧭 {activeWorkspace === "ambiguity" ? "Ambiguity Studio Views" : "Contract Understanding Views"}
                            </span>
                            <span className="dropdown-subtag">
                              {activeWorkspace === "ambiguity" ? "5 Studio Tools" : "8 Intelligence Views"}
                            </span>
                          </div>
                          <div className="kp-nav-dropdown-body">
                            {navCategories.map((cat) => (
                              <div key={cat.id} className="kp-nav-group-section">
                                <div className="kp-nav-group-title">
                                  <span>{cat.icon}</span>
                                  <span>{cat.label}</span>
                                </div>
                                <div className="kp-nav-group-items">
                                  {cat.items.map((it) => {
                                    const isSelected = activeKnowledgeTab === it.id;
                                    return (
                                      <button
                                        key={it.id}
                                        type="button"
                                        className={`kp-nav-dropdown-item ${isSelected ? "selected" : ""}`}
                                        onClick={() => {
                                          setActiveKnowledgeTab(it.id);
                                          if (onSelectTab) onSelectTab(it.id);
                                          setIsNavDropdownOpen(false);
                                        }}
                                      >
                                        <span className="item-icon">{it.icon}</span>
                                        <span className="item-label">{it.label}</span>
                                        {it.count !== undefined && (
                                          <span className="item-badge">{it.count}</span>
                                        )}
                                        {isSelected && <span className="item-check">✓</span>}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Quick Studio Tool Pills (Directly visible tabs) */}
                    <div className="kp-category-pills" style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", overflowX: "auto" }}>
                      {(activeWorkspace === "ambiguity"
                        ? navCategories[0]?.items
                        : [
                            { id: "overview", label: "Overview & Risks", icon: "📊" },
                            { id: "graph", label: "Knowledge Graph", icon: "🕸️" },
                            { id: "obligations", label: "Obligation Explorer", icon: "📋" },
                            { id: "ambiguity_dashboard", label: "Ambiguity Studio", icon: "🔍" },
                          ]
                      )?.map((it) => {
                        const isSelected = activeKnowledgeTab === it.id;
                        return (
                          <button
                            key={it.id}
                            type="button"
                            className={`kp-cat-pill-btn ${isSelected ? "active" : ""}`}
                            onClick={() => {
                              setActiveKnowledgeTab(it.id);
                              if (onSelectTab) onSelectTab(it.id);
                            }}
                            style={{
                              color: isSelected ? "#1d4ed8" : "#1e293b",
                              background: isSelected ? "#eff6ff" : "#ffffff",
                              borderColor: isSelected ? "#93c5fd" : "#cbd5e1",
                              fontWeight: isSelected ? 800 : 600,
                              boxShadow: isSelected ? "0 2px 6px rgba(37, 99, 235, 0.15)" : "none",
                              cursor: "pointer",
                            }}
                          >
                            <span>{it.icon}</span>
                            <span>{it.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Right Controls: 3D Explorer & Cognitive Mode */}
                    <div className="kp-ribbon-right-controls">
                      {/* Quick Launch: 3D Risk Explorer */}
                      <button
                        type="button"
                        className="kp-quick-risk-btn"
                        onClick={() => {
                          if (onExploreContract) {
                            onExploreContract();
                          } else {
                            onNavigate("explore");
                          }
                        }}
                        title="Launch 3D Risk Explorer for this uploaded contract"
                      >
                        <span>🚀</span>
                        <span>3D Risk Explorer</span>
                      </button>

                      {/* Cognitive Mode: Plain vs Expert */}
                      <div className="cognitive-mode-wrap">
                        <span>Cognitive Mode:</span>
                        <div className="cognitive-toggle-pill">
                          <button
                            type="button"
                            className={`btn-cog-mode ${cognitiveMode === "plain" ? "active" : ""}`}
                            onClick={() => setCognitiveMode("plain")}
                            title="Progressive disclosure with simplified explanations"
                          >
                            Plain
                          </button>
                          <button
                            type="button"
                            className={`btn-cog-mode ${cognitiveMode === "expert" ? "active" : ""}`}
                            onClick={() => setCognitiveMode("expert")}
                            title="Detailed technical probes and vector alignments"
                          >
                            Expert
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Subtab 1: Overview & Risk Categories */}
              {activeKnowledgeTab === "overview" && (
                <>
                  {/* Executive Overview Card */}
                  <div className="results-overview-card glass">
                    <div className="overview-top-row">
                      <div className="overview-doc-info">
                        <h3>
                          <span>📄</span> {analysisResult.document_name}
                        </h3>
                        <div className="overview-doc-meta">
                          <span className="overview-meta-pill">
                            Pages: {analysisResult.metadata?.total_pages || 1}
                          </span>
                          <span className="overview-meta-pill">
                            Clauses: {analysisResult.overall_summary.total_clauses}
                          </span>
                          <span className="overview-meta-pill">
                            Latency: {analysisResult.processing_time_seconds}s
                          </span>
                          <span className="overview-meta-pill">
                            Format: {analysisResult.metadata?.file_type?.toUpperCase()}
                          </span>
                        </div>
                      </div>

                      <div className="overview-score-group">
                        <div
                          className={`health-score-circle ${
                            analysisResult.overall_summary.health_score < 55
                              ? "score-circle-high"
                              : analysisResult.overall_summary.health_score < 75
                              ? "score-circle-moderate"
                              : "score-circle-low"
                          }`}
                        >
                          <span className="score-num">{analysisResult.overall_summary.health_score}</span>
                          <span className="score-lbl">Health</span>
                        </div>
                        <div className="overview-status-text">
                          <span
                            className={`risk-label-badge ${
                              analysisResult.overall_summary.risk_label === "High Risk"
                                ? "risk-badge-high"
                                : analysisResult.overall_summary.risk_label === "Moderate Risk"
                                ? "risk-badge-moderate"
                                : "risk-badge-low"
                            }`}
                          >
                            {analysisResult.overall_summary.risk_label}
                          </span>
                          <span className="dominant-risk-tag">
                            Dominant: <strong>{analysisResult.overall_summary.dominant_risk}</strong>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Executive Summary */}
                    <div className="executive-summary-box">
                      <strong>Executive Risk Summary: </strong>
                      {analysisResult.overall_summary.executive_summary}
                    </div>

                    {/* Model Prediction Disclaimer */}
                    <div className="legal-disclaimer-box">
                      <span>ℹ️</span>
                      <span>{analysisResult.disclaimer}</span>
                    </div>

                    {/* Actions */}
                    <div className="results-action-bar">
                      <button
                        type="button"
                        onClick={() => {
                          setFile(null);
                          setAnalysisResult(null);
                        }}
                        className="btn-action-outline"
                      >
                        Analyze Another Document
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (onExploreContract) {
                            onExploreContract();
                          } else {
                            onNavigate("explore");
                          }
                        }}
                        className="btn-action-primary"
                      >
                        🚀 Explore in 3D Risk Explorer →
                      </button>
                    </div>
                  </div>

                  {/* 5 Risk Categories Breakdown */}
                  <div className="risk-categories-section">
                    <div className="section-subhead">
                      <span>Evaluated Legal-Risk Dimensions (5 Steering Probes)</span>
                      <span style={{ fontSize: "0.78rem", color: "#64748b" }}>
                        Click a category to filter clauses
                      </span>
                    </div>
                    <div className="risk-categories-grid">
                      {analysisResult.risk_categories.map((cat) => (
                        <div
                          key={cat.id}
                          className={`risk-cat-card ${selectedCategoryFilter === cat.id ? "selected" : ""}`}
                          onClick={() =>
                            setSelectedCategoryFilter(selectedCategoryFilter === cat.id ? "all" : cat.id)
                          }
                        >
                          <div className="risk-cat-header">
                            <div className="risk-cat-title-group">
                              <span className="risk-cat-icon">{cat.icon}</span>
                              <span>{cat.name}</span>
                            </div>
                            <span
                              className={`risk-level-tag ${
                                cat.risk_level === "High Risk"
                                  ? "high"
                                  : cat.risk_level === "Moderate Risk"
                                  ? "moderate"
                                  : "low"
                              }`}
                            >
                              {cat.risk_level}
                            </span>
                          </div>
                          <p className="risk-cat-desc">{cat.description}</p>
                          <div className="risk-cat-stats">
                            <div className="risk-cat-stat-item">
                              <span className="risk-cat-stat-lbl">Max Probe Score</span>
                              <span className="risk-cat-stat-val">{(cat.max_score * 100).toFixed(1)}%</span>
                            </div>
                            <div className="risk-cat-stat-item">
                              <span className="risk-cat-stat-lbl">High Risk Clauses</span>
                              <span className="risk-cat-stat-val">{cat.high_risk_count}</span>
                            </div>
                            <div className="risk-cat-stat-item">
                              <span className="risk-cat-stat-lbl">Moderate</span>
                              <span className="risk-cat-stat-val">{cat.moderate_count}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Clauses Explorer Section */}
                  <div className="clauses-explorer-section">
                    <div className="clauses-filter-bar">
                      <div className="section-subhead">
                        <span>Segmented Contract Clauses ({filteredClauses.length} / {analysisResult.clauses.length})</span>
                      </div>
                      <div className="clauses-filter-tabs">
                        <button
                          type="button"
                          className={`clause-filter-btn ${selectedSeverityFilter === "all" ? "active" : ""}`}
                          onClick={() => setSelectedSeverityFilter("all")}
                        >
                          All Severities
                        </button>
                        <button
                          type="button"
                          className={`clause-filter-btn ${selectedSeverityFilter === "high" ? "active" : ""}`}
                          onClick={() => setSelectedSeverityFilter("high")}
                        >
                          High Risk Only ({analysisResult.overall_summary.high_risk_clauses})
                        </button>
                        <button
                          type="button"
                          className={`clause-filter-btn ${selectedSeverityFilter === "moderate" ? "active" : ""}`}
                          onClick={() => setSelectedSeverityFilter("moderate")}
                        >
                          Moderate ({analysisResult.overall_summary.moderate_risk_clauses})
                        </button>
                        {selectedCategoryFilter !== "all" && (
                          <button
                            type="button"
                            className="clause-filter-btn active"
                            onClick={() => setSelectedCategoryFilter("all")}
                          >
                            Category: {selectedCategoryFilter} ✕
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="clauses-list">
                      {filteredClauses.map((clause) => (
                        <div
                          key={clause.id}
                          id={`clause-card-${clause.clause_index}`}
                          className={`clause-detail-card ${
                            clause.severity === "High Risk"
                              ? "severity-high"
                              : clause.severity === "Moderate"
                              ? "severity-moderate"
                              : "severity-low"
                          } ${highlightedClauseIndex === clause.clause_index ? "highlighted-card" : ""}`}
                        >
                          <div className="clause-card-header">
                            <div className="clause-card-title">
                              <span>Clause #{clause.clause_index}</span>
                              <span className="clause-page-badge">Page {clause.page}</span>
                              {highlightedClauseIndex === clause.clause_index && (
                                <span className="citation-pill" style={{ background: "#dbeafe", color: "#1e40af" }}>
                                  ✓ Cited Evidence Target
                                </span>
                              )}
                            </div>
                            <div className="clause-risk-badge">
                              <span
                                className={`risk-level-tag ${
                                  clause.severity === "High Risk"
                                    ? "high"
                                    : clause.severity === "Moderate"
                                    ? "moderate"
                                    : "low"
                                }`}
                              >
                                {clause.dominant_risk_name || "Standard Term"} · {(clause.max_score * 100).toFixed(1)}%
                              </span>
                            </div>
                          </div>

                          {/* Explanation */}
                          <div className="clause-explanation-pill">
                            <span>🔍</span>
                            <span>
                              <strong>Finding: </strong> {clause.explanation}
                            </span>
                          </div>

                          {/* Clause Text */}
                          <div className="clause-text-quote">
                            "{clause.text}"
                          </div>

                          {/* 5-Risk Probes Breakdown Bar (Expert mode or expanded) */}
                          {cognitiveMode === "expert" && (
                            <div className="clause-probes-breakdown animate-fade-in">
                              <span className="probes-breakdown-title">
                                Independent Risk Probes & Steering Alignment
                              </span>
                              <div className="probe-bars-grid">
                                {Object.entries(clause.probe_scores || {}).map(([riskKey, score]) => {
                                  const pct = Math.round(score * 100);
                                  const align = clause.steering_alignments?.[riskKey] ?? 0;
                                  return (
                                    <div key={riskKey} className="probe-bar-item">
                                      <div className="probe-bar-label-row">
                                        <span>{riskKey.replace("_", "-")}</span>
                                        <span>{pct}% (align: {align.toFixed(2)})</span>
                                      </div>
                                      <div className="probe-bar-track">
                                        <div
                                          className={`probe-bar-fill ${
                                            score >= 0.5 ? "bar-high" : score >= 0.28 ? "bar-moderate" : "bar-low"
                                          }`}
                                          style={{ width: `${Math.max(4, pct)}%` }}
                                        />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* Subtab 2: Knowledge Graph */}
              {activeKnowledgeTab === "graph" && (
                <ContractKnowledgeGraph
                  graphData={analysisResult.knowledge_graph}
                  onSelectClause={handleSelectClause}
                />
              )}

              {/* Subtab 3: Obligation Explorer */}
              {activeKnowledgeTab === "obligations" && (
                <ObligationExplorer
                  obligations={analysisResult.obligations}
                  parties={analysisResult.parties}
                  onSelectClause={handleSelectClause}
                />
              )}

              {/* Subtab 4: Guided Journey */}
              {activeKnowledgeTab === "journey" && (
                <GuidedExploration
                  journeySteps={analysisResult.guided_exploration_journey}
                  onSelectClause={handleSelectClause}
                />
              )}

              {/* Subtab 5: Clause Relationships & Conflicts */}
              {activeKnowledgeTab === "relationships" && (
                <ClauseRelationships
                  relationships={analysisResult.clause_relationships}
                  onSelectClause={handleSelectClause}
                />
              )}

              {/* Subtab 6: Evidence-Based AI Assistant */}
              {activeKnowledgeTab === "assistant" && (
                <GroundedAssistant
                  clauses={analysisResult.clauses}
                  onSelectClause={handleSelectClause}
                />
              )}

              {/* Subtab 7: Knowledge Coverage & Audit */}
              {activeKnowledgeTab === "coverage" && (
                <KnowledgeCoverage
                  coverage={analysisResult.knowledge_coverage}
                  onSelectClause={handleSelectClause}
                />
              )}

              {/* Subtab 8: Rapid Internalization Evaluation Benchmark */}
              {activeKnowledgeTab === "eval" && (
                <InternalizationEval
                  evaluationData={analysisResult.internalization_evaluation}
                  documentName={analysisResult.document_name}
                />
              )}

              {/* Subtab 9: Problem Statement 6 - Ambiguity Dashboard */}
              {activeKnowledgeTab === "ambiguity_dashboard" && (
                <AmbiguityDashboard
                  ambiguityData={analysisResult.ambiguity_analysis}
                  crossClauseData={analysisResult.ambiguity_analysis?.cross_clause_analysis}
                  onSelectCategory={(catId) => {
                    setSelectedAmbiguityCategory(catId);
                    setActiveKnowledgeTab("ambiguity_inspector");
                  }}
                  onSelectAmbiguity={(amb) => handleOpenResolver(amb)}
                  onNavigateToTab={(tabKey) => {
                    if (tabKey === "inspector") setActiveKnowledgeTab("ambiguity_inspector");
                    if (tabKey === "resolver") setActiveKnowledgeTab("ambiguity_resolver");
                    if (tabKey === "rewrite") setActiveKnowledgeTab("ambiguity_rewrite");
                  }}
                />
              )}

              {/* Subtab 10: Problem Statement 6 - Ambiguity Inspector */}
              {activeKnowledgeTab === "ambiguity_inspector" && (
                <AmbiguityInspector
                  ambiguities={analysisResult.ambiguity_analysis?.ambiguities || []}
                  selectedCategory={selectedAmbiguityCategory}
                  onSelectCategory={(catId) => setSelectedAmbiguityCategory(catId)}
                  onOpenResolver={handleOpenResolver}
                  onOpenRewriteStudio={handleOpenRewriteStudio}
                />
              )}

              {/* Subtab 11: Problem Statement 6 - Resolution Workspace */}
              {activeKnowledgeTab === "ambiguity_resolver" && (
                <ResolutionWorkspace
                  ambiguities={analysisResult.ambiguity_analysis?.ambiguities || []}
                  focusedAmbiguity={focusedAmbiguity}
                  onUpdateFinding={handleUpdateAmbiguityFinding}
                  onProceedToRewrite={(amb) => handleOpenRewriteStudio(amb)}
                />
              )}

              {/* Subtab 12: Problem Statement 6 - Clause Rewrite Studio */}
              {activeKnowledgeTab === "ambiguity_rewrite" && (
                <ClauseRewriteStudio
                  ambiguities={analysisResult.ambiguity_analysis?.ambiguities || []}
                  focusedAmbiguity={focusedAmbiguity}
                  onUpdateFinding={handleUpdateAmbiguityFinding}
                />
              )}

              {/* Subtab 13: Problem Statement 6 - Ambiguity Evaluation Benchmark */}
              {activeKnowledgeTab === "ambiguity_eval" && (
                <AmbiguityEvalTab />
              )}
            </div>
          )}

          {/* ── Your Negotiation Playbook ── */}
          <div className="playbook-card glass" style={{ marginTop: 24 }}>
            <div className="section-card-header">
              <div className="section-title-wrap">
                <svg width="22" height="22" fill="none" stroke="#6366f1" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
                <h3>{t("dash_playbook_title", "Your Negotiation Playbook")}</h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("community")}
                className="btn-text-link"
              >
                {t("dash_explore_intel", "Explore Crowd Intel →")}
              </button>
            </div>

            {playbookItems.length > 0 ? (
              <div className="playbook-grid">
                {playbookItems.map((item, idx) => (
                  <div key={idx} className="playbook-entry">
                    <span className="playbook-badge">{item.category}</span>
                    <h4>{item.title}</h4>
                    <p>"{item.snippet}"</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state-box">
                <p className="empty-text">{t("dash_playbook_empty", "Playbook is empty. Add clauses from Crowd Intel!")}</p>
                <button
                  type="button"
                  onClick={() => onNavigate("community")}
                  className="btn-empty-action"
                >
                  {t("dash_browse_fallbacks", "Browse Crowd Intel Fallbacks")}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Recent Activity & Quick Navigation */}
        <div className="dashboard-secondary-col">
          {/* ── Recent Activity Section ── */}
          <div className="recent-activity-card glass">
            <div className="section-card-header">
              <div className="section-title-wrap">
                <svg width="22" height="22" fill="none" stroke="#2563eb" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <h3>{t("dash_recent_activity", "Recent Activity")}</h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("vault")}
                className="btn-view-vault"
              >
                {t("dash_view_vault", "[View Vault]")}
              </button>
            </div>

            <div className="recent-activity-content">
              {recentScans.length > 0 ? (
                <div className="recent-scans-list">
                  {recentScans.map((scan) => (
                    <div key={scan.id} className="recent-scan-item">
                      <div className="scan-file-badge">📄</div>
                      <div className="scan-file-info">
                        <strong className="scan-file-name">{scan.filename}</strong>
                        <span className="scan-file-date">
                          Score: {scan.healthScore}/100 · {scan.risksCount || 0} risks · {scan.total_clauses || 0} clauses
                        </span>
                      </div>
                      <span className={`risk-tag risk-${(scan.risk_label || "low").toLowerCase().replace(" ", "-")}`}>
                        {scan.risk_label}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state-box">
                  <p className="empty-text">{t("dash_no_recent", "No recent activity. Start uploading!")}</p>
                </div>
              )}
            </div>
          </div>

          {/* System Health & Vector Engine Status */}
          <div className="system-health-card glass">
            <div className="health-card-header">
              <span className="health-card-label">{t("dash_system_health", "SYSTEM HEALTH")}</span>
              <div className="health-status-badge">
                <span className="status-dot-pulse"></span>
                <span className="health-status-text">Real ML Active (Port 8000)</span>
              </div>
            </div>
            <div className="health-metrics-list">
              <div className="health-metric-row">
                <span className="metric-row-name">Sentence Transformer</span>
                <span className="metric-row-val">all-MiniLM-L6-v2</span>
              </div>
              <div className="health-metric-row">
                <span className="metric-row-name">Vector Steering Dimensions</span>
                <span className="metric-row-val">5 Learned Directions</span>
              </div>
              <div className="health-metric-row">
                <span className="metric-row-name">Independent Risk Probes</span>
                <span className="metric-row-val">5 Logistic Classifiers</span>
              </div>
              <div className="health-metric-row">
                <span className="metric-row-name">CUAD Evaluation Split</span>
                <span className="metric-row-val">22,954 Held-Out Clauses</span>
              </div>
            </div>
          </div>

          {/* Quick Hub Navigation */}
          <div className="quick-hub-card glass">
            <h4>Intelligence Shortcuts</h4>
            <div className="quick-hub-buttons">
              <button onClick={() => onNavigate("explore")} className="quick-hub-btn">
                <span>🧭</span> Risk Explorer
              </button>
              <button onClick={() => onNavigate("vault")} className="quick-hub-btn">
                <span>📁</span> Document Vault
              </button>
              <button onClick={() => onNavigate("legal_ai")} className="quick-hub-btn">
                <span>💬</span> Legal AI Consultant
              </button>
              <button onClick={() => onNavigate("glossary")} className="quick-hub-btn">
                <span>📖</span> Legal Glossary
              </button>
              <button onClick={() => onNavigate("community")} className="quick-hub-btn">
                <span>🌐</span> Crowd Intel
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Scan Modal */}
      {showMobileModal && (
        <div className="modal-backdrop" onClick={() => setShowMobileModal(false)}>
          <div className="mobile-scan-modal glass" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Scan from Mobile Device</h3>
              <button onClick={() => setShowMobileModal(false)} className="btn-close-modal">✕</button>
            </div>
            <div className="modal-body">
              <div className="qr-code-placeholder">
                <svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="1.5">
                  <path d="M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h2v2h-2zM19 15h2v2h-2zM15 19h2v2h-2zM19 19h2v2h-2z" />
                </svg>
              </div>
              <p className="qr-instructions">
                Scan this QR code with your mobile camera or smartphone browser to upload pages directly into this active session.
              </p>
              <button
                type="button"
                onClick={() => {
                  setShowMobileModal(false);
                  const mobileDoc = new File(
                    ["Section 1. Automatic Renewal. This contract shall automatically renew for 2 years unless notice is given 90 days prior."],
                    "Mobile_Scanned_Agreement.txt",
                    { type: "text/plain" }
                  );
                  handleFile(mobileDoc);
                  showToast("Mobile document synced successfully!");
                }}
                className="btn-simulate-mobile"
              >
                Simulate Mobile Page Sync
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
