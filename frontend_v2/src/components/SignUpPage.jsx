import React, { useState } from 'react';
import LanguageSelector from './LanguageSelector';
import { useLanguage } from '../LanguageContext';

export default function SignUpPage({ onNavigate, onLoginSuccess }) {
  const { t } = useLanguage();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'Legal Professional'
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleRegister = (e) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.password) {
      setError('Please fill in all required fields.');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setError('');
    setSuccess('Registration successful! Redirecting to dashboard...');
    setTimeout(() => {
      if (onLoginSuccess) {
        onLoginSuccess({
          name: formData.name,
          email: formData.email,
          role: formData.role
        });
      } else {
        onNavigate('dashboard');
      }
    }, 600);
  };

  const handleDemoRegister = () => {
    const demoUser = {
      name: 'Demo Legal Counsel',
      email: 'demo.counsel@legallense.ai',
      role: 'General Counsel & Risk Auditor'
    };
    if (onLoginSuccess) {
      onLoginSuccess(demoUser);
    } else {
      onNavigate('dashboard');
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "8px" }}>
          <LanguageSelector />
        </div>
        <div className="auth-header">
          <div className="auth-badge">{t("nav_register", "Account Registration")}</div>
          <h2>{t("auth_reg_title", "Create your Legal Lense AI Account")}</h2>
          <p>{t("auth_reg_subtitle", "Autonomous AI contract intelligence and legal risk mitigation")}</p>
        </div>

        {error && <div className="auth-alert error-alert">{error}</div>}
        {success && <div className="auth-alert success-alert">{success}</div>}

        <form onSubmit={handleRegister} className="auth-form">
          <div className="form-group">
            <label>{t("auth_fullname", "Full Name")}</label>
            <input
              type="text"
              name="name"
              placeholder="e.g. Adv. Sophia Martinez"
              value={formData.name}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label>{t("auth_email", "Work Email")}</label>
            <input
              type="email"
              name="email"
              placeholder="sophia@legalpartners.com"
              value={formData.email}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label>{t("auth_role", "Role / Specialty")}</label>
            <select
              name="role"
              value={formData.role}
              onChange={handleChange}
              className="auth-select"
            >
              <option value="Legal Counsel">Legal Counsel</option>
              <option value="Corporate Paralegal">Corporate Paralegal</option>
              <option value="Contract Negotiator">Contract Negotiator</option>
              <option value="Startup Founder / Exec">Startup Founder / Exec</option>
              <option value="Compliance Officer">Compliance Officer</option>
            </select>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>{t("auth_password", "Password")}</label>
              <input
                type="password"
                name="password"
                placeholder="••••••••"
                value={formData.password}
                onChange={handleChange}
                required
              />
            </div>
            <div className="form-group">
              <label>{t("auth_confirm_password", "Confirm Password")}</label>
              <input
                type="password"
                name="confirmPassword"
                placeholder="••••••••"
                value={formData.confirmPassword}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-block">
            {t("auth_register_submit", "Create Account & Enter")}
          </button>

          <div className="auth-divider">
            <span>{t("auth_or_instant_reg", "OR INSTANT ACCESS")}</span>
          </div>

          <button
            type="button"
            onClick={handleDemoRegister}
            className="btn btn-demo btn-block"
          >
            {t("auth_instant_demo_reg", "⚡ Instant 1-Click Demo Registration")}
          </button>
        </form>

        <div className="auth-footer">
          <p>
            {t("auth_already_have", "Already have an account?")}{' '}
            <button
              onClick={() => onNavigate('signin')}
              className="text-link"
              type="button"
            >
              {t("auth_signin_link", "Sign In")}
            </button>
          </p>
          <button
            onClick={() => onNavigate('home')}
            className="btn-back-home"
            type="button"
          >
            {t("auth_back_home", "← Back to Home")}
          </button>
        </div>
      </div>
    </div>
  );
}
