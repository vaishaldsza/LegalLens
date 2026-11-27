import React, { useState } from "react";

const INITIAL_TRENDS = [
  {
    id: "trend_1",
    title: "Unilateral Automatic Price Escalation",
    category: "Financial / Pricing",
    industry: "Enterprise SaaS",
    frequency: "78%",
    trend: "Spiking",
    trendColor: "#ef4444",
    trendBg: "#fef2f2",
    snippet:
      "Upon each annual Renewal Term, the subscription fee payable by Customer shall automatically increase by up to fifteen percent (15%) over the prior year's rate without requiring prior written notice.",
    insight:
      "Predatory escalation clause that compounds costs exponentially over multi-year deployments without notice. Standard market practice caps increases to CPI (Consumer Price Index) or 3–5%.",
    rebuttal:
      "Annual price increases shall be capped at the lower of 3% or the annual percentage increase in the Consumer Price Index (CPI), and require at least 60 days' prior written notice.",
    helpfulCount: 142,
  },
  {
    id: "trend_2",
    title: "90-Day Certified Mail Non-Renewal Requirement",
    category: "Auto-Renewal Trap",
    industry: "Commercial Real Estate & Coworking",
    frequency: "64%",
    trend: "Spiking",
    trendColor: "#ef4444",
    trendBg: "#fef2f2",
    snippet:
      "Notice of cancellation of automatic renewal must be delivered exclusively by physical registered post to the Licensor's registered address no less than 90 days prior to the expiration of the Initial Term.",
    insight:
      "Drafted intentionally to cause unintentional rollover. Tenants often email cancellation notice 30 days prior, only to discover the contract automatically rolled over for another 12-month lease.",
    rebuttal:
      "Notice of non-renewal may be effectively delivered via email to the primary account manager at least 30 days prior to the term expiration.",
    helpfulCount: 98,
  },
  {
    id: "trend_3",
    title: "Blanket Consequential Damages Indemnity",
    category: "Liability Shift",
    industry: "Consulting & Professional Services",
    frequency: "51%",
    trend: "Constant",
    trendColor: "#2563eb",
    trendBg: "#eff6ff",
    snippet:
      "Vendor shall defend, indemnify and hold harmless Client against any and all claims, indirect damages, loss of business profits, or reputational injury arising out of or related to this Agreement.",
    insight:
      "Shifts consequential and punitive damages onto the service provider without requiring proof of gross negligence or intentional fraud.",
    rebuttal:
      "Mutual exclusion of indirect, special, and consequential damages, with total liability capped at total fees paid in the preceding 12 months.",
    helpfulCount: 76,
  },
  {
    id: "trend_4",
    title: "Unenforceable Post-Termination Non-Solicit / Non-Compete",
    category: "Restraint of Trade",
    industry: "IT Staffing & Employment",
    frequency: "42%",
    trend: "Declining",
    trendColor: "#10b981",
    trendBg: "#ecfdf5",
    snippet:
      "For a period of twenty-four (24) months following termination of engagement, Consultant shall not directly or indirectly engage in or render services to any entity in the same sector within India.",
    insight:
      "Direct violation of Section 27 of the Indian Contract Act 1872. Indian courts consistently rule post-employment non-compete covenants completely void.",
    rebuttal:
      "Post-employment restrictions strike entirely; replace with reasonable 12-month nondisclosure of confidential trade secrets.",
    helpfulCount: 119,
  },
];

export default function CommunityPage({ onNavigate }) {
  const [trends, setTrends] = useState(INITIAL_TRENDS);
  const [filter, setFilter] = useState("all");
  const [playbookAlert, setPlaybookAlert] = useState("");

  const handleUpvote = (id) => {
    setTrends((prev) =>
      prev.map((t) => (t.id === id ? { ...t, helpfulCount: t.helpfulCount + 1 } : t))
    );
  };

  const handleAddToPlaybook = (title) => {
    setPlaybookAlert(`Added "${title}" to your active negotiation playbook!`);
    setTimeout(() => setPlaybookAlert(""), 3500);
  };

  const filteredTrends = trends.filter((t) => {
    if (filter === "all") return true;
    if (filter === "spiking") return t.trend === "Spiking";
    if (filter === "constant") return t.trend === "Constant";
    if (filter === "declining") return t.trend === "Declining";
    return true;
  });

  return (
    <div className="community-page-container">
      {/* ── Top Header ── */}
      <div className="community-header-row">
        <div>
          <div className="community-badge">
            <span>🌐</span> Crowd-Sourced Risk Intelligence
          </div>
          <h1 className="community-title">Community Crowd Intel Hub</h1>
          <p className="community-subtitle">
            Anonymized contract trends, emerging predatory drafting patterns, and peer-verified negotiation rebuttals.
          </p>
        </div>
      </div>

      {playbookAlert && (
        <div className="playbook-alert glass animate-fade-in">
          <span>✅</span>
          <span>{playbookAlert}</span>
        </div>
      )}

      {/* ── Filter Bar ── */}
      <div className="community-filters-bar glass">
        <span className="filter-title">Trend Patterns:</span>
        <button
          onClick={() => setFilter("all")}
          className={`c-filter-btn ${filter === "all" ? "active" : ""}`}
        >
          All Trends ({trends.length})
        </button>
        <button
          onClick={() => setFilter("spiking")}
          className={`c-filter-btn ${filter === "spiking" ? "active" : ""}`}
        >
          🔥 Spiking Risky Terms
        </button>
        <button
          onClick={() => setFilter("constant")}
          className={`c-filter-btn ${filter === "constant" ? "active" : ""}`}
        >
          ⚖️ Constant Market Terms
        </button>
        <button
          onClick={() => setFilter("declining")}
          className={`c-filter-btn ${filter === "declining" ? "active" : ""}`}
        >
          📉 Declining Provisions
        </button>
      </div>

      {/* ── Trend Cards ── */}
      <div className="community-cards-list">
        {filteredTrends.map((t) => (
          <div key={t.id} className="trend-card glass">
            <div className="trend-top-bar">
              <div className="trend-meta">
                <span className="trend-industry-pill">{t.industry}</span>
                <span className="trend-cat-pill">{t.category}</span>
                <span
                  className="trend-status-pill"
                  style={{ color: t.trendColor, backgroundColor: t.trendBg }}
                >
                  {t.trend === "Spiking" ? "🔥" : t.trend === "Constant" ? "⚖️" : "📉"} {t.trend}
                </span>
              </div>
              <div className="trend-freq-badge">
                Found in <strong>{t.frequency}</strong> of audits
              </div>
            </div>

            <h3 className="trend-title">{t.title}</h3>

            <div className="clause-snippet-quote">
              <div className="quote-icon">“</div>
              <p>{t.snippet}</p>
            </div>

            <div className="trend-insight-box">
              <div className="insight-header">
                <span>💡</span> <strong>AI Contract Intelligence Insight:</strong>
              </div>
              <p>{t.insight}</p>
            </div>

            <div className="trend-rebuttal-box">
              <div className="rebuttal-header">
                <span>🛡️</span> <strong>Recommended Negotiation Rebuttal:</strong>
              </div>
              <p>{t.rebuttal}</p>
            </div>

            <div className="trend-card-actions">
              <button
                type="button"
                onClick={() => handleUpvote(t.id)}
                className="btn-helpful"
              >
                👍 Helpful ({t.helpfulCount})
              </button>
              <button
                type="button"
                onClick={() => handleAddToPlaybook(t.title)}
                className="btn-playbook-add"
              >
                + Add to Playbook
              </button>
              <button
                type="button"
                onClick={() => onNavigate("explore")}
                className="btn-test-vector"
              >
                Test in Vector Explorer →
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
