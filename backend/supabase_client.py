"""
LegalLens Supabase Backend Client
Provides optional cloud persistence and vector storage queries using Supabase & pgvector.
"""

import os
from typing import Any, Dict, List, Optional

SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", os.getenv("SUPABASE_ANON_KEY", ""))

_client = None

def get_supabase_client():
    """
    Returns an initialized Supabase client instance or None if unconfigured / uninstalled.
    """
    global _client
    if _client is not None:
        return _client

    if not SUPABASE_URL or not SUPABASE_KEY:
        return None

    try:
        from supabase import create_client, Client
        _client = create_client(SUPABASE_URL, SUPABASE_KEY)
        return _client
    except ImportError:
        print("[Supabase Notice] 'supabase' package is not installed. Run: pip install supabase")
        return None
    except Exception as e:
        print(f"[Supabase Notice] Failed to initialize Supabase client: {e}")
        return None


def is_supabase_available() -> bool:
    """Checks whether the Supabase client is connected and active."""
    return get_supabase_client() is not None


def save_contract_analysis(
    user_id: str,
    filename: str,
    analysis_data: Dict[str, Any],
    storage_path: Optional[str] = None
) -> Optional[Dict[str, Any]]:
    """
    Inserts a completed contract analysis record into the 'contracts' table.
    """
    client = get_supabase_client()
    if not client:
        return None

    record = {
        "user_id": user_id,
        "filename": filename,
        "storage_path": storage_path,
        "overall_score": analysis_data.get("overall_score", 0),
        "risk_label": analysis_data.get("risk_label", "Unknown"),
        "high_risk_count": analysis_data.get("high_risk_count", 0),
        "warning_count": analysis_data.get("warning_count", 0),
        "traps_count": len(analysis_data.get("trap_chains", [])),
        "analysis_data": analysis_data,
    }

    try:
        res = client.table("contracts").insert(record).execute()
        return res.data[0] if res.data else None
    except Exception as e:
        print(f"[Supabase Error] Failed to save contract: {e}")
        return None


def query_clauses_by_similarity(
    query_embedding: List[float],
    threshold: float = 0.3,
    limit: int = 10,
    user_id: Optional[str] = None
) -> List[Dict[str, Any]]:
    """
    Performs pgvector cosine similarity search on the 'clauses' table using the search_clauses RPC function.
    """
    client = get_supabase_client()
    if not client:
        return []

    try:
        params = {
            "query_embedding": query_embedding,
            "match_threshold": threshold,
            "match_count": limit,
            "filter_user_id": user_id,
        }
        res = client.rpc("search_clauses", params).execute()
        return res.data or []
    except Exception as e:
        print(f"[Supabase Error] Vector query failed: {e}")
        return []
