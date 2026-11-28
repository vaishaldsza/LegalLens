"""
LegalLens Gemini AI Service
Provides generative legal contract consultation powered by Google Gemini API.
"""

import os
from typing import Dict, List, Optional

LEGAL_AI_SYSTEM_INSTRUCTION = """You are LegalLens AI, a specialized Senior Legal AI Consultant and Commercial Contract Specialist.
Your mission is to provide clear, rigorous, and actionable legal intelligence to users reviewing commercial contracts, leases, employment agreements, terms of service, and contractual risk vectors.

Core Competencies:
1. Clause Analysis: Explain complex legal language and terminology in accessible, plain-English terms.
2. Risk Identification: Flag predatory clauses, trap chains, and risk markers across key dimensions:
   - Auto-Renewal (notice windows, roll-over penalties, perpetual rollover)
   - Termination (unilateral convenience termination, restrictive cure periods, survival clauses)
   - Liability & Indemnity (uncapped liability, broad unilateral indemnities, disclaimers of consequential loss)
   - Penalty & Liquidated Damages (disproportionate default charges, enforceability under governing contract law)
   - Lock-In & Exclusivity (restrictive non-competes, exclusivity covenants, minimum spend commitments)
3. Negotiation Strategies: Provide practical redlines, counter-proposals, and compromise wording.
4. Statutory Grounding: Cite governing contract law principles where relevant (such as Indian Contract Act 1872 Sections 27, 73, 74, or common law commercial standards).

Response Format:
- Use structured GitHub-style Markdown with clear headers, bullet points, and code/quote blocks for redlines.
- Be concise, objective, and legally thorough.
- Conclude with a brief reminder that your analysis provides semantic and exploratory legal intelligence and does not replace formal legal counsel.
"""

CANDIDATE_MODELS = [
    "gemini-3.5-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.8-flash",
    "gemini-2.5-flash",
]


def resolve_gemini_api_key(provided_key: Optional[str] = None, header_key: Optional[str] = None) -> Optional[str]:
    """Resolves the Gemini API key from parameters, headers, or environment variables."""
    if provided_key and provided_key.strip():
        return provided_key.strip()
    if header_key and header_key.strip():
        return header_key.strip()
    env_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
    if env_key and env_key.strip():
        return env_key.strip()
    return None


def ask_legal_gemini(
    message: str,
    history: Optional[List[Dict[str, str]]] = None,
    api_key: Optional[str] = None,
    model_name: Optional[str] = None,
    contract_context: Optional[str] = None,
) -> Dict[str, str]:
    """
    Calls the Gemini API to answer legal contract queries.
    Uses google.genai with automated model fallbacks.
    """
    key = resolve_gemini_api_key(api_key)
    if not key:
        raise ValueError(
            "GEMINI_API_KEY_REQUIRED: No Gemini API key provided. "
            "Please configure your Gemini API key in the Legal AI settings or set GEMINI_API_KEY in the .env file."
        )

    # Format conversation context
    contents = []

    # Inject optional contract context
    if contract_context and contract_context.strip():
        contents.append({
            "role": "user",
            "parts": [{"text": f"--- ACTIVE CONTRACT CONTEXT ---\n{contract_context.strip()}\n--- END CONTEXT ---"}]
        })
        contents.append({
            "role": "model",
            "parts": [{"text": "Understood. I have reviewed the active contract context and will ground my legal advice on these clauses."}]
        })

    # Append chat history
    if history:
        for item in history:
            role = "user" if item.get("role") in ["user", "human"] else "model"
            text = item.get("text") or item.get("content") or ""
            if text:
                contents.append({"role": role, "parts": [{"text": text}]})

    # Append current message
    contents.append({"role": "user", "parts": [{"text": message}]})

    models_to_try = [model_name] if model_name else []
    models_to_try.extend([m for m in CANDIDATE_MODELS if m not in models_to_try])

    last_error = None

    # Primary method: google.genai
    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=key)

        for m in models_to_try:
            try:
                response = client.models.generate_content(
                    model=m,
                    contents=contents,
                    config=types.GenerateContentConfig(
                        system_instruction=LEGAL_AI_SYSTEM_INSTRUCTION,
                        temperature=0.3,
                        max_output_tokens=2048,
                    ),
                )
                if response and response.text:
                    return {
                        "reply": response.text,
                        "model": m,
                    }
            except Exception as e:
                last_error = e
                # Continue to next model on model-specific error
                continue
    except ImportError:
        pass

    # Fallback method: google.generativeai
    try:
        import google.generativeai as legacy_genai

        legacy_genai.configure(api_key=key)
        for m in models_to_try:
            try:
                model = legacy_genai.GenerativeModel(
                    model_name=m,
                    system_instruction=LEGAL_AI_SYSTEM_INSTRUCTION,
                )
                # Convert history for legacy format
                chat_history = []
                for c in contents[:-1]:
                    chat_history.append({
                        "role": c["role"],
                        "parts": [p["text"] for p in c["parts"]],
                    })
                chat = model.start_chat(history=chat_history)
                resp = chat.send_message(message)
                if resp and resp.text:
                    return {
                        "reply": resp.text,
                        "model": m,
                    }
            except Exception as e:
                last_error = e
                continue
    except Exception as e:
        last_error = e

    raise RuntimeError(
        f"Failed to generate response from Gemini API: {str(last_error) if last_error else 'Unknown error'}"
    )
