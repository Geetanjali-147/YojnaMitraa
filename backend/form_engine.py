"""
YojnaMitraa Configuration-Driven Form Engine
Generates pre-filled form specifications based on Citizen Profile,
validates submitted form payloads against scheme JSON definitions,
and creates clean application summaries.
"""

from typing import Dict, Any, List, Tuple


def generate_form_for_citizen(form_schema: Dict[str, Any], profile: Dict[str, Any]) -> Dict[str, Any]:
    """
    Takes a scheme's form_schema and prefills fields using mapping rules from citizen profile.
    """
    processed_sections = []

    for section in form_schema.get("sections", []):
        processed_fields = []
        for field in section.get("fields", []):
            field_copy = dict(field)
            mapped_from = field.get("mapped_from")
            default_val = ""

            if mapped_from and mapped_from in profile:
                default_val = profile[mapped_from]
            elif field.get("name") in profile:
                default_val = profile[field.get("name")]

            field_copy["initial_value"] = default_val
            field_copy["is_prefilled"] = bool(default_val)
            processed_fields.append(field_copy)

        processed_sections.append({
            "title": section.get("title"),
            "fields": processed_fields
        })

    return {
        "title": form_schema.get("title", "Application Form"),
        "sections": processed_sections
    }


def validate_form_submission(form_schema: Dict[str, Any], submitted_data: Dict[str, Any]) -> Tuple[bool, List[Dict[str, str]]]:
    """
    Validates user submitted form data against the schema.
    Returns: (is_valid, list of validation errors)
    """
    errors = []

    for section in form_schema.get("sections", []):
        for field in section.get("fields", []):
            field_name = field.get("name")
            val = submitted_data.get(field_name)
            label = field.get("label", field_name)

            # Required check
            if field.get("required") and (val is None or str(val).strip() == ""):
                errors.append({
                    "field": field_name,
                    "error_en": f"'{label}' is a mandatory field.",
                    "error_hi": f"'{label}' अनिवार्य फ़ील्ड है।"
                })
                continue

            # Pattern check
            pattern = field.get("pattern")
            if pattern and val:
                import re
                if not re.match(pattern, str(val).strip()):
                    errors.append({
                        "field": field_name,
                        "error_en": f"'{label}' format is invalid.",
                        "error_hi": f"'{label}' का प्रारूप अमान्य है।"
                    })

    return len(errors) == 0, errors
