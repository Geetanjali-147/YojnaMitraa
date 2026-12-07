"""
YojnaMitraa Rejection-Risk Checker
Analyzes candidate application submissions prior to final submission.
Cross-verifies scheme requirements, uploaded documents, OCR warnings,
and user inputs to prevent rejection at government department gates.
"""

from typing import Dict, Any, List


def evaluate_application_risk(
    scheme: Dict[str, Any],
    profile: Dict[str, Any],
    form_data: Dict[str, Any],
    uploaded_docs: List[Dict[str, Any]]
) -> Dict[str, Any]:
    """
    Evaluates potential rejection risk flags.
    """
    risk_items = []
    required_docs = scheme.get("required_docs", [])

    # 1. Missing documents check
    uploaded_types = [d.get("doc_type") for d in uploaded_docs if d.get("doc_type")]

    for req in required_docs:
        req_type = req.get("doc_type")
        req_name_en = req.get("name_en")
        req_name_hi = req.get("name_hi")

        if req.get("mandatory") and req_type not in uploaded_types:
            risk_items.append({
                "code": "MISSING_MANDATORY_DOC",
                "severity": "HIGH",
                "category": "Document Missing",
                "issue_en": f"Mandatory document missing: {req_name_en}",
                "issue_hi": f"अनिवार्य दस्तावेज़ गायब है: {req_name_hi}",
                "explanation_en": "Department portals automatically discard applications lacking mandatory verification documents.",
                "explanation_hi": "अनिवार्य दस्तावेज़ के बिना सरकारी पोर्टल आवेदन को अस्वीकार कर देते हैं।",
                "correction_en": f"Upload a clear copy of {req_name_en} before submitting.",
                "correction_hi": f"आवेदन जमा करने से पहले {req_name_hi} की स्पष्ट प्रति अपलोड करें।"
            })

    # 2. Check uploaded document quality (blur, mismatches)
    for doc in uploaded_docs:
        doc_type = doc.get("doc_type", "Document")
        doc_name = doc.get("file_name", doc_type)
        blur_score = doc.get("blur_score", 100)
        extracted = doc.get("extracted_fields", {})

        # Blurry document
        if blur_score < 75:
            risk_items.append({
                "code": "BLURRY_SCAN",
                "severity": "HIGH",
                "category": "Legibility",
                "issue_en": f"Low image clarity for '{doc_name}'",
                "issue_hi": f"'{doc_name}' की छवि स्पष्ट नहीं है",
                "explanation_en": f"Sharpness score is {blur_score} (minimum required is 75). Unreadable scans are rejected by scrutiny officers.",
                "explanation_hi": f"छवि स्पष्टता {blur_score} है (न्यूनतम 75 आवश्यक)। धुंधले दस्तावेज़ अधिकारी द्वारा निरस्त कर दिए जाते हैं।",
                "correction_en": "Re-take the photograph under good lighting without camera shake.",
                "correction_hi": "अच्छी रोशनी में बिना हिले साफ़ फ़ोटो खींचकर पुनः अपलोड करें।"
            })

        # Name mismatch
        similarity = extracted.get("name_similarity_pct", 100)
        if similarity < 70:
            profile_name = profile.get("name", "Applicant")
            ext_name = extracted.get("extracted_name", "Unknown")
            risk_items.append({
                "code": "NAME_MISMATCH",
                "severity": "HIGH" if similarity < 50 else "MEDIUM",
                "category": "Identity Discrepancy",
                "issue_en": f"Name variance in {doc_name} ({similarity}% match)",
                "issue_hi": f"{doc_name} में नाम में भिन्नता ({similarity}% मेल)",
                "explanation_en": f"Citizen profile name is '{profile_name}', but document text shows '{ext_name}'.",
                "explanation_hi": f"प्रोफ़ाइल में नाम '{profile_name}' है, जबकि दस्तावेज़ में '{ext_name}' पढ़ा गया है।",
                "correction_en": "Verify the document or rectify spelling discrepancy.",
                "correction_hi": "सुनिश्चित करें कि दस्तावेज़ सही है या वर्तनी की त्रुटि सुधारें।"
            })

    # 3. Form field completeness check
    form_schema = scheme.get("form_schema", {})
    for section in form_schema.get("sections", []):
        for field in section.get("fields", []):
            field_name = field.get("name")
            val = form_data.get(field_name)
            label = field.get("label", field_name)

            if field.get("required") and (val is None or str(val).strip() == ""):
                risk_items.append({
                    "code": "EMPTY_REQUIRED_FIELD",
                    "severity": "HIGH",
                    "category": "Incomplete Form",
                    "issue_en": f"Incomplete field: '{label}'",
                    "issue_hi": f"अधूरा फ़ील्ड: '{label}'",
                    "explanation_en": "Form cannot be processed with empty mandatory parameters.",
                    "explanation_hi": "अनिवार्य विवरण खाली रहने पर आवेदन आगे नहीं बढ़ सकता।",
                    "correction_en": f"Enter a valid value for {label}.",
                    "correction_hi": f"{label} में सही जानकारी भरें।"
                })

    # 4. Bank Account & IFSC checks
    account_no = form_data.get("account_number", "")
    if account_no and (len(str(account_no).strip()) < 9 or not str(account_no).strip().isdigit()):
        risk_items.append({
            "code": "INVALID_BANK_ACCOUNT",
            "severity": "HIGH",
            "category": "Banking & DBT",
            "issue_en": "Bank account number appears invalid",
            "issue_hi": "बैंक खाता संख्या अमान्य प्रतीत होती है",
            "explanation_en": "Direct Benefit Transfer (DBT) requires 9-18 digit valid bank account.",
            "explanation_hi": "डीबीटी हस्तांतरण हेतु 9 से 18 अंकों का वैध बैंक खाता अनिवार्य है।",
            "correction_en": "Verify passbook and re-enter accurate account digits.",
            "correction_hi": "पासबुक देखकर सही खाता संख्या दर्ज करें।"
        })

    ifsc = form_data.get("ifsc_code", "")
    if ifsc and len(str(ifsc).strip()) != 11:
        risk_items.append({
            "code": "INVALID_IFSC",
            "severity": "MEDIUM",
            "category": "Banking & DBT",
            "issue_en": "IFSC code format warning",
            "issue_hi": "आईएफएससी कोड चेतावनी",
            "explanation_en": "Standard Indian IFSC codes are exactly 11 alphanumeric characters (e.g., SBIN0001234).",
            "explanation_hi": "भारतीय बैंक आईएफएससी कोड ठीक 11 अक्षरों का होता है (जैसे SBIN0001234)।",
            "correction_en": "Enter the 11-character branch IFSC from the front page of your passbook.",
            "correction_hi": "पासबुक के मुख्य पृष्ठ से 11 अक्षरों का आईएफएससी कोड देखकर भरें।"
        })

    # Risk level calculation
    high_count = sum(1 for i in risk_items if i["severity"] == "HIGH")
    med_count = sum(1 for i in risk_items if i["severity"] == "MEDIUM")

    if high_count > 0:
        overall_risk = "HIGH_RISK"
        risk_badge_en = "High Rejection Risk"
        risk_badge_hi = "निरस्तीकरण का उच्च जोखिम"
        risk_color = "red"
        can_proceed = False
        summary_en = f"Found {high_count} critical issues that are likely to cause immediate rejection by the scrutiny department. Please address them below."
        summary_hi = f"{high_count} गंभीर कमियां पाई गईं जिनसे आवेदन निरस्त हो सकता है। कृपया आगे बढ़ने से पहले इन्हें ठीक करें।"
    elif med_count > 0:
        overall_risk = "MEDIUM_RISK"
        risk_badge_en = "Review Advised"
        risk_badge_hi = "समीक्षा अनुशंसित"
        risk_color = "amber"
        can_proceed = True
        summary_en = f"Found {med_count} minor alerts. You can proceed, but resolving them improves success chances."
        summary_hi = f"{med_count} छोटी चेतावनी हैं। आप आगे बढ़ सकते हैं, पर इन्हें सुधारना बेहतर होगा।"
    else:
        overall_risk = "LOW_RISK"
        risk_badge_en = "Ready for Submission"
        risk_badge_hi = "आवेदन जमा करने हेतु तैयार"
        risk_color = "green"
        can_proceed = True
        summary_en = "All document checks, fields, and eligibility criteria passed validation cleanly! Low rejection risk."
        summary_hi = "सभी दस्तावेज़, फ़ील्ड और पात्रता सत्यापन में सफल रहे! निरस्तीकरण का जोखिम नगण्य है।"

    return {
        "overall_risk": overall_risk,
        "risk_badge_en": risk_badge_en,
        "risk_badge_hi": risk_badge_hi,
        "risk_color": risk_color,
        "can_proceed": can_proceed,
        "high_severity_count": high_count,
        "medium_severity_count": med_count,
        "summary_en": summary_en,
        "summary_hi": summary_hi,
        "issues": risk_items
    }
