"""
LegalLens Ambiguity Identification and Resolution Engine
Resurrect 2026 Problem Statement 6: Ambiguity Identification and Resolution

Detects and resolves 9 categories of legal contract ambiguity:
1. Lexical Ambiguity: Polysemous words and vague legal terms ("reasonable", "forthwith", "material")
2. Syntactic Ambiguity: Attachment ambiguity, misplaced modifiers, comma/series ambiguity
3. Referential Ambiguity: Unclear pronouns and antecedents ("such", "it", "the party", "they")
4. Temporal Ambiguity: Imprecise timelines and triggers ("as soon as practicable", "promptly")
5. Quantitative Ambiguity: Vague metrics and thresholds ("substantial portion", "nominal fee")
6. Obligation Ambiguity: Precatory vs mandatory modals ("best efforts", "endeavour to", "should")
7. Conditional Ambiguity: Ill-defined condition precedents, unconstrained discretion ("sole discretion")
8. Scope Ambiguity: Quantifier domain ambiguity, overlapping carve-outs ("including but not limited to")
9. Cross-Clause Ambiguity: Conflicting provisions, undefined defined terms, clashing deadlines

Includes:
- Plausible multiple interpretations with consequence analysis
- Interactive clarification engine with targeted questions and user-directed updates
- Clause rewriting with token-level diff visualization and explicit user approval workflow
- Cross-clause inconsistency and undefined terms detection
- Evidence grounding distinguishing Contract Facts, AI Interpretations, and User Clarifications
"""

import re
import difflib
from typing import Any, Dict, List, Optional, Tuple, Set


# ─────────────────────────────────────────────────────────────────────────────
# 1. Ambiguity Taxonomy Metadata & Patterns
# ─────────────────────────────────────────────────────────────────────────────

AMBIGUITY_TAXONOMY = {
    "lexical": {
        "id": "lexical",
        "name": "Lexical Ambiguity",
        "description": "Polysemous words or open-ended legal terms whose standard meaning depends entirely on context.",
        "icon": "📖",
        "color": "#3B82F6",  # Blue
    },
    "syntactic": {
        "id": "syntactic",
        "name": "Syntactic Ambiguity",
        "description": "Structural sentence ambiguity, misplaced modifiers, or punctuation creating multiple grammatical parse trees.",
        "icon": "🔀",
        "color": "#8B5CF6",  # Purple
    },
    "referential": {
        "id": "referential",
        "name": "Referential Ambiguity",
        "description": "Unclear pronouns, demonstratives, or noun phrases that could plausibly refer to two or more entities.",
        "icon": "👥",
        "color": "#EC4899",  # Pink
    },
    "temporal": {
        "id": "temporal",
        "name": "Temporal Ambiguity",
        "description": "Vague deadlines, non-deterministic duration expressions, or anchor events without defined measurement dates.",
        "icon": "⏳",
        "color": "#F59E0B",  # Amber
    },
    "quantitative": {
        "id": "quantitative",
        "name": "Quantitative Ambiguity",
        "description": "Imprecise financial thresholds, non-standard quantities, or open-ended fee formulas.",
        "icon": "🔢",
        "color": "#10B981",  # Emerald
    },
    "obligation": {
        "id": "obligation",
        "name": "Obligation Ambiguity",
        "description": "Weak or precatory modals masking binding commitments ('shall make best efforts', 'endeavour to').",
        "icon": "⚖️",
        "color": "#EF4444",  # Red
    },
    "conditional": {
        "id": "conditional",
        "name": "Conditional Ambiguity",
        "description": "Ill-defined condition precedents, circular exceptions, or unconstrained unilateral discretion.",
        "icon": "❓",
        "color": "#6366F1",  # Indigo
    },
    "scope": {
        "id": "scope",
        "name": "Scope Ambiguity",
        "description": "Quantifier domain ambiguity, distributive vs collective readings, or boundless carve-outs.",
        "icon": "🌐",
        "color": "#06B6D4",  # Cyan
    },
    "cross_clause": {
        "id": "cross_clause",
        "name": "Cross-Clause Ambiguity",
        "description": "Provisions that clash across sections, contradictory deadlines, undefined terms, or unassigned duties.",
        "icon": "🔄",
        "color": "#F97316",  # Orange
    },
}

# Detailed rule patterns for contract ambiguity detection
AMBIGUITY_PATTERNS = {
    "lexical": [
        (r"\b(reasonable\s+efforts|commercially\s+reasonable\s+efforts|best\s+efforts|reasonable\s+care|reasonable\s+manner)\b", "Vague standard of conduct", "high"),
        (r"\b(forthwith|without\s+undue\s+delay|in\s+due\s+course|seasonably)\b", "Archaic/vague temporal adverb", "medium"),
        (r"\b(material\s+breach|material\s+adverse\s+effect|materially\s+impair|material\s+respect)\b", "Undefined materiality threshold", "high"),
        (r"\b(satisfactory\s+to|satisfaction\s+of|to\s+the\s+satisfaction)\b", "Subjective satisfaction standard", "high"),
        (r"\b(customary\s+manner|ordinary\s+course\s+of\s+business|prevailing\s+standards)\b", "Undefined commercial norm", "medium"),
        (r"\b(indemnify\s+and\s+hold\s+harmless)\b", "Overlapping defensive obligations with divergent common law liability meanings", "medium"),
    ],
    "syntactic": [
        (r"\b([a-zA-Z\s]+)\s+or\s+([a-zA-Z\s]+)\s+that\s+(?:are|is|shall\s+be)\s+([a-zA-Z\s]+)", "Modifier attachment ambiguity (does trailing clause modify both nouns or only the second?)", "high"),
        (r"\bpromptly\s+upon\s+notice\s+or\s+within\s+(\d+)\s+days\b", "Alternative timing attachment ambiguity", "medium"),
        (r"\b(?:including|excluding)\s+([a-zA-Z\s,]+)\s+and\s+([a-zA-Z\s]+)\s+which\b", "Relative clause antecedent attachment ambiguity", "medium"),
        (r"\bprovided\s+that\s+neither\s+party\s+nor\s+its\s+affiliates\b", "Disjunctive negation scope ambiguity", "high"),
    ],
    "referential": [
        (r"\b(such\s+party|such\s+person|such\s+breach|such\s+event|such\s+notice)\b", "Deictic 'such' reference lacking an unambiguous immediate antecedent", "medium"),
        (r"\b(?:both\s+parties|either\s+party).+?\b(it\s+shall|they\s+shall|its\s+sole|their\s+sole)\b", "Pronoun antecedent ambiguity between multiple named contracting parties", "high"),
        (r"\b(it\s+shall|they\s+shall)\b", "Pronoun 'it/they' with ambiguous entity antecedent", "high"),
        (r"\b(the\s+former|the\s+latter)\b", "Unclear ordinals referring back across complex multiple clauses", "medium"),
        (r"\bthe\s+party\s+shall\b", "Generic 'the party' where multiple distinct contracting parties exist", "high"),
    ],
    "temporal": [
        (r"\b(as\s+soon\s+as\s+practicable|as\s+soon\s+as\s+possible|promptly|within\s+a\s+reasonable\s+time|in\s+a\s+timely\s+manner)\b", "Non-deterministic deadline without concrete calendar limit", "high"),
        (r"\b(from\s+time\s+to\s+time|periodically|regularly|intermittently)\b", "Indefinite schedule without specified reporting or compliance intervals", "medium"),
        (r"\b(?:within|after)\s+(\d+)\s+days\s+of\s+(?:delivery|receipt|completion|notice)\b(?!\s+(?:by\s+certified|in\s+writing|written))", "Floating trigger event lacking verified timestamp or delivery receipt proof", "medium"),
        (r"\b(?:effective\s+immediately\s+upon\s+discretion)\b", "Subjective unilateral trigger without notice waiting period", "high"),
    ],
    "quantitative": [
        (r"\b(substantial\s+portion|substantial\s+part|substantially\s+all)\b", "Undefined percentage/volume threshold", "high"),
        (r"\b(nominal\s+fee|customary\s+charge|reasonable\s+cost|fair\s+market\s+value|prevailing\s+rates)\b", "Open-ended pricing without benchmark index or audit rights", "high"),
        (r"\b(approximate|approximately|around|about|estimated\s+at)\s+(?:\$|\d+)", "Soft quantitative commitment with no bounded variance tolerance", "medium"),
        (r"\b(excessive\s+wear\s+and\s+tear|disproportionate\s+cost)\b", "Subjective condition standard without quantified baseline metrics", "medium"),
    ],
    "obligation": [
        (r"\b(shall\s+make\s+best\s+efforts|will\s+make\s+best\s+efforts|shall\s+endeavour|agrees\s+to\s+endeavour)\b", "Diluted duty: 'best efforts' lacks objective enforceability standard", "high"),
        (r"\b(is\s+expected\s+to|should\s+endeavour\s+to|is\s+encouraged\s+to|may\s+desire\s+to)\b", "Precatory language masquerading as contractual commitment", "high"),
        (r"\b(shall\s+use\s+(?:all\s+)?commercially\s+reasonable\s+efforts)\b", "Efforts-defense clause vulnerable to subjective compliance disputes", "medium"),
        (r"\b(agrees\s+to\s+negotiate\s+in\s+good\s+faith)\b", "Unenforceable agreement to agree in common law jurisdictions", "high"),
    ],
    "conditional": [
        (r"\b(in\s+(?:its|his|her|their)\s+sole\s+discretion|at\s+its\s+sole\s+option|in\s+its\s+absolute\s+discretion)\b", "Unchecked unilateral discretion vulnerable to covenant of good faith challenge", "high"),
        (r"\b(unless\s+impracticable|except\s+where\s+impracticable|to\s+the\s+extent\s+practicable)\b", "Subjective impossibility carve-out without objective standard", "high"),
        (r"\b(except\s+as\s+otherwise\s+provided\s+herein|subject\s+to\s+the\s+terms\s+hereof)\b", "Unreferenced circular qualification without pointing to specific overriding section", "medium"),
        (r"\b(provided\s+however\s+that|notwithstanding\s+anything\s+to\s+the\s+contrary\s+herein)\b", "Blanket override capable of nullifying preceding core covenants", "high"),
    ],
    "scope": [
        (r"\b(including\s+without\s+limitation|including\s+but\s+not\s+limited\s+to)\s+([a-zA-Z\s,]+)\b", "Ejusdem generis ambiguity: whether non-exhaustive list restricts general principle", "medium"),
        (r"\b(all\s+or\s+any|any\s+and\s+all|any\s+one\s+or\s+more)\b", "Quantifier scope ambiguity: joint vs severable application", "medium"),
        (r"\bthroughout\s+the\s+territory\b", "Undefined geographic boundary if 'Territory' is not explicitly mapped", "high"),
        (r"\ball\s+intellectual\s+property\b", "Overbroad scope encompassing pre-existing, background, and third-party IP", "high"),
    ],
}


# ─────────────────────────────────────────────────────────────────────────────
# 2. Ambiguity Detection & Multi-Interpretation Generator
# ─────────────────────────────────────────────────────────────────────────────

def generate_interpretations_and_consequences(
    amb_type: str,
    amb_span: str,
    clause_text: str,
    party_a: str = "Party A",
    party_b: str = "Party B",
) -> Tuple[List[Dict[str, Any]], Dict[str, Any], List[Dict[str, Any]]]:
    """
    Generates plausible interpretations, targeted clarification questions,
    and clearer rewritten alternatives for a specific detected ambiguity.
    """
    span_lower = amb_span.lower()

    if amb_type == "temporal":
        if any(w in span_lower for w in ["practicable", "possible", "promptly", "reasonable time", "timely"]):
            interp_a = {
                "id": "interp_a",
                "label": "Interpretation A (Accelerated / Strict)",
                "title": "Immediate Action (Within 24-48 Hours)",
                "description": f"The term '{amb_span}' requires immediate action within 24 to 48 business hours of the triggering event.",
                "favored_party": party_a,
                "risk_level": "Moderate Risk",
                "consequences": [
                    "Obligor party risks technical default if notice or compliance takes more than 2 business days.",
                    "Creates high operational pressure on support and legal teams to monitor continuous triggers.",
                ],
            }
            interp_b = {
                "id": "interp_b",
                "label": "Interpretation B (Relaxed / Commercial Norm)",
                "title": "Reasonable Commercial Window (14-30 Calendar Days)",
                "description": f"The term '{amb_span}' accommodates ordinary business cycles, allowing up to 30 days depending on convenience and resource availability.",
                "favored_party": party_b,
                "risk_level": "High Risk",
                "consequences": [
                    "Recipient party suffers prolonged delay and financial exposure without contractual recourse.",
                    "Disputes over whether a 3-week delay constitutes a material breach are expensive to litigate.",
                ],
            }
            clarification = {
                "question": f"What specific timeframe should govern the requirement to act '{amb_span}'?",
                "options": [
                    "Within two (2) business days (Strict/Expedited)",
                    "Within five (5) business days (Balanced Commercial Standard)",
                    "Within thirty (30) calendar days (Extended Window)",
                ],
                "recommended_index": 1,
                "status": "unresolved",
                "current_answer": None,
            }
            rewrites = [
                {
                    "id": "rw_objective",
                    "label": "Objective Standard (5 Business Days)",
                    "revised_text": clause_text.replace(amb_span, "within five (5) business days of the triggering event"),
                    "rationale": "Replaces vague timing with a fixed calendar measure, eliminating subjective dispute.",
                    "approval_status": "pending",
                },
                {
                    "id": "rw_strict",
                    "label": "Expedited Standard (48 Hours)",
                    "revised_text": clause_text.replace(amb_span, "within forty-eight (48) hours of becoming aware of the event"),
                    "rationale": "Ensures rapid notice and mitigation for high-stakes operational risks.",
                    "approval_status": "pending",
                },
            ]
            return [interp_a, interp_b], clarification, rewrites

    elif amb_type == "lexical":
        if "reasonable efforts" in span_lower or "best efforts" in span_lower or "commercially reasonable" in span_lower:
            interp_a = {
                "id": "interp_a",
                "label": "Interpretation A (Expenditure-Mandated)",
                "title": "Aggressive Commercial Commitment",
                "description": f"The party must expend all resources, incur overtime or extraordinary expenses, and take all non-bankrupting measures.",
                "favored_party": party_a,
                "risk_level": "High Risk",
                "consequences": [
                    "Performing party can be sued for breach if it failed to hire external contractors or spend budget.",
                    "Unpredictable cost exposure beyond projected contract margins.",
                ],
            }
            interp_b = {
                "id": "interp_b",
                "label": "Interpretation B (Prudent Business Judgment)",
                "title": "Standard Commercial Discretion",
                "description": f"The party is only required to act in accordance with its ordinary business practices, without incurring material unbudgeted costs.",
                "favored_party": party_b,
                "risk_level": "Moderate Risk",
                "consequences": [
                    "Counterparty may receive no proactive performance if performing party claims financial hardship.",
                    "Subject to vague evidentiary battles in court over industry benchmarks.",
                ],
            }
            clarification = {
                "question": f"How should the standard of efforts ('{amb_span}') be bounded?",
                "options": [
                    "Cap financial expenditure at 5% of annual contract fees (Bounded Expenditure)",
                    "Require commercially prudent actions without obligation to litigate or incur overtime (Standard Diligence)",
                    "Strict outcome-based guarantee regardless of cost (Strict Guarantee)",
                ],
                "recommended_index": 1,
                "status": "unresolved",
                "current_answer": None,
            }
            rewrites = [
                {
                    "id": "rw_bounded",
                    "label": "Commercially Prudent (Capped Exposure)",
                    "revised_text": clause_text.replace(
                        amb_span,
                        "commercially prudent efforts, provided that in no event shall either party be required to incur unbudgeted expenses exceeding $5,000",
                    ),
                    "rationale": "Clarifies diligence standard while protecting performing party from open-ended financial liability.",
                    "approval_status": "pending",
                },
                {
                    "id": "rw_standard",
                    "label": "Defined Industry Benchmarking",
                    "revised_text": clause_text.replace(
                        amb_span,
                        "the standard of care and diligence customarily exercised by leading enterprise service providers under comparable circumstances",
                    ),
                    "rationale": "Substitutes purely subjective efforts with an objective industry comparison standard.",
                    "approval_status": "pending",
                },
            ]
            return [interp_a, interp_b], clarification, rewrites

        elif "material" in span_lower:
            interp_a = {
                "id": "interp_a",
                "label": "Interpretation A (Low Severity Threshold)",
                "title": "Any Non-De-Minimis Breach",
                "description": "Any breach impacting service availability or delivery schedules by more than 1% constitutes a material breach allowing immediate termination.",
                "favored_party": party_a,
                "risk_level": "High Risk",
                "consequences": [
                    "Contract becomes highly fragile and vulnerable to opportunistic termination for minor infractions.",
                ],
            }
            interp_b = {
                "id": "interp_b",
                "label": "Interpretation B (Fundamental Breach Only)",
                "title": "Breach of Essential Bargain",
                "description": "Only complete cessation of performance or intentional repudiation going to the root of the contract qualifies as material.",
                "favored_party": party_b,
                "risk_level": "Moderate Risk",
                "consequences": [
                    "Aggrieved party cannot terminate easily even in the face of persistent sub-standard performance.",
                ],
            }
            clarification = {
                "question": "What threshold should trigger the definition of 'material'?",
                "options": [
                    "Failure to cure any monetary or SLA breach after 15 days written notice (Objective Notice Cure)",
                    "Direct financial loss exceeding $25,000 or 15% of annual contract value (Monetary Loss Floor)",
                    "Cessation of core platform services for greater than 48 continuous hours (Service Failure)",
                ],
                "recommended_index": 0,
                "status": "unresolved",
                "current_answer": None,
            }
            rewrites = [
                {
                    "id": "rw_material_cure",
                    "label": "Notice and Cure Standard",
                    "revised_text": clause_text.replace(
                        amb_span,
                        "breach of any substantial obligation that remains uncured for thirty (30) days following receipt of written notice",
                    ),
                    "rationale": "Specifies written notice and a 30-day cure window before contract termination is permissible.",
                    "approval_status": "pending",
                }
            ]
            return [interp_a, interp_b], clarification, rewrites

    elif amb_type == "obligation":
        interp_a = {
            "id": "interp_a",
            "label": "Interpretation A (Mandatory Legal Duty)",
            "title": "Binding Performance Requirement",
            "description": f"The language '{amb_span}' represents a strictly enforceable contractual duty; failure to comply is a breach.",
            "favored_party": party_a,
            "risk_level": "Moderate Risk",
            "consequences": [
                "Counterparty expects guaranteed performance and can seek contract damages upon failure.",
            ],
        }
        interp_b = {
            "id": "interp_b",
            "label": "Interpretation B (Aspirational / Precatory)",
            "title": "Non-Binding Goal / Recommendation",
            "description": f"The phrasing '{amb_span}' is precatory (merely expresses intent or desire) without giving rise to an enforceable right of action.",
            "favored_party": party_b,
            "risk_level": "High Risk",
            "consequences": [
                "Aggrieved party cannot claim breach or obtain damages for non-performance.",
            ],
        }
        clarification = {
            "question": f"Is '{amb_span}' intended to be a strictly mandatory obligation or an aspirational target?",
            "options": [
                "Strictly mandatory ('shall' perform) with measurable remedies",
                "Commercially reasonable targets without liquidated damages",
                "Optional aspirational guideline (discretionary)",
            ],
            "recommended_index": 0,
            "status": "unresolved",
            "current_answer": None,
        }
        rewrites = [
            {
                "id": "rw_mandatory",
                "label": "Explicit Mandatory Duty ('shall')",
                "revised_text": clause_text.replace(amb_span, "shall"),
                "rationale": "Converts precatory or weak modal language into an unambiguous legal command ('shall').",
                "approval_status": "pending",
            }
        ]
        return [interp_a, interp_b], clarification, rewrites

    elif amb_type == "conditional":
        interp_a = {
            "id": "interp_a",
            "label": "Interpretation A (Unilateral Absolute Discretion)",
            "title": "Unfettered Party Privilege",
            "description": f"Under '{amb_span}', the exercising party can make decisions arbitrarily without being subject to reasonableness or commercial review.",
            "favored_party": party_a,
            "risk_level": "High Risk",
            "consequences": [
                "Subject party has no legal remedy against harsh or unfair decisions by the deciding party.",
            ],
        }
        interp_b = {
            "id": "interp_b",
            "label": "Interpretation B (Implied Good Faith Standard)",
            "title": "Reasonable Commercial Discretion",
            "description": f"Even with '{amb_span}', the covenant of good faith and fair dealing requires decisions not to be arbitrary, capricious, or pretextual.",
            "favored_party": party_b,
            "risk_level": "Moderate Risk",
            "consequences": [
                "Parties will face judicial dispute over whether decision-making complied with good faith.",
            ],
        }
        clarification = {
            "question": f"Should discretion under '{amb_span}' be subject to objective criteria?",
            "options": [
                "Subject to reasonable commercial justification (not to be unreasonably withheld or delayed)",
                "Sole discretion provided written justification is supplied within 10 days",
                "Absolute unilateral discretion without constraint",
            ],
            "recommended_index": 0,
            "status": "unresolved",
            "current_answer": None,
        }
        rewrites = [
            {
                "id": "rw_objective_discretion",
                "label": "Reasonable Commercial Discretion",
                "revised_text": clause_text.replace(
                    amb_span,
                    "in its reasonable business discretion, such consent not to be unreasonably withheld, conditioned, or delayed",
                ),
                "rationale": "Prevents arbitrary or bad-faith refusals by imposing standard commercial reasonableness.",
                "approval_status": "pending",
            }
        ]
        return [interp_a, interp_b], clarification, rewrites

    elif amb_type == "quantitative":
        interp_a = {
            "id": "interp_a",
            "label": "Interpretation A (High Numeric Threshold)",
            "title": "Strict Majority / Supermajority (75%+)",
            "description": f"The term '{amb_span}' requires a substantial majority or high quantitative bar (e.g., >75% of total volume or value).",
            "favored_party": party_a,
            "risk_level": "Moderate Risk",
            "consequences": [
                "Harder to meet condition or trigger remedy.",
            ],
        }
        interp_b = {
            "id": "interp_b",
            "label": "Interpretation B (Low Numeric Threshold)",
            "title": "Any Significant Amount (20-50%)",
            "description": f"The term '{amb_span}' encompasses any non-trivial or measurable portion above 20%.",
            "favored_party": party_b,
            "risk_level": "High Risk",
            "consequences": [
                "Creates unpredictable financial liability based on subjective valuation.",
            ],
        }
        clarification = {
            "question": f"What exact numeric percentage or monetary ceiling should replace '{amb_span}'?",
            "options": [
                "More than fifty percent (50%) by dollar value",
                "More than seventy-five percent (75%) by volume",
                "Indexed to standard published rate card / consumer price index",
            ],
            "recommended_index": 0,
            "status": "unresolved",
            "current_answer": None,
        }
        rewrites = [
            {
                "id": "rw_quant_explicit",
                "label": "Exact 50% Threshold",
                "revised_text": clause_text.replace(amb_span, "more than fifty percent (50%) of the total aggregate value"),
                "rationale": "Eliminates vague quantification with an audited mathematical definition.",
                "approval_status": "pending",
            }
        ]
        return [interp_a, interp_b], clarification, rewrites

    elif amb_type == "referential":
        interp_a = {
            "id": "interp_a",
            "label": f"Interpretation A (Refers to {party_a})",
            "title": f"Applies Exclusively to {party_a}",
            "description": f"The reference '{amb_span}' attaches to {party_a} as the primary active actor.",
            "favored_party": party_a,
            "risk_level": "Moderate Risk",
            "consequences": [f"Burdens {party_a} with the stated duty or condition."],
        }
        interp_b = {
            "id": "interp_b",
            "label": f"Interpretation B (Refers to {party_b})",
            "title": f"Applies Exclusively to {party_b}",
            "description": f"The reference '{amb_span}' attaches to {party_b} based on nearest antecedent.",
            "favored_party": party_b,
            "risk_level": "High Risk",
            "consequences": [f"Burdens {party_b} unexpectedly."],
        }
        clarification = {
            "question": f"Which specific entity is referenced by '{amb_span}'?",
            "options": [
                f"{party_a} specifically",
                f"{party_b} specifically",
                "Both parties jointly and severally",
            ],
            "recommended_index": 0,
            "status": "unresolved",
            "current_answer": None,
        }
        rewrites = [
            {
                "id": "rw_ref_clear",
                "label": f"Explicit Named Reference ({party_a})",
                "revised_text": clause_text.replace(amb_span, party_a),
                "rationale": f"Replaces ambiguous pronoun/deictic term with the explicit defined party name ({party_a}).",
                "approval_status": "pending",
            }
        ]
        return [interp_a, interp_b], clarification, rewrites

    elif amb_type == "syntactic":
        interp_a = {
            "id": "interp_a",
            "label": "Interpretation A (Narrow / Last Antecedent)",
            "title": "Modifier Applies Only to Immediate Neighbor",
            "description": f"The qualifying phrase attaches exclusively to the immediately adjacent item under the Rule of the Last Antecedent.",
            "favored_party": party_a,
            "risk_level": "Moderate Risk",
            "consequences": ["The primary antecedent remains unencumbered by the qualification."],
        }
        interp_b = {
            "id": "interp_b",
            "label": "Interpretation B (Broad / Series Qualifier)",
            "title": "Modifier Applies to Entire Series",
            "description": f"The qualification distributes across all listed antecedents under the Series-Qualifier Canon.",
            "favored_party": party_b,
            "risk_level": "High Risk",
            "consequences": ["Extends restriction to all items in the clause."],
        }
        clarification = {
            "question": f"Does the modifier in '{amb_span}' apply to all items in the series or only the last item?",
            "options": [
                "Applies to all listed items (Broad qualification)",
                "Applies exclusively to the final item (Narrow qualification)",
            ],
            "recommended_index": 0,
            "status": "unresolved",
            "current_answer": None,
        }
        rewrites = [
            {
                "id": "rw_syn_paren",
                "label": "Clarified Punctuation and Grouping",
                "revised_text": clause_text.replace(
                    amb_span,
                    f"each of the following: (i) {amb_span}, subject in each case to explicit written confirmation",
                ),
                "rationale": "Restructures comma coordination into tabulated sub-clauses, eliminating syntactic ambiguity.",
                "approval_status": "pending",
            }
        ]
        return [interp_a, interp_b], clarification, rewrites

    elif amb_type == "scope":
        interp_a = {
            "id": "interp_a",
            "label": "Interpretation A (Ejusdem Generis / Restrictive)",
            "title": "Limited to Similar Category Items",
            "description": f"General words following '{amb_span}' are construed as limited to things of the same general kind as the enumerated items.",
            "favored_party": party_a,
            "risk_level": "Moderate Risk",
            "consequences": ["Cannot be extended to unforeseen or novel commercial scenarios."],
        }
        interp_b = {
            "id": "interp_b",
            "label": "Interpretation B (Open-Ended / Boundless)",
            "title": "Broad Catch-All Inclusion",
            "description": f"'{amb_span}' covers literally any conceivable item regardless of similarity to listed examples.",
            "favored_party": party_b,
            "risk_level": "High Risk",
            "consequences": ["Exposes counterparty to unanticipated liabilities."],
        }
        clarification = {
            "question": f"Should the scope in '{amb_span}' be exhaustive or open-ended?",
            "options": [
                "Exhaustive list of specified items only (Strict scope)",
                "Open-ended but restricted to directly related operational items (Moderate scope)",
                "Unlimited catch-all without restriction (Broad scope)",
            ],
            "recommended_index": 1,
            "status": "unresolved",
            "current_answer": None,
        }
        rewrites = [
            {
                "id": "rw_scope_bounded",
                "label": "Bounded Scope Carve-Out",
                "revised_text": clause_text.replace(
                    amb_span,
                    "limited strictly to the following enumerated items and directly related operational equivalents",
                ),
                "rationale": "Replaces open-ended scope with a bounded commercial standard.",
                "approval_status": "pending",
            }
        ]
        return [interp_a, interp_b], clarification, rewrites

    # Generic fallback interpretations
    interp_a = {
        "id": "interp_a",
        "label": "Interpretation A (Strict Standard)",
        "title": "Strict / Narrow Construction",
        "description": f"The clause is interpreted strictly according to its narrow literal language ('{amb_span}').",
        "favored_party": party_a,
        "risk_level": "Moderate Risk",
        "consequences": ["Burdens performing party with high precision requirements."],
    }
    interp_b = {
        "id": "interp_b",
        "label": "Interpretation B (Flexible / Broad Standard)",
        "title": "Broad / Flexible Construction",
        "description": f"The clause is interpreted broadly based on commercial flexibility ('{amb_span}').",
        "favored_party": party_b,
        "risk_level": "High Risk",
        "consequences": ["Leaves room for disputes over whether performance was adequate."],
    }
    clarification = {
        "question": f"How should the ambiguity in '{amb_span}' be resolved?",
        "options": [
            "Adopt standard commercial definition with 30-day notice",
            "Apply strict literal requirement without exception",
            "Mutual written agreement required prior to enforcement",
        ],
        "recommended_index": 0,
        "status": "unresolved",
        "current_answer": None,
    }
    rewrites = [
        {
            "id": "rw_clarified",
            "label": "Objective Formulation",
            "revised_text": clause_text.replace(amb_span, f"[clarified: {amb_span}]"),
            "rationale": "Clarifies ambiguous phrasing with explicit contractual commitment.",
            "approval_status": "pending",
        }
    ]
    return [interp_a, interp_b], clarification, rewrites


# ─────────────────────────────────────────────────────────────────────────────
# 3. Diff Engine: Original vs Rewritten Clause
# ─────────────────────────────────────────────────────────────────────────────

def compute_clause_diff(original: str, revised: str) -> Dict[str, Any]:
    """
    Computes a precise character and word-level diff between original and revised clauses.
    Returns structured tokens with operation types: 'equal', 'delete', 'insert'.
    """
    matcher = difflib.SequenceMatcher(None, original.split(), revised.split())
    tokens = []
    additions_count = 0
    deletions_count = 0

    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        orig_words = " ".join(original.split()[i1:i2])
        rev_words = " ".join(revised.split()[j1:j2])

        if tag == "equal":
            tokens.append({"type": "equal", "text": orig_words})
        elif tag == "delete":
            tokens.append({"type": "delete", "text": orig_words})
            deletions_count += len(orig_words.split())
        elif tag == "insert":
            tokens.append({"type": "insert", "text": rev_words})
            additions_count += len(rev_words.split())
        elif tag == "replace":
            tokens.append({"type": "delete", "text": orig_words})
            tokens.append({"type": "insert", "text": rev_words})
            deletions_count += len(orig_words.split())
            additions_count += len(rev_words.split())

    similarity = round(matcher.ratio(), 4)

    return {
        "tokens": tokens,
        "similarity_score": similarity,
        "words_added": additions_count,
        "words_deleted": deletions_count,
        "original_word_count": len(original.split()),
        "revised_word_count": len(revised.split()),
    }


# ─────────────────────────────────────────────────────────────────────────────
# 4. Cross-Clause Analysis: Inconsistencies, Undefined Terms, Clashing Deadlines
# ─────────────────────────────────────────────────────────────────────────────

def analyze_cross_clause_inconsistencies(
    clauses: List[Dict[str, Any]],
    parties: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """
    Performs cross-clause analysis across all clauses in the agreement to detect:
    1. Conflicting clauses (e.g. governing law, contradictory termination notice)
    2. Undefined capitalized terms
    3. Inconsistent deadlines and timelines
    4. Unclear responsibilities (passive voice without assigned debtor/actor)
    """
    conflicting_pairs = []
    undefined_terms = []
    inconsistent_deadlines = []
    unclear_responsibilities = []

    # 1. Defined Terms extraction vs Capitalized Terms usage
    defined_terms_set = set()
    for c in clauses:
        txt = c.get("text", "")
        # Look for quotes around terms: "Term" means / shall mean
        def_matches = re.findall(r'["\u201c\u2018]([A-Z][A-Za-z0-9\s]{2,35})["\u201d\u2019]\s+(?:means|shall\s+mean|refers\s+to|is\s+defined)', txt)
        for d in def_matches:
            defined_terms_set.add(d.strip())

    # Scan for capitalized multi-word noun phrases that are never defined
    ignore_words = {
        "This Agreement", "The Agreement", "Agreement", "Provider", "Client", "Customer",
        "Company", "Party", "Parties", "Section", "Clause", "Exhibit", "Schedule",
        "United States", "New York", "California", "English", "Governing Law", "Force Majeure",
        "Standard Time", "Day", "Days", "Month", "Months", "Year", "Years",
    }
    capitalized_candidates = {}
    for c in clauses:
        txt = c.get("text", "")
        # Find Capitalized terms like "Service Credit", "Maintenance Window", "Applicable Surcharge"
        caps = re.findall(r'\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)\b', txt)
        for term in caps:
            t_clean = term.strip()
            if t_clean not in ignore_words and t_clean not in defined_terms_set and len(t_clean.split()) <= 4:
                if t_clean not in capitalized_candidates:
                    capitalized_candidates[t_clean] = []
                capitalized_candidates[t_clean].append(c.get("clause_index"))

    for term, c_indices in capitalized_candidates.items():
        if len(c_indices) >= 1 and term not in defined_terms_set:
            # Check if term appears without quotes in definitions
            first_c = c_indices[0]
            first_clause = next((cl for cl in clauses if cl.get("clause_index") == first_c), None)
            pg = first_clause.get("page", 1) if first_clause else 1
            undefined_terms.append({
                "term": term,
                "first_clause_index": first_c,
                "clause_indices": sorted(list(set(c_indices))),
                "page": pg,
                "evidence": f"[Contract Fact: Page {pg}, Clause #{first_c}: '{term}' used without definition]",
                "explanation": f"The term '{term}' is formatted as a formal defined term in Title Case, but lacks any definition clause in Section 1 or exhibits.",
                "risk": "Courts will apply subjective dictionary definitions or parol evidence in disputes.",
            })

    # Limit to top 8 most prominent undefined terms to avoid clutter
    undefined_terms = undefined_terms[:8]

    # 2. Inconsistent Deadlines & Notice Periods
    deadlines = []
    for c in clauses:
        txt = c.get("text", "")
        c_idx = c.get("clause_index", 0)
        pg = c.get("page", 1)

        # Notice for termination
        term_m = re.search(r'terminat[a-z]*\s+(?:upon|with|after)\s+(?:[a-z\-]+\s+)?\(?(\d+)\)?\s+(?:business\s+|calendar\s+)?days', txt, re.IGNORECASE)
        if term_m:
            deadlines.append({
                "type": "termination_notice",
                "days": int(term_m.group(1)),
                "clause_index": c_idx,
                "page": pg,
                "text": txt[:140],
            })

        # Cure period
        cure_m = re.search(r'cure\s+(?:such\s+breach\s+within\s+|period\s+of\s+)?(?:[a-z\-]+\s+)?\(?(\d+)\)?\s+(?:business\s+|calendar\s+)?days', txt, re.IGNORECASE)
        if cure_m:
            deadlines.append({
                "type": "cure_period",
                "days": int(cure_m.group(1)),
                "clause_index": c_idx,
                "page": pg,
                "text": txt[:140],
            })

        # Payment due
        pay_m = re.search(r'(?:payment|invoice|remit)[a-z\s]+(?:within|net)\s+(?:[a-z\-]+\s+)?\(?(\d+)\)?\s+days', txt, re.IGNORECASE)
        if pay_m:
            deadlines.append({
                "type": "payment_due",
                "days": int(pay_m.group(1)),
                "clause_index": c_idx,
                "page": pg,
                "text": txt[:140],
            })

    # Compare deadlines within same categories for clashes
    by_type: Dict[str, List[Dict[str, Any]]] = {}
    for d in deadlines:
        by_type.setdefault(d["type"], []).append(d)

    for dtype, items in by_type.items():
        if len(items) >= 2:
            unique_days = set(it["days"] for it in items)
            if len(unique_days) > 1:
                # Contradiction detected
                d1, d2 = items[0], items[1]
                inconsistent_deadlines.append({
                    "deadline_category": dtype.replace("_", " ").title(),
                    "clause_a": d1["clause_index"],
                    "page_a": d1["page"],
                    "days_a": d1["days"],
                    "clause_b": d2["clause_index"],
                    "page_b": d2["page"],
                    "days_b": d2["days"],
                    "evidence_a": f"[Contract Fact: Page {d1['page']}, Clause #{d1['clause_index']}: '{d1['days']} days']",
                    "evidence_b": f"[Contract Fact: Page {d2['page']}, Clause #{d2['clause_index']}: '{d2['days']} days']",
                    "explanation": f"Clause #{d1['clause_index']} specifies {d1['days']} days whereas Clause #{d2['clause_index']} specifies {d2['days']} days for {dtype.replace('_', ' ')}.",
                    "consequence": "Uncertainty regarding which notice period governs in breach or default litigation.",
                })

    # 3. Conflicting Clauses across sections (e.g. Jurisdiction / Law or Liability cap vs Indemnity)
    # Scan for governing law conflicts
    gov_law_clauses = []
    for c in clauses:
        txt = c.get("text", "")
        gov_match = re.search(r'governed\s+by\s+(?:the\s+laws\s+of\s+)?([A-Z][a-zA-Z\s]+?)(?:\.|,|\s+without|\s+and)', txt, re.IGNORECASE)
        if gov_match:
            gov_law_clauses.append((c.get("clause_index"), c.get("page", 1), gov_match.group(1).strip()))

    if len(gov_law_clauses) >= 2:
        l1, l2 = gov_law_clauses[0], gov_law_clauses[1]
        if l1[2].lower() != l2[2].lower():
            conflicting_pairs.append({
                "conflict_type": "Governing Law Conflict",
                "clause_a": l1[0],
                "page_a": l1[1],
                "subject_a": l1[2],
                "clause_b": l2[0],
                "page_b": l2[1],
                "subject_b": l2[2],
                "evidence_a": f"[Contract Fact: Page {l1[1]}, Clause #{l1[0]}: Laws of {l1[2]}]",
                "evidence_b": f"[Contract Fact: Page {l2[1]}, Clause #{l2[0]}: Laws of {l2[2]}]",
                "explanation": f"Contract identifies conflicting governing laws: '{l1[2]}' in Clause #{l1[0]} vs '{l2[2]}' in Clause #{l2[0]}.",
                "consequence": "Severe jurisdictional dispute regarding conflict of laws and forum non conveniens.",
            })

    # 4. Unclear Responsibilities (Passive voice without subject)
    passive_patterns = [
        (r"\b(?:shall|will|must)\s+be\s+paid\b(?!\s+by\s+[A-Za-z]+)", "Payment obligation lacking assigned paying party"),
        (r"\b(?:shall|will|must)\s+be\s+provided\b(?!\s+by\s+[A-Za-z]+)", "Service/item delivery obligation without assigned provider"),
        (r"\b(?:shall|will|must)\s+be\s+performed\b(?!\s+by\s+[A-Za-z]+)", "Performance obligation with passive verb and unassigned actor"),
        (r"\b(?:shall|will|must)\s+be\s+notified\b(?!\s+by\s+[A-Za-z]+)", "Notification requirement omitting responsible notifying entity"),
        (r"\bbackups\s+(?:shall|will)\s+be\s+conducted\b", "Data protection obligation without designated responsible entity"),
    ]

    for c in clauses:
        txt = c.get("text", "")
        for pat, reason in passive_patterns:
            m = re.search(pat, txt, re.IGNORECASE)
            if m:
                span = m.group(0)
                unclear_responsibilities.append({
                    "clause_index": c.get("clause_index"),
                    "page": c.get("page", 1),
                    "passive_span": span,
                    "evidence": f"[Contract Fact: Page {c.get('page', 1)}, Clause #{c.get('clause_index')}: '{span}']",
                    "explanation": f"Clause uses passive voice ('{span}') without specifying which contracting party is legally responsible for fulfillment.",
                    "risk": "Neither party assumes ownership; performance lapses and mutual liability disclaimers follow.",
                })
                break

    # Limit unclear responsibilities to top 6
    unclear_responsibilities = unclear_responsibilities[:6]

    return {
        "conflicting_provisions": conflicting_pairs,
        "undefined_terms": undefined_terms,
        "inconsistent_deadlines": inconsistent_deadlines,
        "unclear_responsibilities": unclear_responsibilities,
        "total_inconsistencies": len(conflicting_pairs) + len(undefined_terms) + len(inconsistent_deadlines) + len(unclear_responsibilities),
    }


# ─────────────────────────────────────────────────────────────────────────────
# 5. Core Ambiguity Extraction Engine
# ─────────────────────────────────────────────────────────────────────────────

def detect_contract_ambiguities(
    clauses: List[Dict[str, Any]],
    parties: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """
    Main Ambiguity Detection Engine.
    Scans contract clauses across all 9 ambiguity categories, generates multiple
    interpretations, consequence assessments, targeted questions, and rewrites.
    """
    detected_ambiguities: List[Dict[str, Any]] = []
    category_counts: Dict[str, int] = {k: 0 for k in AMBIGUITY_TAXONOMY.keys()}

    party_names = [p.get("name", p.get("role", "Party")) for p in (parties or [])]
    party_a = party_names[0] if len(party_names) > 0 else "Disclosing Party / Provider"
    party_b = party_names[1] if len(party_names) > 1 else "Receiving Party / Client"

    amb_counter = 1

    for c in clauses:
        txt = c.get("text", "")
        c_idx = c.get("clause_index", 1)
        pg = c.get("page", 1)

        for cat_id, pattern_list in AMBIGUITY_PATTERNS.items():
            for regex_str, explanation_stub, severity in pattern_list:
                match = re.search(regex_str, txt, re.IGNORECASE)
                if match:
                    amb_span = match.group(0).strip()
                    start_char = match.start()
                    end_char = match.end()

                    # Generate multiple interpretations, clarification questions, and rewrites
                    interpretations, clarification, rewrites = generate_interpretations_and_consequences(
                        amb_type=cat_id,
                        amb_span=amb_span,
                        clause_text=txt,
                        party_a=party_a,
                        party_b=party_b,
                    )

                    # Compute diff for each suggested rewrite
                    for rw in rewrites:
                        rw["diff"] = compute_clause_diff(txt, rw["revised_text"])

                    amb_id = f"amb_{cat_id}_{amb_counter}"
                    amb_counter += 1
                    category_counts[cat_id] = category_counts.get(cat_id, 0) + 1

                    finding = {
                        "id": amb_id,
                        "type": cat_id,
                        "type_name": AMBIGUITY_TAXONOMY[cat_id]["name"],
                        "icon": AMBIGUITY_TAXONOMY[cat_id]["icon"],
                        "color": AMBIGUITY_TAXONOMY[cat_id]["color"],
                        "severity": severity,
                        "clause_index": c_idx,
                        "page": pg,
                        "original_text": txt,
                        "ambiguous_span": amb_span,
                        "start_char": start_char,
                        "end_char": end_char,
                        "evidence": f"[Contract Fact: Page {pg}, Clause #{c_idx}: '{amb_span}']",
                        "explanation": f"{explanation_stub}: '{amb_span}'.",
                        "distinctions": {
                            "contract_fact": f"Original Clause #{c_idx} (Page {pg}): '{txt[:160]}...'",
                            "ai_interpretation": f"AI flagged '{amb_span}' as {AMBIGUITY_TAXONOMY[cat_id]['name']} with {len(interpretations)} plausible legal interpretations.",
                            "user_clarification": "No clarification submitted yet. Awaiting user response.",
                        },
                        "interpretations": interpretations,
                        "selected_interpretation_id": interpretations[0]["id"] if interpretations else None,
                        "clarification_prompt": clarification,
                        "suggested_rewrites": rewrites,
                        "active_rewrite_id": rewrites[0]["id"] if rewrites else None,
                        "status": "unresolved",  # "unresolved" | "clarified" | "approved" | "rejected"
                        "user_notes": "",
                    }
                    detected_ambiguities.append(finding)
                    break  # Avoid duplicate matches of same category in one clause

    # Run Cross-Clause Analysis
    cross_clause_analysis = analyze_cross_clause_inconsistencies(clauses, parties)

    # If cross-clause conflicts exist, generate cross_clause ambiguity findings
    for c_conf in cross_clause_analysis["conflicting_provisions"]:
        amb_id = f"amb_cross_clause_{amb_counter}"
        amb_counter += 1
        category_counts["cross_clause"] = category_counts.get("cross_clause", 0) + 1

        interps = [
            {
                "id": "interp_a",
                "label": f"Interpretation A (Clause #{c_conf['clause_a']} Precedence)",
                "title": f"Clause #{c_conf['clause_a']} Governs",
                "description": f"Clause #{c_conf['clause_a']} ({c_conf['subject_a']}) prevails over subsequent conflicting provisions.",
                "risk_level": "High Risk",
                "consequences": ["Causes immediate conflict if counterparty relies on the second clause."],
            },
            {
                "id": "interp_b",
                "label": f"Interpretation B (Clause #{c_conf['clause_b']} Precedence)",
                "title": f"Clause #{c_conf['clause_b']} Governs",
                "description": f"Clause #{c_conf['clause_b']} ({c_conf['subject_b']}) as the later specific clause supersedes the earlier clause.",
                "risk_level": "High Risk",
                "consequences": ["Judicial unpredictability and jurisdictional challenges."],
            },
        ]
        clarification = {
            "question": f"Which governing law / term should take absolute precedence: Clause #{c_conf['clause_a']} or Clause #{c_conf['clause_b']}?",
            "options": [
                f"Clause #{c_conf['clause_a']} ({c_conf['subject_a']}) exclusively",
                f"Clause #{c_conf['clause_b']} ({c_conf['subject_b']}) exclusively",
                "Draft harmonized mutual provision",
            ],
            "recommended_index": 2,
            "status": "unresolved",
            "current_answer": None,
        }
        rewrites = [
            {
                "id": "rw_harmonized",
                "label": "Harmonized Priority Clause",
                "revised_text": f"This Agreement and any dispute arising hereunder shall be governed exclusively by the laws of {c_conf['subject_a']}, expressly superseding any conflicting provision in Clause #{c_conf['clause_b']}.",
                "rationale": "Explicit priority clause eliminates cross-clause jurisdictional conflict.",
                "approval_status": "pending",
                "diff": compute_clause_diff(f"Conflicting clauses #{c_conf['clause_a']} and #{c_conf['clause_b']}", f"Harmonized governing law: {c_conf['subject_a']}"),
            }
        ]

        detected_ambiguities.append({
            "id": amb_id,
            "type": "cross_clause",
            "type_name": AMBIGUITY_TAXONOMY["cross_clause"]["name"],
            "icon": AMBIGUITY_TAXONOMY["cross_clause"]["icon"],
            "color": AMBIGUITY_TAXONOMY["cross_clause"]["color"],
            "severity": "high",
            "clause_index": c_conf["clause_a"],
            "page": c_conf["page_a"],
            "original_text": f"Conflict between Clause #{c_conf['clause_a']} and Clause #{c_conf['clause_b']}",
            "ambiguous_span": f"Clause #{c_conf['clause_a']} vs #{c_conf['clause_b']}",
            "start_char": 0,
            "end_char": 20,
            "evidence": f"{c_conf['evidence_a']} and {c_conf['evidence_b']}",
            "explanation": c_conf["explanation"],
            "distinctions": {
                "contract_fact": f"Contradiction between Clause #{c_conf['clause_a']} and #{c_conf['clause_b']}",
                "ai_interpretation": "Cross-clause structural contradiction between substantive provisions.",
                "user_clarification": "Awaiting user selection of governing provision.",
            },
            "interpretations": interps,
            "selected_interpretation_id": "interp_a",
            "clarification_prompt": clarification,
            "suggested_rewrites": rewrites,
            "active_rewrite_id": rewrites[0]["id"],
            "status": "unresolved",
            "user_notes": "",
        })

    # Ambiguity Index & Clarity Metrics
    total_ambiguities = len(detected_ambiguities)
    high_count = sum(1 for a in detected_ambiguities if a["severity"] == "high")
    med_count = sum(1 for a in detected_ambiguities if a["severity"] == "medium")
    low_count = sum(1 for a in detected_ambiguities if a["severity"] == "low")

    # Ambiguity Index: 0 (completely clear) to 100 (severe ambiguity)
    ambiguity_index = min(100, round((high_count * 8.5) + (med_count * 4.0) + (low_count * 1.5)))
    clarity_score = max(0, 100 - ambiguity_index)

    if ambiguity_index > 60:
        clarity_rating = "Low Contractual Clarity (High Dispute Risk)"
    elif ambiguity_index > 30:
        clarity_rating = "Moderate Contractual Clarity (Resolvable Vagueness)"
    else:
        clarity_rating = "High Contractual Clarity (Well-Drafted Terms)"

    summary = {
        "total_ambiguities": total_ambiguities,
        "high_severity": high_count,
        "medium_severity": med_count,
        "low_severity": low_count,
        "ambiguity_index": ambiguity_index,
        "clarity_score": clarity_score,
        "clarity_rating": clarity_rating,
        "category_counts": category_counts,
        "unresolved_count": total_ambiguities,
        "clarified_count": 0,
        "approved_count": 0,
        "resolution_progress_pct": 0.0,
    }

    return {
        "summary": summary,
        "taxonomy": AMBIGUITY_TAXONOMY,
        "ambiguities": detected_ambiguities,
        "cross_clause_analysis": cross_clause_analysis,
        "grounding_disclaimer": (
            "Evidence Grounding Notice: All ambiguity detections strictly reference original clause text and page numbers. "
            "Contract facts, AI interpretations, and user clarifications are strictly partitioned. "
            "Suggested rewrites represent AI-assisted clarification templates and do not constitute binding legal instruments "
            "without formal review by qualified legal counsel."
        ),
    }


# ─────────────────────────────────────────────────────────────────────────────
# 6. Interactive Resolution & Clarification State Updater
# ─────────────────────────────────────────────────────────────────────────────

def apply_user_clarification(
    ambiguity_finding: Dict[str, Any],
    selected_answer: str,
    custom_intent: Optional[str] = None,
    approved_rewrite_id: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Updates an ambiguity finding based on interactive user clarification:
    - Updates user clarification status
    - Re-aligns interpretations based on user choice
    - Updates suggested rewrite with user custom input
    - Recomputes diff tokens and approval status
    """
    finding = dict(ambiguity_finding)
    prompt = dict(finding.get("clarification_prompt", {}))

    user_text = custom_intent.strip() if custom_intent else selected_answer
    prompt["current_answer"] = user_text
    prompt["status"] = "clarified"
    finding["clarification_prompt"] = prompt

    # Update distinctions
    dist = dict(finding.get("distinctions", {}))
    dist["user_clarification"] = f"[User Clarification Confirmed: User specified '{user_text}']"
    finding["distinctions"] = dist

    # Align selected interpretation
    interps = finding.get("interpretations", [])
    if "strict" in user_text.lower() or "24" in user_text or "mandatory" in user_text:
        finding["selected_interpretation_id"] = "interp_a"
    else:
        finding["selected_interpretation_id"] = "interp_b" if len(interps) > 1 else "interp_a"

    # Update rewrites
    rewrites = finding.get("suggested_rewrites", [])
    if custom_intent:
        custom_rw_id = "rw_user_custom"
        custom_rw = {
            "id": custom_rw_id,
            "label": "User Custom Clarification",
            "revised_text": finding["original_text"].replace(finding["ambiguous_span"], custom_intent.strip()),
            "rationale": f"Rewritten to reflect user-specified commercial intent: '{custom_intent.strip()}'.",
            "approval_status": "pending",
            "diff": compute_clause_diff(
                finding["original_text"],
                finding["original_text"].replace(finding["ambiguous_span"], custom_intent.strip()),
            ),
        }
        rewrites = [custom_rw] + rewrites
        finding["suggested_rewrites"] = rewrites
        finding["active_rewrite_id"] = custom_rw_id

    # If user approved a rewrite
    if approved_rewrite_id:
        matched = False
        for rw in rewrites:
            if rw["id"] == approved_rewrite_id or approved_rewrite_id == "first":
                rw["approval_status"] = "approved"
                finding["active_rewrite_id"] = rw["id"]
                finding["status"] = "approved"
                matched = True
                break
        if not matched and len(rewrites) > 0:
            rewrites[0]["approval_status"] = "approved"
            finding["active_rewrite_id"] = rewrites[0]["id"]
            finding["status"] = "approved"
        elif not matched:
            finding["status"] = "clarified"
    else:
        finding["status"] = "clarified"

    return finding
