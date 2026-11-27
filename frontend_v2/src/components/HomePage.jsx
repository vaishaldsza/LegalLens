import React, { useState, useEffect } from "react";
import LanguageSelector from "./LanguageSelector";
import { useLanguage } from "../LanguageContext";

const FEATURES = [
  {
    title: "Risky Clause Detection",
    description: "Automatically identify auto-renewal, hidden penalties, and uncapped liability with AI precision.",
    icon: (
      <svg width="24" height="24" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    color: "#10b981",
    bg: "#ecfdf5",
  },
  {
    title: "Controllable Vector Steering",
    description: "Bias semantic queries toward specific risk dimensions using learned mean-difference direction vectors.",
    icon: (
      <svg width="24" height="24" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
      </svg>
    ),
    color: "#6366f1",
    bg: "#eef2ff",
  },
  {
    title: "Independent Risk Probing",
    description: "Separately trained logistic regression probes measure true semantic shifts without circular evaluation.",
    icon: (
      <svg width="24" height="24" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
    color: "#a855f7",
    bg: "#faf5ff",
  },
  {
    title: "Interactive 2D Semantic Map",
    description: "Explore 2,000+ contract clauses projected via UMAP and PCA with local neighborhood distortion tracking.",
    icon: (
      <svg width="24" height="24" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="10" strokeWidth="2" />
        <path strokeLinecap="round" strokeWidth="2" d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        <path strokeLinecap="round" strokeWidth="2" d="M2 12h20" />
      </svg>
    ),
    color: "#f59e0b",
    bg: "#fffbeb",
  },
  {
    title: "Plain English Interpretation",
    description: "Complex legal language translated into clear, actionable assessments for counsel and procurement.",
    icon: (
      <svg width="24" height="24" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
      </svg>
    ),
    color: "#2563eb",
    bg: "#eff6ff",
  },
  {
    title: "Side-by-Side Rank Comparison",
    description: "Directly compare original vs steered retrieval ranks, highlighting newly surfaced and suppressed clauses.",
    icon: (
      <svg width="24" height="24" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
      </svg>
    ),
    color: "#06b6d4",
    bg: "#ecfeff",
  },
  {
    title: "Trap Chain Detection",
    description: "Uncover cascading liabilities where innocent clauses combine into high-risk contractual traps.",
    icon: (
      <svg width="24" height="24" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
      </svg>
    ),
    color: "#f43f5e",
    bg: "#fff1f2",
  },
  {
    title: "Contract-Isolated Rigor",
    description: "Evaluated on CUAD v1 with strict contract-level partitioning (40% steer, 30% probe, 30% test).",
    icon: (
      <svg width="24" height="24" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    ),
    color: "#d97706",
    bg: "#fef3c7",
  },
];

export default function HomePage({ onNavigate, onDemoLogin, onLogout, user }) {
  const { t } = useLanguage();
  const [bgIndex, setBgIndex] = useState(1);

  useEffect(() => {
    const timer = setInterval(() => {
      setBgIndex((prev) => (prev >= 5 ? 1 : prev + 1));
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="home-container">
      {/* ── Top Bar on Full-Width Home Page ── */}
      <header className="home-top-nav">
        <div
          className="home-nav-brand"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        >
          <div className="logo-icon-box" style={{ width: 34, height: 34, fontSize: "0.95rem" }}>
            L
          </div>
          <span className="logo-text" style={{ fontSize: "1.3rem" }}>
            Legal <span style={{ color: "#2563eb" }}>Lense</span> AI
          </span>
        </div>

        <div className="home-nav-actions" style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <LanguageSelector />
          {user ? (
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="user-badge" style={{ padding: "6px 14px", fontSize: "0.82rem" }}>
                <span className="user-dot"></span>
                <span>{user.name}</span>
              </span>
              <button
                type="button"
                onClick={() => onNavigate("dashboard")}
                className="btn-hero-primary"
                style={{ padding: "9px 20px", fontSize: "0.88rem", borderRadius: "10px" }}
              >
                {t("home_goto_dashboard", "Go to Dashboard →")}
              </button>
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="sign-out-btn"
                  style={{ fontSize: "0.82rem" }}
                >
                  {t("nav_signout", "Sign Out")}
                </button>
              )}
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <button
                type="button"
                onClick={() => onNavigate("signin")}
                className="btn-hero-secondary"
                style={{ padding: "8px 18px", fontSize: "0.86rem", borderRadius: "10px" }}
              >
                {t("nav_signin", "Sign In")}
              </button>
              <button
                type="button"
                onClick={() => onNavigate("register")}
                className="btn-hero-secondary"
                style={{ padding: "8px 18px", fontSize: "0.86rem", borderRadius: "10px", borderColor: "#3b82f6", color: "#2563eb" }}
              >
                {t("nav_register", "Register")}
              </button>
              <button
                type="button"
                onClick={onDemoLogin}
                className="btn-hero-demo"
                style={{ padding: "8px 18px", fontSize: "0.86rem", borderRadius: "10px" }}
              >
                <span>⚡</span> {t("home_demo_login", "Instant Demo Login")}
              </button>
            </div>
          )}
        </div>
      </header>

      {/* ── Hero Section ── */}
      <section className="home-hero">
        <div
          className="hero-bg-layer"
          style={{
            backgroundImage: `url('/images/bg${bgIndex}.png')`,
          }}
        />
        <div className="hero-gradient-overlay" />

        <div className="hero-content">
          <div className="hero-badge animate-fade-in">
            <span className="badge-sparkle">✨</span>
            <span>{t("home_badge", "Empowering Legal Contract Risk Intelligence with AI")}</span>
          </div>

          <h1 className="hero-title animate-slide-up">
            {t("home_hero_title_1", "Sign Contracts")} <br />
            <span className="gradient-text">{t("home_hero_title_2", "Without the Risk.")}</span>
          </h1>

          <p className="hero-description animate-slide-up">
            {t("home_hero_desc", "Legal Lense AI transforms complex legal documents into an interactive, steerable semantic space. Don't just search a contract — explore the risks hidden in its meaning and negotiate like a pro.")}
          </p>

          <div className="hero-actions animate-slide-up">
            {user ? (
              <button
                type="button"
                onClick={() => onNavigate("dashboard")}
                className="btn-hero-primary"
              >
                {t("home_goto_dashboard", "Go to Dashboard →")}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate("register")}
                  className="btn-hero-primary"
                >
                  {t("home_register_signup", "Register / Sign Up →")}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("signin")}
                  className="btn-hero-secondary"
                >
                  {t("nav_signin", "Sign In")}
                </button>
                <button
                  type="button"
                  onClick={onDemoLogin}
                  className="btn-hero-demo"
                >
                  <span>⚡</span> {t("home_demo_login", "Instant Demo Login")}
                </button>
              </>
            )}
          </div>
        </div>

        {/* ── Key Highlights Row ── */}
        <div className="hero-stats-row">
          <div className="stat-pill">
            <strong>510+</strong>
            <span>CUAD Contracts</span>
          </div>
          <div className="stat-pill">
            <strong>22,954</strong>
            <span>Test Clauses</span>
          </div>
          <div className="stat-pill">
            <strong>5 Core</strong>
            <span>Risk Dimensions</span>
          </div>
          <div className="stat-pill">
            <strong>0.95+</strong>
            <span>ROC-AUC Probes</span>
          </div>
        </div>
      </section>

      {/* ── Features Grid ── */}
      <section className="home-features-section">
        <div className="section-header">
          <span className="section-eyebrow">Enterprise Capabilities</span>
          <h2 className="section-heading">Built for High-Stakes Contract Review</h2>
          <p className="section-subheading">
            Moving beyond simple keyword search with controllable activation steering, calibrated risk probing, and distortion-aware visualization.
          </p>
        </div>

        <div className="features-grid">
          {FEATURES.map((feat, idx) => (
            <div key={idx} className="feature-card glass">
              <div className="feature-icon-wrapper" style={{ backgroundColor: feat.bg, color: feat.color }}>
                {feat.icon}
              </div>
              <h3 className="feature-title">{feat.title}</h3>
              <p className="feature-desc">{feat.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Deep-Dive Banner ── */}
      <section className="home-callout-section">
        <div className="callout-card">
          <div className="callout-body">
            <span className="callout-tag">Scientific Methodology</span>
            <h2>Representation Engineering for Legal Tech</h2>
            <p>
              Unlike generative LLMs that are prone to hallucinating citations, Legal Lense AI works directly on dense sentence-transformer representations.
              Adjust the risk direction sliders and immediately witness how contract rankings shift in real-time.
            </p>
            <div className="callout-buttons">
              <button
                type="button"
                onClick={() => onNavigate(user ? "explore" : "signin")}
                className="btn-callout-action"
              >
                Launch Semantic Explorer →
              </button>
              <button
                type="button"
                onClick={() => onNavigate(user ? "eval" : "signin")}
                className="btn-callout-secondary"
              >
                View Benchmark Metrics
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="home-footer">
        <div className="footer-content">
          <div className="footer-brand-col">
            <div className="footer-logo">
              <div className="logo-icon-box">L</div>
              <span className="logo-text">Legal Lense AI</span>
            </div>
            <p className="footer-about">
              Empowering individuals, procurement leads, and commercial counsel to navigate complex contracts with deep semantic understanding.
            </p>
          </div>

          <div className="footer-links-col">
            <h4>Platform</h4>
            <ul>
              <li><button onClick={() => onNavigate(user ? "explore" : "signin")}>Vector Space Explorer</button></li>
              <li><button onClick={() => onNavigate(user ? "eval" : "signin")}>Evaluation & Ablations</button></li>
              <li><button onClick={() => onNavigate(user ? "how_it_works" : "signin")}>System Architecture</button></li>
            </ul>
          </div>

          <div className="footer-links-col">
            <h4>Dataset & Standards</h4>
            <ul>
              <li><span>Atticus CUAD Dataset</span></li>
              <li><span>Indian Contract Act 1872</span></li>
              <li><span>Sentence-Transformers</span></li>
            </ul>
          </div>

          <div className="footer-links-col">
            <h4>Contact & Support</h4>
            <ul>
              <li><strong>Legal Lense Engineering</strong></li>
              <li><span>support@legallense.ai</span></li>
              <li><span>Enterprise Platform</span></li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom-bar">
          <p>© 2026 Legal Lense AI · All rights reserved.</p>
          <p className="footer-author-tag">
            Document Understanding & Contract Risk Exploration Platform
          </p>
        </div>
      </footer>
    </div>
  );
}
