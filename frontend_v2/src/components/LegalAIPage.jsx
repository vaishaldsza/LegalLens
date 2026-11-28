import React, { useState, useRef, useEffect } from "react";
import { fetchLegalAIStatus, chatLegalAI } from "../api";

const SUGGESTED_QUERIES = [
  "What are the risks of an auto-renewal clause with 30-day notice?",
  "Is a post-employment non-compete clause enforceable under Indian law?",
  "Explain the difference between mutual indemnification and uncapped liability.",
  "How does Section 74 of the Indian Contract Act treat liquidated damages?",
  "Draft a balanced mutual termination for convenience clause with a 60-day notice period.",
];

/**
 * Lightweight safe markdown renderer for legal assistant responses
 */
function MarkdownRenderer({ content }) {
  if (!content) return null;

  const lines = content.split("\n");
  const renderedElements = [];
  let inList = false;
  let listItems = [];

  const flushList = () => {
    if (inList && listItems.length > 0) {
      renderedElements.push(
        <ul key={`ul-${renderedElements.length}`} style={{ margin: "8px 0", paddingLeft: "20px" }}>
          {listItems.map((item, idx) => (
            <li key={idx} style={{ margin: "4px 0" }}>
              {formatInline(item)}
            </li>
          ))}
        </ul>
      );
      listItems = [];
      inList = false;
    }
  };

  const formatInline = (text) => {
    const parts = text.split(/(\*\*.*?\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return <strong key={i}>{part.slice(2, -2)}</strong>;
      }
      const codeParts = part.split(/(`.*?`)/g);
      return codeParts.map((cp, j) => {
        if (cp.startsWith("`") && cp.endsWith("`")) {
          return (
            <code
              key={j}
              style={{
                background: "#f1f5f9",
                padding: "2px 6px",
                borderRadius: "4px",
                fontSize: "0.85em",
                fontFamily: "monospace",
              }}
            >
              {cp.slice(1, -1)}
            </code>
          );
        }
        return cp;
      });
    });
  };

  lines.forEach((line, lineIdx) => {
    const trimmed = line.trim();

    if (trimmed.startsWith("### ")) {
      flushList();
      renderedElements.push(
        <h3 key={lineIdx} style={{ fontSize: "1.05rem", fontWeight: 800, margin: "14px 0 6px 0", color: "#0f172a" }}>
          {formatInline(trimmed.slice(4))}
        </h3>
      );
    } else if (trimmed.startsWith("## ")) {
      flushList();
      renderedElements.push(
        <h4 key={lineIdx} style={{ fontSize: "1rem", fontWeight: 800, margin: "12px 0 6px 0", color: "#1e293b" }}>
          {formatInline(trimmed.slice(3))}
        </h4>
      );
    } else if (trimmed.startsWith("> ")) {
      flushList();
      renderedElements.push(
        <blockquote
          key={lineIdx}
          style={{
            margin: "10px 0",
            padding: "8px 14px",
            background: "#f1f5f9",
            borderLeft: "3px solid #3b82f6",
            borderRadius: "4px",
            fontStyle: "italic",
            fontSize: "0.88rem",
            color: "#1e293b",
          }}
        >
          {formatInline(trimmed.slice(2))}
        </blockquote>
      );
    } else if (trimmed.startsWith("- ") || trimmed.startsWith("* ") || /^\d+\.\s/.test(trimmed)) {
      inList = true;
      const text = trimmed.replace(/^[-*]\s+|\d+\.\s+/, "");
      listItems.push(text);
    } else if (trimmed === "") {
      flushList();
    } else {
      flushList();
      renderedElements.push(
        <p key={lineIdx} style={{ margin: "6px 0", lineHeight: 1.6 }}>
          {formatInline(trimmed)}
        </p>
      );
    }
  });

  flushList();
  return <div className="rendered-markdown">{renderedElements}</div>;
}

export default function LegalAIPage() {
  // Provider: 'google' (default) or 'groq'
  const [provider, setProvider] = useState(() => {
    try {
      return localStorage.getItem("legallens_ai_provider") || "google";
    } catch {
      return "google";
    }
  });

  // Keys per provider
  const [geminiApiKey, setGeminiApiKey] = useState(() => {
    try {
      return localStorage.getItem("legallens_gemini_api_key") || "";
    } catch {
      return "";
    }
  });

  const [groqApiKey, setGroqApiKey] = useState(() => {
    try {
      return localStorage.getItem("legallens_groq_api_key") || "";
    } catch {
      return "";
    }
  });

  // Server-side status state
  const [providersStatus, setProvidersStatus] = useState({
    google: { has_server_key: false, has_key: false, default_model: "gemini-2.5-flash" },
    groq: { has_server_key: false, has_key: false, default_model: "llama-3.3-70b-versatile" },
  });

  const [keyInput, setKeyInput] = useState("");
  const [showConfig, setShowConfig] = useState(false);

  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Hello! I am your LegalLens AI Consultant, currently powered by **Google Gemini API** (with full support for **Groq Llama-3.3**). I can analyze complex contractual clauses, evaluate predatory risk vectors, cite governing statutory principles (including the Indian Contract Act 1872), and propose balanced negotiation redlines. What legal question would you like to investigate?",
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      model: "Google Gemini 2.5 Flash",
    },
  ]);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const messagesEndRef = useRef(null);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 3500);
  };

  const activeKey = provider === "groq" ? groqApiKey : geminiApiKey;
  const isConnected =
    provider === "groq"
      ? Boolean(groqApiKey || providersStatus.groq?.has_server_key)
      : Boolean(geminiApiKey || providersStatus.google?.has_server_key);

  // Check backend provider status on mount and when provider changes
  useEffect(() => {
    fetchLegalAIStatus(activeKey, provider)
      .then((status) => {
        if (status?.providers) {
          setProvidersStatus(status.providers);
        }
      })
      .catch(() => {});
  }, [provider, geminiApiKey, groqApiKey, activeKey]);

  const handleProviderSwitch = (newProvider) => {
    setProvider(newProvider);
    try {
      localStorage.setItem("legallens_ai_provider", newProvider);
    } catch {}
    setKeyInput("");
    showToast(`Switched active chat provider to ${newProvider === "groq" ? "Groq (Llama 3.3)" : "Google Gemini"}`);
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleSaveKey = (e) => {
    e.preventDefault();
    const cleanKey = keyInput.trim();
    if (!cleanKey) {
      showToast(`Please enter a valid ${provider === "groq" ? "Groq" : "Google Gemini"} API Key.`);
      return;
    }

    if (provider === "groq") {
      setGroqApiKey(cleanKey);
      try {
        localStorage.setItem("legallens_groq_api_key", cleanKey);
      } catch {}
      showToast("Groq API Key saved successfully!");
    } else {
      setGeminiApiKey(cleanKey);
      try {
        localStorage.setItem("legallens_gemini_api_key", cleanKey);
      } catch {}
      showToast("Google Gemini API Key saved successfully!");
    }

    setKeyInput("");
    setShowConfig(false);
  };

  const handleClearKey = () => {
    if (provider === "groq") {
      setGroqApiKey("");
      try {
        localStorage.removeItem("legallens_groq_api_key");
      } catch {}
      showToast("Groq API Key removed.");
    } else {
      setGeminiApiKey("");
      try {
        localStorage.removeItem("legallens_gemini_api_key");
      } catch {}
      showToast("Google Gemini API Key removed.");
    }
  };

  const handleSend = async (textToSend = input) => {
    const query = textToSend.trim();
    if (!query) return;

    const userMsg = {
      role: "user",
      text: query,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    const historyPayload = messages.slice(-8).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    try {
      const data = await chatLegalAI({
        message: query,
        history: historyPayload,
        apiKey: activeKey || null,
        provider,
      });

      const assistantMsg = {
        role: "assistant",
        text: data.reply,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        model: `${data.provider === "groq" ? "Groq" : "Google"} (${data.model})`,
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      let errMsg = err.message || "Failed to reach AI service.";
      if (
        err.isKeyRequired ||
        err.message?.includes("API_KEY_REQUIRED") ||
        err.message?.includes("GEMINI_API_KEY_REQUIRED") ||
        err.message?.includes("GROQ_API_KEY_REQUIRED")
      ) {
        setShowConfig(true);
        errMsg = `${provider === "groq" ? "Groq" : "Google Gemini"} API Key required. Please enter your API key in the configuration bar above to activate live answers.`;
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: `⚠️ **Consultation Notice:** ${errMsg}`,
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          model: "System Notice",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="legal-ai-container">
      {/* Toast */}
      {toastMsg && (
        <div className="dash-floating-toast">
          <span>🔔 {toastMsg}</span>
        </div>
      )}

      {/* ── Top Header ── */}
      <div className="ai-chat-header glass">
        <div className="ai-brand-info">
          <div
            className="ai-avatar-badge"
            style={{
              background:
                provider === "groq"
                  ? "linear-gradient(135deg, #f97316 0%, #ea580c 100%)"
                  : "linear-gradient(135deg, #2563eb 0%, #4f46e5 100%)",
            }}
          >
            {provider === "groq" ? "⚡" : "🤖"}
          </div>
          <div>
            <h2>LegalLens AI Consultant</h2>
            <p>
              Dual-Engine Legal Intelligence:{" "}
              <strong>{provider === "groq" ? "Groq Llama-3.3" : "Google Gemini 2.5 Flash"}</strong>
            </p>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {/* Provider Toggle Pill */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              background: "#f1f5f9",
              padding: "3px",
              borderRadius: "10px",
              border: "1px solid #e2e8f0",
            }}
          >
            <button
              type="button"
              onClick={() => handleProviderSwitch("google")}
              style={{
                padding: "4px 10px",
                border: "none",
                borderRadius: "8px",
                fontSize: "0.76rem",
                fontWeight: 700,
                cursor: "pointer",
                background: provider === "google" ? "#2563eb" : "transparent",
                color: provider === "google" ? "#fff" : "#475569",
                transition: "all 0.15s ease",
              }}
            >
              Google (Default)
            </button>
            <button
              type="button"
              onClick={() => handleProviderSwitch("groq")}
              style={{
                padding: "4px 10px",
                border: "none",
                borderRadius: "8px",
                fontSize: "0.76rem",
                fontWeight: 700,
                cursor: "pointer",
                background: provider === "groq" ? "#ea580c" : "transparent",
                color: provider === "groq" ? "#fff" : "#475569",
                transition: "all 0.15s ease",
              }}
            >
              Groq Llama
            </button>
          </div>

          {/* Connection Status Badge */}
          <div
            className={`gemini-status-badge ${isConnected ? "active" : "needed"}`}
            onClick={() => setShowConfig(!showConfig)}
            title={`Click to configure ${provider === "groq" ? "Groq" : "Google Gemini"} API Key`}
          >
            <span>{isConnected ? "⚡" : "🔑"}</span>
            <span>
              {isConnected
                ? `${provider === "groq" ? "Groq Active" : "Google Active"}`
                : `Connect ${provider === "groq" ? "Groq" : "Google"} Key`}
            </span>
          </div>

          <button
            onClick={() =>
              setMessages([
                {
                  role: "assistant",
                  text: `Chat cleared. What contractual clause or legal doctrine can I help you investigate with ${provider === "groq" ? "Groq" : "Google Gemini"}?`,
                  time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                  model: provider === "groq" ? "Groq Llama 3.3" : "Google Gemini",
                },
              ])
            }
            className="btn-clear-chat"
          >
            Clear
          </button>
        </div>
      </div>

      {/* ── Key Configuration Drawer ── */}
      {(showConfig || !isConnected) && (
        <div className="gemini-key-config-banner glass">
          <div className="gemini-banner-header">
            <div className="gemini-banner-title">
              <span>🔑</span>
              <span>
                {provider === "groq" ? "Groq API Key Configuration" : "Google Gemini API Key Configuration"}
              </span>
            </div>
            {activeKey && (
              <button
                type="button"
                onClick={handleClearKey}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#ef4444",
                  fontSize: "0.78rem",
                  cursor: "pointer",
                  fontWeight: 700,
                }}
              >
                Clear Saved Key
              </button>
            )}
          </div>

          <form onSubmit={handleSaveKey} className="gemini-banner-row">
            <input
              type="password"
              placeholder={
                activeKey
                  ? `${provider === "groq" ? "Groq" : "Google"} key configured (enter new key to replace)`
                  : provider === "groq"
                  ? "Enter your Groq API Key (gsk_...)"
                  : "Enter your Google Gemini API Key (AIzaSy...)"
              }
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              className="gemini-key-input"
            />
            <button
              type="submit"
              className="btn-connect-key"
              style={{ background: provider === "groq" ? "#ea580c" : "#2563eb" }}
            >
              Save & Activate {provider === "groq" ? "Groq" : "Google"} Key
            </button>
          </form>

          <div className="gemini-key-hint">
            <span>ℹ️</span>
            {provider === "groq" ? (
              <span>
                Get a free key from{" "}
                <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer">
                  Groq Console
                </a>
                . You can also configure it on the backend by setting <code>GROQ_API_KEY</code> in the <code>.env</code> file.
              </span>
            ) : (
              <span>
                Get a free key from{" "}
                <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer">
                  Google AI Studio
                </a>
                . You can also configure it on the backend by setting <code>GEMINI_API_KEY</code> in the <code>.env</code> file.
              </span>
            )}
          </div>
        </div>
      )}

      {/* ── Prompt Suggestions ── */}
      <div className="ai-prompt-chips">
        <span className="chips-label">Frequently Asked:</span>
        {SUGGESTED_QUERIES.map((q, idx) => (
          <button
            key={idx}
            onClick={() => handleSend(q)}
            className="chip-btn"
          >
            {q}
          </button>
        ))}
      </div>

      {/* ── Chat Messages Stream ── */}
      <div className="ai-messages-box glass">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`message-row ${m.role === "user" ? "user-row" : "bot-row"}`}
          >
            <div className={`message-bubble ${m.role === "user" ? "user-bubble" : "bot-bubble"}`}>
              <div className="bubble-header">
                <span className="bubble-role">{m.role === "user" ? "You" : "LegalLens AI"}</span>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  {m.model && (
                    <span
                      className="bot-model-pill"
                      style={{
                        background: m.model.includes("Groq") ? "#fff7ed" : "#eff6ff",
                        color: m.model.includes("Groq") ? "#c2410c" : "#2563eb",
                      }}
                    >
                      {m.model}
                    </span>
                  )}
                  <span className="bubble-time">{m.time}</span>
                </div>
              </div>
              <div className="bubble-content">
                <MarkdownRenderer content={m.text} />
              </div>
            </div>
          </div>
        ))}
        {loading && (
          <div className="message-row bot-row">
            <div className="message-bubble bot-bubble typing-bubble">
              <span
                className="typing-dot"
                style={{ background: provider === "groq" ? "#ea580c" : "#2563eb" }}
              ></span>
              <span
                className="typing-dot"
                style={{ background: provider === "groq" ? "#ea580c" : "#2563eb" }}
              ></span>
              <span
                className="typing-dot"
                style={{ background: provider === "groq" ? "#ea580c" : "#2563eb" }}
              ></span>
              <span style={{ marginLeft: 8, fontSize: "0.85rem", color: "#64748b" }}>
                {provider === "groq"
                  ? "Groq Llama-3.3 analyzing legal doctrine & redlines..."
                  : "Google Gemini analyzing legal doctrine & statutory principles..."}
              </span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* ── Chat Input ── */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="ai-input-form glass"
      >
        <input
          type="text"
          placeholder={`Ask a question about a clause, risk factor, or redline (${provider === "groq" ? "Groq" : "Google Gemini"})...`}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="ai-chat-input"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          className="btn-ai-send"
          style={{ background: provider === "groq" ? "#ea580c" : "#2563eb" }}
        >
          <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3" />
          </svg>
          Send
        </button>
      </form>
    </div>
  );
}
