import React, { useState, useEffect, useRef } from "react";
import { fetchHealth, fetchRisks, fetchMap, fetchSearch } from "./api";
import Banner from "./components/Banner";
import SteerPanel from "./components/SteerPanel";
import SemanticMap from "./components/SemanticMap";
import ResultList from "./components/ResultList";
import EvalTab from "./components/EvalTab";

export default function App() {
  const [activeTab, setActiveTab] = useState("explore");
  const [health, setHealth] = useState(null);
  const [apiError, setApiError] = useState(false);
  const [risks, setRisks] = useState([]);

  const [query, setQuery] = useState("");
  const [steer, setSteer] = useState({});
  const [method, setMethod] = useState("pca");
  const [activeSet, setActiveSet] = useState("after");

  const [mapData, setMapData] = useState(null);
  const [searchData, setSearchData] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const debounceTimer = useRef(null);

  useEffect(() => {
    fetchHealth().then((h) => { setHealth(h); setApiError(false); }).catch(() => setApiError(true));
    fetchRisks().then((r) => setRisks(r.risks || [])).catch(() => {});
  }, []);

  useEffect(() => {
    fetchMap(method).then(setMapData).catch(() => {});
  }, [method]);

  const executeSearch = (customSteer = steer, customMethod = method) => {
    if (!query.trim()) return;
    setSearchLoading(true);
    fetchSearch({ query, steer: customSteer, k: 10, method: customMethod })
      .then(setSearchData)
      .catch((err) => console.error("Search failed:", err))
      .finally(() => setSearchLoading(false));
  };

  const handleSteerChange = (riskId, val) => {
    const nextSteer = { ...steer, [riskId]: val };
    setSteer(nextSteer);
    if (query.trim()) {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      debounceTimer.current = setTimeout(() => executeSearch(nextSteer, method), 300);
    }
  };

  const handleReset = () => {
    const emptySteer = {};
    risks.forEach((r) => { emptySteer[r.id] = 0; });
    setSteer(emptySteer);
    if (query.trim()) executeSearch(emptySteer, method);
  };

  const handleMethodChange = (m) => {
    setMethod(m);
    if (query.trim() && searchData) executeSearch(steer, m);
  };

  return (
    <div className="app-container">
      <header className="top-bar">
        <div className="brand">
          <h1 className="logo">LegalLens</h1>
          <p className="tagline">Don't just search a contract. Explore the risks hidden in its meaning.</p>
        </div>
        <nav className="tabs">
          <button onClick={() => setActiveTab("explore")} className={`tab-btn ${activeTab === "explore" ? "active" : ""}`}>Explore</button>
          <button onClick={() => setActiveTab("eval")} className={`tab-btn ${activeTab === "eval" ? "active" : ""}`}>Evaluation</button>
        </nav>
      </header>

      <Banner health={health} error={apiError} />

      <main className="main-content">
        {activeTab === "explore" ? (
          <div className="explore-grid">
            <SteerPanel
              query={query} setQuery={setQuery} risks={risks} steer={steer}
              onSteerChange={handleSteerChange} onSearch={() => executeSearch(steer, method)}
              onReset={handleReset} warning={searchData?.warning} loading={searchLoading}
            />
            <SemanticMap
              mapData={mapData} searchData={searchData} method={method} onMethodChange={handleMethodChange}
              risks={risks} activeSet={activeSet} setActiveSet={setActiveSet}
            />
            <ResultList searchData={searchData} risks={risks} activeSet={activeSet} setActiveSet={setActiveSet} />
          </div>
        ) : (
          <EvalTab />
        )}
      </main>

      <footer className="fixed-footer">
        Document understanding only, not legal advice. "Risk" means the label set we trained on, not a legal judgement.
      </footer>
    </div>
  );
}
