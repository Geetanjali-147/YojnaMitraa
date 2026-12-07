"""
YojnaMitraa Eligibility Engine
Configurable, rule-based intelligence engine evaluating citizen profiles against
welfare scheme conditions, calculating transparent match percentages, and generating
clear multilingual explanations.
"""

from typing import Dict, Any, List, Tuple


def evaluate_condition(cond: Dict[str, Any], profile: Dict[str, Any]) -> Tuple[bool, bool]:
    """
    Evaluates a single condition against the profile.
    Returns: (is_satisfied, is_missing_data)
    """
    field = cond.get("field")
    operator = cond.get("operator", "==")
    target_value = cond.get("value")

    if field not in profile or profile[field] is None:
        return False, True  # Missing data

    val = profile[field]

    try:
        if operator == "==":
            if isinstance(target_value, bool):
                return bool(val) == target_value, False
            if isinstance(target_value, (int, float)):
                return float(val) == float(target_value), False
            return str(val).strip().lower() == str(target_value).strip().lower(), False

        elif operator == "!=":
            return str(val).strip().lower() != str(target_value).strip().lower(), False

        elif operator == "<=":
            return float(val) <= float(target_value), False

        elif operator == ">=":
            return float(val) >= float(target_value), False

        elif operator == "<":
            return float(val) < float(target_value), False

        elif operator == ">":
            return float(val) > float(target_value), False

        elif operator == "in":
            # target_value is a list e.g. ["SC", "ST", "OBC"]
            target_list = [str(x).strip().lower() for x in target_value]
            return str(val).strip().lower() in target_list, False

        elif operator == "not_in":
            target_list = [str(x).strip().lower() for x in target_value]
            return str(val).strip().lower() not in target_list, False

    except (ValueError, TypeError):
        return False, False

    return False, False


def evaluate_scheme_eligibility(scheme: Dict[str, Any], profile: Dict[str, Any]) -> Dict[str, Any]:
    """
    Evaluates citizen profile against scheme rules and calculates match percentage.
    """
    rules = scheme.get("rules", {})
    conditions = rules.get("conditions", [])

    satisfied_criteria = []
    unsatisfied_criteria = []
    missing_criteria = []

    total_weight = 0
    earned_weight = 0

    for cond in conditions:
        weight = cond.get("weight", 25)
        total_weight += weight
        is_satisfied, is_missing = evaluate_condition(cond, profile)

        cond_info = {
            "field": cond.get("field"),
            "operator": cond.get("operator"),
            "target_value": cond.get("value"),
            "label_en": cond.get("label_en", f"Condition on {cond.get('field')}"),
            "label_hi": cond.get("label_hi", f"{cond.get('field')} पर शर्त"),
            "weight": weight
        }

        if is_satisfied:
            earned_weight += weight
            satisfied_criteria.append(cond_info)
        elif is_missing:
            missing_criteria.append(cond_info)
        else:
            unsatisfied_criteria.append(cond_info)

    match_pct = int(round((earned_weight / total_weight) * 100)) if total_weight > 0 else 0

    # Categorize status
    if match_pct >= 80 and len(unsatisfied_criteria) == 0:
        status_code = "HIGH_MATCH"
        status_en = "Highly Eligible"
        status_hi = "उच्च पात्रता (अनुशंसित)"
        color = "green"
    elif match_pct >= 50:
        status_code = "CONDITIONAL_MATCH"
        status_en = "Conditionally Eligible"
        status_hi = "सशर्त पात्र (कुछ विवरण आवश्यक)"
        color = "amber"
    else:
        status_code = "LOW_MATCH"
        status_en = "Low Eligibility"
        status_hi = "कम पात्रता / अपात्र"
        color = "slate"

    # Multilingual explanation rationale
    rationale_en = []
    rationale_hi = []

    if satisfied_criteria:
        rationale_en.append(f"Satisfies {len(satisfied_criteria)} primary criteria including: " + ", ".join([c["label_en"] for c in satisfied_criteria[:2]]))
        rationale_hi.append(f"{len(satisfied_criteria)} मुख्य शर्तें पूरी होती हैं: " + ", ".join([c["label_hi"] for c in satisfied_criteria[:2]]))

    if unsatisfied_criteria:
        rationale_en.append("Does not meet: " + ", ".join([c["label_en"] for c in unsatisfied_criteria]))
        rationale_hi.append("शर्तें पूरी नहीं होतीं: " + ", ".join([c["label_hi"] for c in unsatisfied_criteria]))

    if missing_criteria:
        rationale_en.append("Needs information for: " + ", ".join([c["label_en"] for c in missing_criteria]))
        rationale_hi.append("अतिरिक्त जानकारी चाहिए: " + ", ".join([c["label_hi"] for c in missing_criteria]))

    return {
        "scheme_id": scheme.get("id"),
        "scheme_code": scheme.get("code"),
        "scheme_name_en": scheme.get("name_en"),
        "scheme_name_hi": scheme.get("name_hi"),
        "department_en": scheme.get("department_en"),
        "department_hi": scheme.get("department_hi"),
        "category": scheme.get("category"),
        "description_en": scheme.get("description_en"),
        "description_hi": scheme.get("description_hi"),
        "benefits_en": scheme.get("benefits_en"),
        "benefits_hi": scheme.get("benefits_hi"),
        "official_url": scheme.get("official_url"),
        "required_docs": scheme.get("required_docs", []),
        "application_procedure_en": scheme.get("application_procedure_en", ""),
        "application_procedure_hi": scheme.get("application_procedure_hi", ""),
        "match_percentage": match_pct,
        "status_code": status_code,
        "status_en": status_en,
        "status_hi": status_hi,
        "status_color": color,
        "satisfied_criteria": satisfied_criteria,
        "unsatisfied_criteria": unsatisfied_criteria,
        "missing_criteria": missing_criteria,
        "rationale_en": " | ".join(rationale_en) if rationale_en else "Profile satisfies standard guidelines.",
        "rationale_hi": " | ".join(rationale_hi) if rationale_hi else "प्रोफ़ाइल सामान्य दिशानिर्देशों के अनुरूप है।",
        "disclaimer_en": "Preliminary rule match based on citizen self-declared profile. Official sanction is subject to physical verification and department scrutiny.",
        "disclaimer_hi": "यह एक प्रारंभिक पात्रता मिलान है जो नागरिक द्वारा दी गई जानकारी पर आधारित है। आधिकारिक स्वीकृति संबंधित विभाग के सत्यापन पर निर्भर करती है।"
    }


def rank_schemes_for_profile(schemes: List[Dict[str, Any]], profile: Dict[str, Any]) -> List[Dict[str, Any]]:
    """
    Ranks schemes by match percentage and priority.
    """
    evaluations = [evaluate_scheme_eligibility(s, profile) for s in schemes]
    # Sort descending by match_percentage
    evaluations.sort(key=lambda x: (x["match_percentage"], len(x["satisfied_criteria"])), reverse=True)
    return evaluations
