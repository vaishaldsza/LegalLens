"""
LegalLens Groq AI Service
Provides generative legal contract consultation powered by Groq API
utilizing ultra-fast Llama-3.3-70b and specialized legal prompting.
"""

import os
from typing import Dict, List, Optional

LEGAL_AI_SYSTEM_INSTRUCTION = """You are LegalLens AI, a specialized Senior Legal AI Consultant and Commercial Contract Specialist powered by Groq.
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
    "openai/gpt-oss-20b",
    "openai/gpt-oss-120b",
    "qwen/qwen3.8-27b",
    "llama-3.3-70b-versatile",
]


def resolve_groq_api_key(provided_key: Optional[str] = None, header_key: Optional[str] = None) -> Optional[str]:
    """Resolves the Groq API key from parameters, headers, or environment variables."""
    if provided_key and provided_key.strip():
        return provided_key.strip()
    if header_key and header_key.strip():
        return header_key.strip()
    env_key = os.getenv("GROQ_API_KEY")
    if env_key and env_key.strip():
        return env_key.strip()
    return None


def ask_legal_groq(
    message: str,
    history: Optional[List[Dict[str, str]]] = None,
    api_key: Optional[str] = None,
    model_name: Optional[str] = None,
    contract_context: Optional[str] = None,
) -> Dict[str, str]:
    """
    Calls the Groq API to answer legal contract queries.
    Uses official groq Python client with automated model fallbacks.
    """
    key = resolve_groq_api_key(api_key)
    if not key:
        raise ValueError(
            "GROQ_API_KEY_REQUIRED: No Groq API key provided. "
            "Please configure your Groq API key in the Legal AI settings or set GROQ_API_KEY in the .env file."
        )

    from groq import Groq

    client = Groq(api_key=key)

    # Format messages array
    messages = [
        {"role": "system", "content": LEGAL_AI_SYSTEM_INSTRUCTION}
    ]

    # Inject optional contract context
    if contract_context and contract_context.strip():
        messages.append({
            "role": "user",
            "content": f"--- ACTIVE CONTRACT CONTEXT ---\n{contract_context.strip()}\n--- END CONTEXT ---"
        })
        messages.append({
            "role": "assistant",
            "content": "Understood. I have reviewed the active contract context and will ground my legal advice on these clauses."
        })

    # Append chat history
    if history:
        for item in history:
            role = "user" if item.get("role") in ["user", "human"] else "assistant"
            content = item.get("text") or item.get("content") or ""
            if content:
                messages.append({"role": role, "content": content})

    # Append current message
    messages.append({"role": "user", "content": message})

    models_to_try = [model_name] if model_name else []
    models_to_try.extend([m for m in CANDIDATE_MODELS if m not in models_to_try])

    last_error = None

    for m in models_to_try:
        try:
            chat_completion = client.chat.completions.create(
                messages=messages,
                model=m,
                temperature=0.3,
                max_tokens=2048,
            )
            if chat_completion.choices and chat_completion.choices[0].message.content:
                return {
                    "reply": chat_completion.choices[0].message.content,
                    "model": m,
                }
        except Exception as e:
            last_error = e
            # Try next model if specific model is unavailable or rate limited
            continue

    raise RuntimeError(
        f"Failed to generate response from Groq API: {str(last_error) if last_error else 'Unknown error'}"
    )
