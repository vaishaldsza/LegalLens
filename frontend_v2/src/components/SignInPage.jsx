import React, { useState } from "react";
import LanguageSelector from "./LanguageSelector";
import { useLanguage } from "../LanguageContext";

const DEMO_PROFILES = [
  { id: "lead_analyst", name: "Lead Risk Analyst", role: "Contract Risk Assessment", email: "analyst@legalease.ai" },
  { id: "counsel", name: "Commercial Counsel", role: "Enterprise Risk Assessment", email: "counsel@enterprise.law" },
  { id: "procurement", name: "Procurement Lead", role: "Vendor Contract Review", email: "procurement@globalcorp.io" },
  { id: "researcher", name: "NLP Researcher", role: "Activation Steering Analysis", email: "researcher@nlp-lab.org" },
];

export default function SignInPage({ onNavigate, onLoginSuccess }) {
  const { t } = useLanguage();
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [selectedProfile, setSelectedProfile] = useState(DEMO_PROFILES[0]);
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => {
      const user = {
        _id: "user_" + Date.now(),
        name: formData.email.split("@")[0] || selectedProfile.name,
        email: formData.email || selectedProfile.email,
        role: "Contract Reviewer",
        token: "jwt-token-" + Date.now(),
      };
      localStorage.setItem("userInfo", JSON.stringify(user));
      localStorage.setItem("legallens_demo_user", JSON.stringify(user));
      setLoading(false);
      onLoginSuccess(user);
    }, 400);
  };

  const handleInstantDemo = (prof = selectedProfile) => {
    const demoUser = {
      _id: "demo_" + prof.id,
      name: prof.name,
      email: prof.email,
      role: prof.role,
      token: "demo-jwt-legalease-token-2026",
    };
    localStorage.setItem("userInfo", JSON.stringify(demoUser));
    localStorage.setItem("legallens_demo_user", JSON.stringify(demoUser));
    onLoginSuccess(demoUser);
  };

  return (
    <div className="signin-page-wrapper">
      {/* ── Background Elements ── */}
      <div className="signin-bg-mesh" />
      <div className="signin-orb orb-1" />
      <div className="signin-orb orb-2" />
      <div className="signin-orb orb-3" />

      {/* ── Top Bar ── */}
      <div className="signin-top-nav" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className="btn-back-home"
        >
          <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          {t("auth_back_home", "Back to Home")}
        </button>
        <LanguageSelector />
      </div>

      {/* ── Center Card ── */}
      <div className="signin-card-container animate-scale-in">
        <div className="signin-brand-header">
          <div className="signin-logo-badge">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l7.88-7.88" />
            </svg>
          </div>
          <h1 className="signin-brand-title">Legal Lense AI</h1>
          <p className="signin-brand-tagline">AI Contract Risk Analyzer & Steering Platform</p>
        </div>

        <div className="signin-card glass">
          <h2 className="signin-card-heading">{t("auth_welcome_back", "Welcome back")}</h2>
          <p className="signin-card-subheading">{t("auth_welcome_sub", "Sign in or select a demo profile to analyze contracts")}</p>

          <form onSubmit={handleSubmit} className="signin-form">
            <div className="form-group">
              <label className="form-label">{t("auth_email", "Email Address")}</label>
              <div className="input-icon-wrapper">
                <svg className="input-icon" width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                <input
                  type="email"
                  placeholder="you@company.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="form-input"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">{t("auth_password", "Password")}</label>
              <div className="input-icon-wrapper">
                <svg className="input-icon" width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
                <input
                  type={showPass ? "text" : "password"}
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="form-input"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="btn-toggle-pass"
                  tabIndex={-1}
                >
                  {showPass ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-signin-submit"
            >
              {loading ? "Signing in..." : t("auth_signin_submit", "Sign In to Platform")}
            </button>
          </form>

          {/* ── Instant Demo Login Divider ── */}
          <div className="signin-divider">
            <span>{t("auth_or_instant", "or instant evaluation access")}</span>
          </div>

          <button
            type="button"
            onClick={() => handleInstantDemo(selectedProfile)}
            className="btn-instant-demo"
          >
            <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            ⚡ {t("auth_instant_demo", "Instant Demo Login")} as {selectedProfile.name}
          </button>

          {/* ── Demo Roles Selector ── */}
          <div className="demo-profiles-picker">
            <span className="picker-label">Choose Role:</span>
            <div className="picker-badges">
              {DEMO_PROFILES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedProfile(p);
                    setFormData({ email: p.email, password: "••••••••" });
                  }}
                  className={`picker-badge ${selectedProfile.id === p.id ? "active" : ""}`}
                >
                  {p.name.split(" ")[0]} ({p.role.split(" ")[0]})
                </button>
              ))}
            </div>
          </div>

          <div style={{ marginTop: "20px", textAlign: "center", paddingTop: "14px", borderTop: "1px solid rgba(226, 232, 240, 0.7)" }}>
            <span style={{ fontSize: "0.85rem", color: "#64748b" }}>
              Don't have an account?{" "}
            </span>
            <button
              type="button"
              onClick={() => onNavigate("register")}
              style={{
                background: "none",
                border: "none",
                color: "#2563eb",
                fontWeight: 700,
                fontSize: "0.86rem",
                cursor: "pointer",
                textDecoration: "underline",
              }}
            >
              Register here
            </button>
          </div>
        </div>

        {/* ── Footer ── */}
        <p className="signin-footer-credit">
          🔒 End-to-end encrypted · Powered by Legal Lense AI
        </p>
      </div>
    </div>
  );
}
