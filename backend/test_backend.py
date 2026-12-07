"""
YojnaMitraa Automated Backend End-to-End Test Suite
Validates all modules: Schemes, Eligibility, Document Analysis,
Dynamic Forms, Rejection Risk, Applications, and Voice Readback.
"""

import sys
import json
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def run_tests():
    print("=== STARTING YOJNAMITRAA BACKEND VERIFICATION ===")

    # 1. Root check (JSON in dev mode, frontend index.html when dist/ is built)
    r = client.get("/")
    assert r.status_code == 200
    if "application/json" in r.headers.get("content-type", ""):
        print("✓ [Module A] Root health check passed:", r.json()["app"])
    else:
        print("✓ [Module A] Root serves built frontend (production mode).")

    # 2. List schemes
    r = client.get("/api/schemes")
    assert r.status_code == 200
    schemes = r.json()["schemes"]
    assert len(schemes) >= 8
    print(f"✓ [Module A/C] Retrieved {len(schemes)} schemes from SQLite.")

    # 3. Eligibility Engine evaluation
    sample_profile = {
        "name": "Ramesh Kumar Sharma",
        "age": 42,
        "dob": "1984-08-15",
        "gender": "male",
        "state": "Uttar Pradesh",
        "district": "Lucknow",
        "residence_type": "rural",
        "annual_income": 95000,
        "occupation": "farmer",
        "is_student": False,
        "is_farmer": True,
        "land_holding_acres": 1.8,
        "caste_category": "OBC",
        "has_disability": False,
        "disability_percent": 0,
        "family_size": 5,
        "bpl_card_holder": True,
        "consent_given": True
    }

    r = client.post("/api/schemes/evaluate", json={"profile": sample_profile})
    assert r.status_code == 200
    ranked = r.json()["recommendations"]
    top_scheme = ranked[0]
    print(f"✓ [Module C] Eligibility evaluation: Top ranked scheme is '{top_scheme['scheme_code']}' with {top_scheme['match_percentage']}% match.")
    assert top_scheme["match_percentage"] >= 80

    # 4. Profile save
    r = client.post("/api/profile", json=sample_profile)
    assert r.status_code == 200
    citizen_id = r.json()["citizen_id"]
    print(f"✓ [Module B] Citizen profile saved with ID: {citizen_id}")

    # 5. Form Engine dynamic generation
    r = client.post("/api/forms/generate", json={"scheme_code": "PM-KISAN", "profile": sample_profile})
    assert r.status_code == 200
    form_resp = r.json()
    assert len(form_resp["form"]["sections"]) >= 2
    applicant_field = form_resp["form"]["sections"][0]["fields"][0]
    assert applicant_field["initial_value"] == "Ramesh Kumar Sharma"
    print(f"✓ [Module E] Form Engine generated {len(form_resp['form']['sections'])} sections with prefilled applicant: {applicant_field['initial_value']}")

    # 5.5 Document Intelligence Upload & OCR Test
    dummy_img = b"GIF89a\x01\x00\x01\x00\x80\x00\x00\xff\xff\xff\x00\x00\x00!\xf9\x04\x01\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;"
    r = client.post(
        "/api/documents/upload",
        files={"file": ("test_aadhaar.gif", dummy_img, "image/gif")},
        data={"doc_type": "aadhaar", "citizen_name": "Ramesh Kumar Sharma", "declared_income": "95000"}
    )
    assert r.status_code == 200
    doc_analysis = r.json()
    print(f"✓ [Module D] Document upload & analysis: {doc_analysis['status_label']} (Blur Score: {doc_analysis['blur_score']})")

    # 6. Rejection-Risk Checker
    dummy_docs = [
        {
            "doc_type": "aadhaar",
            "file_name": "aadhaar_sample.jpg",
            "blur_score": 142.5,
            "readability_status": "Readable",
            "extracted_fields": {
                "masked_id": "XXXX XXXX 1234",
                "extracted_name": "Ramesh Kumar Sharma",
                "name_similarity_pct": 100
            }
        },
        {
            "doc_type": "land_record",
            "file_name": "khasra_sample.jpg",
            "blur_score": 110.0,
            "readability_status": "Readable",
            "extracted_fields": {
                "extracted_name": "Ramesh Kumar",
                "name_similarity_pct": 90
            }
        },
        {
            "doc_type": "bank_passbook",
            "file_name": "passbook_sample.jpg",
            "blur_score": 125.0,
            "readability_status": "Readable",
            "extracted_fields": {
                "masked_id": "XXXX 1234",
                "name_similarity_pct": 100
            }
        }
    ]

    sample_form_data = {
        "applicant_name": "Ramesh Kumar Sharma",
        "aadhaar_number": "543298761234",
        "state": "Uttar Pradesh",
        "district": "Lucknow",
        "sub_district": "Sadar Tehsil",
        "village": "Rampur",
        "khasra_no": "142/3",
        "khata_no": "88",
        "land_area": 1.8,
        "bank_name": "State Bank of India",
        "account_number": "319800010001234",
        "ifsc_code": "SBIN0001234"
    }

    r = client.post("/api/rejection-risk/check", json={
        "scheme_code": "PM-KISAN",
        "profile": sample_profile,
        "form_data": sample_form_data,
        "uploaded_docs": dummy_docs
    })
    assert r.status_code == 200
    risk = r.json()
    print(f"✓ [Module F] Rejection Risk Assessment: {risk['overall_risk']} ({risk['risk_badge_en']})")
    assert risk["can_proceed"] is True

    # 7. Voice Readback generation
    r = client.post("/api/voice/readback", json={
        "app_data": sample_form_data,
        "scheme_name": "PM Kisan Samman Nidhi",
        "lang": "hi"
    })
    assert r.status_code == 200
    script_hi = r.json()["script"]
    assert "नमस्ते" in script_hi
    print(f"✓ [Module G] Voice readback script generated: {script_hi[:70]}...")

    # 8. Mock Application Submission
    r = client.post("/api/applications/submit", json={
        "scheme_code": "PM-KISAN",
        "citizen_id": citizen_id,
        "applicant_name": "Ramesh Kumar Sharma",
        "applicant_data": sample_form_data,
        "attached_docs": dummy_docs,
        "risk_report": risk
    })
    assert r.status_code == 200
    app_res = r.json()
    tracking_id = app_res["tracking_id"]
    print(f"✓ [Module H] Application submitted to Simulated Portal! Generated Tracking ID: {tracking_id}")

    # 9. Tracking Portal status check
    r = client.get(f"/api/applications/{tracking_id}")
    assert r.status_code == 200
    app_details = r.json()["application"]
    assert app_details["status"] == "submitted"
    assert len(app_details["status_timeline"]) == 1
    print(f"✓ [Module H] Tracking portal retrieved status: '{app_details['status']}'")

    # 10. Admin / Officer updates status
    r = client.post(f"/api/applications/{tracking_id}/status", json={
        "status": "approved",
        "remarks": "Sanction Order Approved by District Nodal Officer."
    })
    assert r.status_code == 200
    r_updated = client.get(f"/api/applications/{tracking_id}")
    updated_timeline = r_updated.json()["application"]["status_timeline"]
    assert len(updated_timeline) == 2
    print(f"✓ [Module I] Admin simulation updated status to '{r_updated.json()['application']['status']}' with timeline length {len(updated_timeline)}.")

    print("\n🎉 ALL 10 MODULE VALIDATIONS COMPLETED SUCCESSFULLY!")

if __name__ == "__main__":
    run_tests()
