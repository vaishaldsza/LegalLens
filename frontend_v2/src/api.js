export const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:8000";

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
  return res.json();
}

export const fetchHealth = () => request("/api/health");
export const fetchRisks = () => request("/api/risks");
export const fetchMap = (method = "pca") => request(`/api/map?method=${method}`);
export const fetchSearch = (body) => request("/api/search", { method: "POST", body: JSON.stringify(body) });
export const fetchEval = () => request("/api/eval");
export const fetchFaithfulness = () => request("/api/faithfulness");
