import React, { useState, useRef, useEffect } from "react";
import { useLanguage } from "../LanguageContext";

export default function LanguageSelector({ variant = "default" }) {
  const { language, setLanguage, languages, currentLanguage } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div
      className={`lang-selector-container ${variant}`}
      ref={dropdownRef}
      style={{ position: "relative", display: "inline-block" }}
    >
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="lang-selector-btn"
        title="Change Language"
        aria-label="Change Language"
      >
        <span className="lang-globe-icon">🌐</span>
        <span className="lang-current-label">{currentLanguage.nativeName}</span>
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
            transition: "transform 0.2s ease",
          }}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {isOpen && (
        <div className="lang-dropdown-menu animate-scale-in">
          <div className="lang-dropdown-header">
            <span>Choose Language</span>
          </div>
          <div className="lang-options-list">
            {languages.map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => {
                  setLanguage(l.code);
                  setIsOpen(false);
                }}
                className={`lang-option-item ${language === l.code ? "active" : ""}`}
              >
                <span className="lang-native-name">{l.nativeName}</span>
                <span className="lang-english-name">({l.name})</span>
                {language === l.code && <span className="lang-check-mark">✓</span>}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
