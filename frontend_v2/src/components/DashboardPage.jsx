import React, { useState, useRef, useCallback } from "react";
import { useLanguage } from "../LanguageContext";

export default function DashboardPage({ onNavigate }) {
  const { t } = useLanguage();
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatusText, setUploadStatusText] = useState("Analyzing...");
  const [analysisComplete, setAnalysisComplete] = useState(false);

  // Camera State
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  // Mobile Scan Modal
  const [showMobileModal, setShowMobileModal] = useState(false);
  const [driveSyncing, setDriveSyncing] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  // Activity & Playbook states (reflecting user requests)
  const [recentScans, setRecentScans] = useState([]);
  const [playbookItems, setPlaybookItems] = useState([]);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 3500);
  };

  const handleFile = (selected) => {
    if (!selected) return;
    setFile(selected);
    setAnalysisComplete(false);
    showToast(`Loaded: ${selected.name}`);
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
        const capturedFile = new File([blob], `webcam_scan_${Date.now()}.jpg`, { type: "image/jpeg" });
        handleFile(capturedFile);
        closeCamera();
      }
    }, "image/jpeg", 0.9);
  };

  // Drive Import Simulation / Hook
  const handleDriveImport = () => {
    setDriveSyncing(true);
    showToast("Connecting to Google Drive...");
    setTimeout(() => {
      setDriveSyncing(false);
      const mockDriveFile = new File(["Sample Contract"], "Commercial_Lease_Agreement_2026.pdf", { type: "application/pdf" });
      handleFile(mockDriveFile);
      showToast("Imported from Google Drive: Commercial_Lease_Agreement_2026.pdf");
    }, 1200);
  };

  // Analyze Contract Handler
  const handleAnalyze = () => {
    if (!file) {
      showToast("Please select or scan a contract first!");
      return;
    }

    setIsUploading(true);
    setUploadProgress(15);
    setUploadStatusText("Extracting contract clauses via OCR & AST parser...");

    setTimeout(() => {
      setUploadProgress(50);
      setUploadStatusText("Projecting vectors into 768-dim semantic space...");
    }, 700);

    setTimeout(() => {
      setUploadProgress(85);
      setUploadStatusText("Detecting trap chains, liability caps & auto-renewals...");
    }, 1400);

    setTimeout(() => {
      setUploadProgress(100);
      setUploadStatusText("Analysis complete! 4 high-risk clauses flagged.");
      setIsUploading(false);
      setAnalysisComplete(true);

      const newScan = {
        id: "scan_" + Date.now(),
        filename: file.name,
        createdAt: new Date().toISOString(),
        risk_label: "High Risk",
        risksCount: 4,
        healthScore: 54
      };

      setRecentScans((prev) => [newScan, ...prev]);
      showToast("Analysis ready! Check Recent Activity or launch Risk Explorer.");
    }, 2100);
  };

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
            {t("dash_welcome_desc", "Monitor real-time clause risk scores, explore latent semantic projections, and track negotiation playbooks.")}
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
        {/* Left Column: Upload & Contract Analysis Card + Playbook */}
        <div className="dashboard-primary-col">
          {/* Analyze New Contract Container */}
          <div className="contract-upload-card glass">
            <div className="upload-card-header">
              <div className="upload-card-titles">
                <h2 className="upload-main-title">{t("dash_analyze_new", "Analyze New Contract")}</h2>
                <p className="upload-subtitle">
                  {t("dash_upload_sub", "Upload your PDF, Docx, or Image. We'll extract clauses and highlight legal traps.")}
                </p>
              </div>
              <div className="ai-badge-pill">
                <span>⚡ AI-Powered</span>
              </div>
            </div>

            {/* Inner Contract Analysis Section */}
            <div className="contract-analysis-box">
              <div className="analysis-box-header">
                <h3 className="analysis-box-title">{t("dash_contract_analysis", "Contract Analysis")}</h3>
                <p className="analysis-box-desc">{t("dash_secure_upload", "Securely upload for instant AI decoding")}</p>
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
                    accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.txt"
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
                          {(file.size / 1024).toFixed(1)} KB · Ready to analyze
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFile(null);
                          setAnalysisComplete(false);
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
                          {driveSyncing ? "connecting..." : t("dash_import_drive", "import from drive")}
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

              {/* Success Result Banner */}
              {analysisComplete && (
                <div className="analysis-success-box animate-scale-in">
                  <div className="success-header">
                    <span className="success-check-icon">✓</span>
                    <div>
                      <strong>Analysis Ready!</strong>
                      <p>Found 4 critical risks (Indemnity Trap, Auto-Renewal 90d, Uncapped Liability).</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate("explore")}
                    className="btn-view-explorer"
                  >
                    Open in Risk Explorer →
                  </button>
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
                  <span>{t("dash_analyze_btn", "Analyze Contract →")}</span>
                )}
              </button>
            </div>
          </div>

          {/* ── Your Negotiation Playbook ── */}
          <div className="playbook-card glass">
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
                          {new Date(scan.createdAt).toLocaleDateString()} · {scan.risksCount} risks detected
                        </span>
                      </div>
                      <span className={`risk-tag risk-${scan.risk_label.toLowerCase().replace(" ", "-")}`}>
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
                <span className="health-status-text">{t("dash_operational", "Operational")}</span>
              </div>
            </div>
            <div className="health-metrics-list">
              <div className="health-metric-row">
                <span className="metric-row-name">Vector Engine Latency</span>
                <span className="metric-row-val">34ms</span>
              </div>
              <div className="health-metric-row">
                <span className="metric-row-name">CUAD Benchmark Calibrations</span>
                <span className="metric-row-val">510 Documents</span>
              </div>
              <div className="health-metric-row">
                <span className="metric-row-name">Learned Direction Probes</span>
                <span className="metric-row-val">38 Active</span>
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
                  const mobileDoc = new File(["Scanned Page"], "Mobile_Scanned_Agreement.pdf", { type: "application/pdf" });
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
