import React, { useState, useRef, useEffect } from "react";

const SUGGESTED_QUERIES = [
  "What are the risks of an auto-renewal clause with 30-day notice?",
  "Is a post-employment non-compete clause enforceable under Indian law?",
  "Explain the difference between mutual indemnification and uncapped liability.",
  "How does Section 74 of the Indian Contract Act treat liquidated damages?",
];

const PRELOADED_RESPONSES = {
  "auto-renewal": `### Auto-Renewal Clause Analysis
**Key Risk:** "Silent" contract extensions that lock a party into an additional term (typically 1 to 3 years) if cancellation is not served within a rigid window.

**Critical Trap Checklist:**
1. **Notice Method:** Does it mandate registered post / certified mail, or is email sufficient?
2. **Cancellation Window:** Notice required 60–90 days *before* the renewal date. If missed by 1 day, the contract rolls over automatically.
3. **Price Escalation:** Watch for clauses that state renewal rates increase by 10–15% automatically upon renewal.

**Recommended Negotiation Redline:**
> *"Either party may terminate this Agreement at the conclusion of the Initial Term by providing at least thirty (30) days' written notice via email. In the absence of an affirmative written agreement to renew, this Agreement shall convert to a month-to-month basis."*`,

  "non-compete": `### Enforceability of Non-Compete Clauses in India
**Statutory Reference:** **Section 27 of the Indian Contract Act, 1872** states that any agreement restraining anyone from exercising a lawful profession, trade, or business of any kind is **void to that extent**.

**Key Legal Principles:**
1. **During Employment:** Restraints during the subsistence of an employment agreement are generally valid and enforceable.
2. **Post-Termination:** Restraints restricting employment *after* termination are almost universally held **void and unenforceable** by Indian courts (*Niranjan Shankar Golikari v. Century Spg. & Mfg. Co.*, *Percept D'Mark v. Zaheer Khan*).
3. **Confidentiality vs. Restraint:** While non-competes are void post-termination, nondisclosure of trade secrets and proprietary data remains fully enforceable under common law.`,

  "liability": `### Mutual Indemnification vs. Uncapped Liability
**Core Distinction:**
- **Cap on Liability:** Limits the total monetary damages either party can recover (e.g., capped at 12 months' fees paid under the contract).
- **Uncapped Liability:** Exposes a party to unlimited financial recovery, potentially bankrupting vendors if consequential or indirect damages are claimed.

**Watch out for:**
- Unilateral carve-outs where the vendor's liability is capped at \$500, but the client's indemnification obligation has no ceiling.
- Blanket indemnification for "any and all losses, costs, or claims" without requiring negligence or willful misconduct.`,

  "liquidated": `### Liquidated Damages vs. Penalties (Section 74 ICA)
Under Section 74 of the **Indian Contract Act, 1872**:
1. Indian law does not draw a strict distinction between liquidated damages and penalties like English common law.
2. **Reasonable Compensation:** The court will only award *reasonable compensation* not exceeding the amount named, and the plaintiff must prove that actual loss was suffered (*Fateh Chand v. Balkishan Dass*, *Kailash Nath Associates v. DDA*).
3. If an agreement stipulates an exorbitant fee unrelated to real anticipated loss, courts will treat it as in terrorem (penalty) and refuse to enforce the full amount.`,
};

export default function LegalAIPage() {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Hello! I am your Legal Lense AI consultant. I can explain contractual clauses, evaluate predatory risk vectors, and suggest negotiation redlines under commercial standards and the Indian Contract Act. What would you like to explore?",
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleSend = (textToSend = input) => {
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

    setTimeout(() => {
      const lower = query.toLowerCase();
      let replyText = "";

      if (lower.includes("renew") || lower.includes("auto")) {
        replyText = PRELOADED_RESPONSES["auto-renewal"];
      } else if (lower.includes("compete") || lower.includes("restraint") || lower.includes("section 27")) {
        replyText = PRELOADED_RESPONSES["non-compete"];
      } else if (lower.includes("liab") || lower.includes("indemn")) {
        replyText = PRELOADED_RESPONSES["liability"];
      } else if (lower.includes("liquidat") || lower.includes("damages") || lower.includes("section 74") || lower.includes("penalty")) {
        replyText = PRELOADED_RESPONSES["liquidated"];
      } else {
        replyText = `### Legal Analysis for: "${query}"

**Key Legal Considerations:**
1. **Contractual Ambiguity:** If this term is phrased ambiguously, courts apply the *contra proferentem* rule (construing ambiguity against the party that drafted the contract).
2. **Mutual Protection:** Ensure that all obligations, cure periods, and indemnities are reciprocal rather than one-sided.
3. **Governing Law & Forum:** Verify that the dispute resolution forum matches your location to avoid costly multi-jurisdiction litigation.

**Suggested Next Step:**
You can also steer the query in the **Risk Explorer** tab to identify similar clauses across our 22,954 test corpus.`;
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: replyText,
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
      setLoading(false);
    }, 700);
  };

  return (
    <div className="legal-ai-container">
      {/* ── Top Header ── */}
      <div className="ai-chat-header glass">
        <div className="ai-brand-info">
          <div className="ai-avatar-badge">🤖</div>
          <div>
            <h2>Legal Lense AI Consultant</h2>
            <p>Grounded legal intelligence, clause explanations, and statutory references</p>
          </div>
        </div>
        <button
          onClick={() =>
            setMessages([
              {
                role: "assistant",
                text: "Chat cleared. What contractual question can I help you investigate?",
                time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
              },
            ])
          }
          className="btn-clear-chat"
        >
          Clear Chat
        </button>
      </div>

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
                <span className="bubble-role">{m.role === "user" ? "You" : "LegalEase AI"}</span>
                <span className="bubble-time">{m.time}</span>
              </div>
              <div className="bubble-content" style={{ whiteSpace: "pre-wrap" }}>
                {m.text}
              </div>
            </div>
          </div>
        ))}
        {loading && (
          <div className="message-row bot-row">
            <div className="message-bubble bot-bubble typing-bubble">
              <span className="typing-dot"></span>
              <span className="typing-dot"></span>
              <span className="typing-dot"></span>
              <span style={{ marginLeft: 8, fontSize: "0.85rem", color: "#64748b" }}>Analyzing legal doctrine...</span>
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
          placeholder="Ask a question about a clause, risk factor, or legal doctrine..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="ai-chat-input"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          className="btn-ai-send"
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
