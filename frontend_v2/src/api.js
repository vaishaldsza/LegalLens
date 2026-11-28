export const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:8000";

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    let errorDetail = `HTTP ${res.status}: ${res.statusText}`;
    try {
      const errJson = await res.json();
      if (errJson && errJson.detail) {
        errorDetail = typeof errJson.detail === "string" ? errJson.detail : JSON.stringify(errJson.detail);
      }
    } catch {}
    throw new Error(errorDetail);
  }
  return res.json();
}

export const fetchHealth = () => request("/api/health");
export const fetchRisks = () => request("/api/risks");
export const fetchMap = (method = "pca", source = "dataset") => request(`/api/map?method=${method}&source=${source}`);
export const fetchUploadedContractInfo = () => request("/api/contract/uploaded");
export const fetchSearch = (body) => request("/api/search", { method: "POST", body: JSON.stringify(body) });
export const fetchEval = () => request("/api/eval");
export const fetchFaithfulness = () => request("/api/faithfulness");

/**
 * Uploads a contract file (PDF, DOCX, TXT) via multipart/form-data
 * to the FastAPI ML intelligence engine.
 */
export const uploadContract = async (file) => {
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(`${API_BASE}/api/upload`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    let errorDetail = `HTTP ${res.status}: ${res.statusText}`;
    let isScannedNoOcr = false;
    try {
      const errJson = await res.json();
      if (errJson?.detail) {
        if (typeof errJson.detail === "object" && errJson.detail.error_type === "SCANNED_PDF_NO_OCR") {
          isScannedNoOcr = true;
          errorDetail = errJson.detail.message;
        } else {
          errorDetail = typeof errJson.detail === "string" ? errJson.detail : JSON.stringify(errJson.detail);
        }
      }
    } catch {}
    const err = new Error(errorDetail);
    err.isScannedNoOcr = isScannedNoOcr;
    err.status = res.status;
    throw err;
  }

  return res.json();
};

/**
 * Checks Legal AI service status and whether an API key is configured.
 */
export const fetchLegalAIStatus = (apiKey = "", provider = "google") => {
  const params = new URLSearchParams();
  if (apiKey) params.append("api_key", apiKey);
  if (provider) params.append("provider", provider);
  const q = params.toString() ? `?${params.toString()}` : "";
  return request(`/api/legal-ai/status${q}`);
};

/**
 * Sends a query to the Legal AI Consultant.
 * Supports both Google Gemini API (default) and Groq API.
 */
export const chatLegalAI = async ({
  message,
  history = [],
  apiKey = null,
  provider = "google",
  model = null,
  contractContext = null,
}) => {
  const headers = { "Content-Type": "application/json" };
  if (apiKey) {
    if (provider === "groq") {
      headers["X-Groq-Api-Key"] = apiKey;
    } else {
      headers["X-Gemini-Api-Key"] = apiKey;
    }
  }

  const res = await fetch(`${API_BASE}/api/legal-ai/chat`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      message,
      history,
      api_key: apiKey,
      provider,
      model,
      contract_context: contractContext,
    }),
  });

  if (!res.ok) {
    let errorDetail = `HTTP ${res.status}: ${res.statusText}`;
    let isKeyRequired = false;
    try {
      const errJson = await res.json();
      if (errJson?.detail) {
        if (
          typeof errJson.detail === "object" &&
          (errJson.detail.error_type === "GEMINI_API_KEY_REQUIRED" ||
            errJson.detail.error_type === "GROQ_API_KEY_REQUIRED")
        ) {
          isKeyRequired = true;
          errorDetail = errJson.detail.message;
        } else {
          errorDetail = typeof errJson.detail === "string" ? errJson.detail : JSON.stringify(errJson.detail);
        }
      }
    } catch {}
    const err = new Error(errorDetail);
    err.isKeyRequired = isKeyRequired;
    err.status = res.status;
    throw err;
  }

  return res.json();
};

/**
 * Sends an evidence-grounded query to the LegalLens Knowledge Assistant.
 * Answers strictly reference the original clause and page number.
 */
export const askGroundedKnowledge = async ({
  query,
  clauses = [],
  apiKey = null,
  provider = "google",
  model = null,
}) => {
  const headers = { "Content-Type": "application/json" };
  if (apiKey) {
    if (provider === "groq") {
      headers["X-Groq-Api-Key"] = apiKey;
    } else {
      headers["X-Gemini-Api-Key"] = apiKey;
    }
  }

  const res = await fetch(`${API_BASE}/api/knowledge/ask`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      query,
      clauses,
      api_key: apiKey,
      provider,
      model,
    }),
  });

  if (!res.ok) {
    let errorDetail = `HTTP ${res.status}: ${res.statusText}`;
    try {
      const errJson = await res.json();
      if (errJson?.detail) {
        errorDetail = typeof errJson.detail === "string" ? errJson.detail : JSON.stringify(errJson.detail);
      }
    } catch {}
    throw new Error(errorDetail);
  }

  return res.json();
};

/**
 * Computes rapid internalization evaluation metrics comparing
 * Raw Document vs Conventional AI Summary vs LegalLens.
 */
export const fetchKnowledgeEvaluation = async ({
  clauses = [],
  obligations = [],
  relationships = {},
}) => {
  return request("/api/knowledge/evaluate", {
    method: "POST",
    body: JSON.stringify({
      clauses,
      obligations,
      relationships,
    }),
  });
};

/**
 * Submits an empirical user study trial with auto-graded comprehension,
 * decision quality score, exact timer, and NASA-TLX 6-factor assessment.
 */
export const submitStudyTrial = (data) =>
  request("/api/knowledge/study/submit", {
    method: "POST",
    body: JSON.stringify(data),
  });

/**
 * Retrieves empirical aggregations across all recorded user study trials.
 */
export const fetchStudyAggregates = () =>
  request("/api/knowledge/study/aggregates");

/**
 * Resurrect 2026 Problem Statement 6: Ambiguity Identification and Resolution APIs
 */

export const fetchAmbiguityTaxonomy = () =>
  request("/api/ambiguity/taxonomy");

export const detectAmbiguities = ({ clauses = [], parties = null }) =>
  request("/api/ambiguity/detect", {
    method: "POST",
    body: JSON.stringify({ clauses, parties }),
  });

export const clarifyAmbiguity = ({
  finding,
  selectedAnswer,
  customIntent = null,
  approvedRewriteId = null,
}) =>
  request("/api/ambiguity/clarify", {
    method: "POST",
    body: JSON.stringify({
      finding,
      selected_answer: selectedAnswer,
      custom_intent: customIntent,
      approved_rewrite_id: approvedRewriteId,
    }),
  });

export const computeRewriteDiff = ({ originalText, revisedText }) =>
  request("/api/ambiguity/rewrite-diff", {
    method: "POST",
    body: JSON.stringify({
      original_text: originalText,
      revised_text: revisedText,
    }),
  });

export const fetchCrossClauseAnalysis = ({ clauses = [], parties = null }) =>
  request("/api/ambiguity/cross-clause", {
    method: "POST",
    body: JSON.stringify({ clauses, parties }),
  });

export const fetchAmbiguityEvaluation = () =>
  request("/api/ambiguity/eval");


