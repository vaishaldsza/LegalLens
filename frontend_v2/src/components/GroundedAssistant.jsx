import React, { useState, useRef, useEffect } from "react";
import { askGroundedKnowledge } from "../api";

const PRESET_GROUNDED_QUESTIONS = [
  "What are the exact conditions and notice required to terminate this agreement?",
  "Is there any uncapped liability or broad indemnification carve-out?",
  "What are the liquidated damages or financial penalties for delay or default?",
  "Does the contract automatically renew, and what is the non-renewal notice window?",
  "What non-compete or exclusivity restrictions apply after termination?",
];

export default function GroundedAssistant({ clauses = [], onSelectClause }) {
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState([
    {
      id: "init",
      role: "assistant",
      text: "Hello! I am your Evidence-Based Legal Assistant. Ask me anything about this contract. Every answer I provide is strictly grounded in the document text and cited with exact [Clause #X, Page Y] references. I will never hallucinate or invent terms.",
      citations: [],
    },
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState("google");
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleSend = async (questionText) => {
    const q = (questionText || query).trim();
    if (!q || isLoading) return;

    const userMsg = {
      id: "u_" + Date.now(),
      role: "user",
      text: q,
    };
    setMessages((prev) => [...prev, userMsg]);
    setQuery("");
    setIsLoading(true);

    try {
      const res = await askGroundedKnowledge({
        query: q,
        clauses,
        provider: selectedProvider,
      });

      const aiMsg = {
        id: "a_" + Date.now(),
        role: "assistant",
        text: res.reply || "No response received.",
        citations: res.citations || [],
        model: res.model,
        retrievedClauses: res.retrieved_clauses || [],
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: "err_" + Date.now(),
          role: "assistant",
          isError: true,
          text: `Error generating grounded answer: ${err.message}. Please verify backend connection.`,
          citations: [],
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="grounded-assistant-card glass">
      <div className="assistant-header">
        <div className="header-left">
          <div className="assistant-avatar">⚖️</div>
          <div>
            <h3>Evidence-Based Contract AI Assistant</h3>
            <p className="assistant-sub">
              Strictly grounded in document clauses · Mandatory [Clause #, Page #] citations · Zero hallucination
            </p>
          </div>
        </div>

        <div className="provider-toggle">
          <label>AI Engine:</label>
          <select
            value={selectedProvider}
            onChange={(e) => setSelectedProvider(e.target.value)}
            className="provider-select"
          >
            <option value="google">Google Gemini 3.5</option>
            <option value="groq">Groq (Llama / GPT)</option>
          </select>
        </div>
      </div>

      {/* Preset Questions Chips */}
      <div className="preset-questions-bar">
        <span className="preset-label">Suggested Inquiries:</span>
        <div className="preset-chips-scroll">
          {PRESET_GROUNDED_QUESTIONS.map((pq, idx) => (
            <button
              key={idx}
              type="button"
              className="preset-chip"
              onClick={() => handleSend(pq)}
              disabled={isLoading}
            >
              {pq}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Messages Log */}
      <div className="assistant-messages-container">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`assistant-msg-bubble ${m.role === "user" ? "user-bubble" : "ai-bubble"} ${
              m.isError ? "error-bubble" : ""
            }`}
          >
            <div className="msg-avatar-tag">
              {m.role === "user" ? "You" : "LegalLens Evidence AI"}
              {m.model && <span className="msg-model-tag">({m.model})</span>}
            </div>

            <div className="msg-content-text">
              {m.text.split("\n").map((line, lIdx) => (
                <p key={lIdx}>{line}</p>
              ))}
            </div>

            {/* Clickable Grounded Citations Badges */}
            {m.citations && m.citations.length > 0 && (
              <div className="msg-citations-footer">
                <span className="citations-label">📎 Verified Citations (Click to inspect source):</span>
                <div className="citations-chips-wrap">
                  {m.citations.map((cit, cIdx) => (
                    <button
                      key={cIdx}
                      type="button"
                      className="citation-pill"
                      onClick={() => onSelectClause && onSelectClause(cit.clause_index)}
                      title={`Inspect Clause #${cit.clause_index} (Page ${cit.page})`}
                    >
                      <span className="cit-icon">📄</span>
                      <strong>Clause #{cit.clause_index}</strong>
                      <span className="cit-page">Page {cit.page}</span>
                      <span className="cit-check">✓</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}

        {isLoading && (
          <div className="assistant-msg-bubble ai-bubble loading-bubble">
            <div className="typing-indicator">
              <span className="dot" />
              <span className="dot" />
              <span className="dot" />
            </div>
            <span className="loading-text">
              Retrieving document clauses & validating evidential grounding...
            </span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Query Input Box */}
      <div className="assistant-input-box">
        <textarea
          rows={2}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder="Ask any question about this contract (e.g. 'Who pays penalties for late delivery and how much?')..."
          className="assistant-textarea"
        />
        <button
          type="button"
          onClick={() => handleSend()}
          disabled={!query.trim() || isLoading}
          className="btn-send-grounded"
        >
          {isLoading ? "Analyzing..." : "Ask AI →"}
        </button>
      </div>
    </div>
  );
}
