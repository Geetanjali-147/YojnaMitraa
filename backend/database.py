"""
YojnaMitraa Database Layer - SQLite Storage & Initial Seeding
Handles persistent storage for Schemes, Citizen Profiles, Applications, and Document Analysis.
"""

import sqlite3
import json
import os
from datetime import datetime
from typing import List, Dict, Any, Optional

DB_FILE = os.environ.get(
    "YOJNAMITRAA_DB",
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "yojnamitraa.db"),
)


def get_db_connection():
    db_dir = os.path.dirname(os.path.abspath(DB_FILE))
    if db_dir:
        os.makedirs(db_dir, exist_ok=True)
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()

    # Schemes table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS schemes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT UNIQUE NOT NULL,
        name_en TEXT NOT NULL,
        name_hi TEXT NOT NULL,
        department_en TEXT NOT NULL,
        department_hi TEXT NOT NULL,
        category TEXT NOT NULL,
        description_en TEXT NOT NULL,
        description_hi TEXT NOT NULL,
        benefits_en TEXT NOT NULL,
        benefits_hi TEXT NOT NULL,
        rules_json TEXT NOT NULL,
        required_docs_json TEXT NOT NULL,
        form_schema_json TEXT NOT NULL,
        official_url TEXT,
        application_procedure_en TEXT,
        application_procedure_hi TEXT,
        is_active INTEGER DEFAULT 1,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    """)

    # Citizen Profiles table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS profiles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        citizen_id TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        age INTEGER,
        dob TEXT,
        gender TEXT,
        state TEXT,
        district TEXT,
        residence_type TEXT,
        annual_income REAL,
        occupation TEXT,
        is_student INTEGER DEFAULT 0,
        is_farmer INTEGER DEFAULT 0,
        land_holding_acres REAL DEFAULT 0,
        caste_category TEXT,
        has_disability INTEGER DEFAULT 0,
        disability_percent REAL DEFAULT 0,
        family_size INTEGER DEFAULT 1,
        bpl_card_holder INTEGER DEFAULT 0,
        consent_given INTEGER DEFAULT 1,
        raw_profile_json TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    """)

    # Applications table (Mock submission portal)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS applications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tracking_id TEXT UNIQUE NOT NULL,
        scheme_id INTEGER,
        scheme_code TEXT NOT NULL,
        citizen_id TEXT,
        applicant_name TEXT NOT NULL,
        applicant_data_json TEXT NOT NULL,
        attached_docs_json TEXT DEFAULT '[]',
        risk_report_json TEXT DEFAULT '{}',
        status TEXT DEFAULT 'submitted',
        status_timeline_json TEXT,
        submission_date TEXT DEFAULT CURRENT_TIMESTAMP,
        department_remarks TEXT,
        mock_flag INTEGER DEFAULT 1
    );
    """)

    # Document Analyses table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS document_analyses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tracking_id TEXT,
        doc_type TEXT NOT NULL,
        file_name TEXT NOT NULL,
        file_path TEXT,
        ocr_extracted_text TEXT,
        extracted_fields_json TEXT,
        blur_score REAL,
        readability_status TEXT,
        masked_id_number TEXT,
        mismatch_warnings_json TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    """)

    conn.commit()

    # Seed default schemes if table is empty
    cursor.execute("SELECT COUNT(*) as count FROM schemes")
    if cursor.fetchone()["count"] == 0:
        from schemes_data import INITIAL_SCHEMES
        for s in INITIAL_SCHEMES:
            cursor.execute("""
            INSERT INTO schemes (
                code, name_en, name_hi, department_en, department_hi, category,
                description_en, description_hi, benefits_en, benefits_hi,
                rules_json, required_docs_json, form_schema_json, official_url,
                application_procedure_en, application_procedure_hi
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                s["code"], s["name_en"], s["name_hi"], s["department_en"], s["department_hi"],
                s["category"], s["description_en"], s["description_hi"], s["benefits_en"],
                s["benefits_hi"], json.dumps(s["rules"]), json.dumps(s["required_docs"]),
                json.dumps(s["form_schema"]), s.get("official_url"),
                s.get("application_procedure_en", ""), s.get("application_procedure_hi", "")
            ))
        conn.commit()

    conn.close()


def row_to_scheme_dict(row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "code": row["code"],
        "name_en": row["name_en"],
        "name_hi": row["name_hi"],
        "department_en": row["department_en"],
        "department_hi": row["department_hi"],
        "category": row["category"],
        "description_en": row["description_en"],
        "description_hi": row["description_hi"],
        "benefits_en": row["benefits_en"],
        "benefits_hi": row["benefits_hi"],
        "rules": json.loads(row["rules_json"]),
        "required_docs": json.loads(row["required_docs_json"]),
        "form_schema": json.loads(row["form_schema_json"]),
        "official_url": row["official_url"],
        "application_procedure_en": row["application_procedure_en"],
        "application_procedure_hi": row["application_procedure_hi"],
        "is_active": bool(row["is_active"]),
        "created_at": row["created_at"]
    }


def get_all_schemes() -> List[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM schemes WHERE is_active = 1 ORDER BY id ASC")
    rows = cursor.fetchall()
    schemes = [row_to_scheme_dict(r) for r in rows]
    conn.close()
    return schemes


def get_scheme_by_id(scheme_id: int) -> Optional[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM schemes WHERE id = ?", (scheme_id,))
    row = cursor.fetchone()
    conn.close()
    return row_to_scheme_dict(row) if row else None


def get_scheme_by_code(code: str) -> Optional[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM schemes WHERE code = ?", (code,))
    row = cursor.fetchone()
    conn.close()
    return row_to_scheme_dict(row) if row else None


def create_or_update_scheme(scheme_dict: Dict[str, Any]) -> int:
    conn = get_db_connection()
    cursor = conn.cursor()
    code = scheme_dict["code"]

    cursor.execute("SELECT id FROM schemes WHERE code = ?", (code,))
    existing = cursor.fetchone()

    rules_json = json.dumps(scheme_dict.get("rules", {}))
    required_docs_json = json.dumps(scheme_dict.get("required_docs", []))
    form_schema_json = json.dumps(scheme_dict.get("form_schema", {}))

    if existing:
        scheme_id = existing["id"]
        cursor.execute("""
        UPDATE schemes SET
            name_en = ?, name_hi = ?, department_en = ?, department_hi = ?,
            category = ?, description_en = ?, description_hi = ?,
            benefits_en = ?, benefits_hi = ?, rules_json = ?,
            required_docs_json = ?, form_schema_json = ?, official_url = ?,
            application_procedure_en = ?, application_procedure_hi = ?,
            is_active = ?
        WHERE id = ?
        """, (
            scheme_dict["name_en"], scheme_dict.get("name_hi", scheme_dict["name_en"]),
            scheme_dict["department_en"], scheme_dict.get("department_hi", scheme_dict["department_en"]),
            scheme_dict["category"], scheme_dict["description_en"], scheme_dict.get("description_hi", scheme_dict["description_en"]),
            scheme_dict["benefits_en"], scheme_dict.get("benefits_hi", scheme_dict["benefits_en"]),
            rules_json, required_docs_json, form_schema_json, scheme_dict.get("official_url", ""),
            scheme_dict.get("application_procedure_en", ""), scheme_dict.get("application_procedure_hi", ""),
            1 if scheme_dict.get("is_active", True) else 0, scheme_id
        ))
    else:
        cursor.execute("""
        INSERT INTO schemes (
            code, name_en, name_hi, department_en, department_hi, category,
            description_en, description_hi, benefits_en, benefits_hi,
            rules_json, required_docs_json, form_schema_json, official_url,
            application_procedure_en, application_procedure_hi, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            code, scheme_dict["name_en"], scheme_dict.get("name_hi", scheme_dict["name_en"]),
            scheme_dict["department_en"], scheme_dict.get("department_hi", scheme_dict["department_en"]),
            scheme_dict["category"], scheme_dict["description_en"], scheme_dict.get("description_hi", scheme_dict["description_en"]),
            scheme_dict["benefits_en"], scheme_dict.get("benefits_hi", scheme_dict["benefits_en"]),
            rules_json, required_docs_json, form_schema_json, scheme_dict.get("official_url", ""),
            scheme_dict.get("application_procedure_en", ""), scheme_dict.get("application_procedure_hi", ""), 1
        ))
        scheme_id = cursor.lastrowid

    conn.commit()
    conn.close()
    return scheme_id


def save_profile(profile_data: Dict[str, Any]) -> str:
    citizen_id = profile_data.get("citizen_id")
    if not citizen_id:
        citizen_id = f"CITIZEN-{int(datetime.utcnow().timestamp())}"

    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("""
    INSERT OR REPLACE INTO profiles (
        citizen_id, name, age, dob, gender, state, district, residence_type,
        annual_income, occupation, is_student, is_farmer, land_holding_acres,
        caste_category, has_disability, disability_percent, family_size,
        bpl_card_holder, consent_given, raw_profile_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        citizen_id,
        profile_data.get("name", "Citizen"),
        profile_data.get("age", 25),
        profile_data.get("dob", ""),
        profile_data.get("gender", "male"),
        profile_data.get("state", "Uttar Pradesh"),
        profile_data.get("district", "Lucknow"),
        profile_data.get("residence_type", "rural"),
        float(profile_data.get("annual_income", 100000)),
        profile_data.get("occupation", "farmer"),
        1 if profile_data.get("is_student") else 0,
        1 if profile_data.get("is_farmer") else 0,
        float(profile_data.get("land_holding_acres", 0)),
        profile_data.get("caste_category", "General"),
        1 if profile_data.get("has_disability") else 0,
        float(profile_data.get("disability_percent", 0)),
        int(profile_data.get("family_size", 4)),
        1 if profile_data.get("bpl_card_holder") else 0,
        1 if profile_data.get("consent_given", True) else 0,
        json.dumps(profile_data)
    ))

    conn.commit()
    conn.close()
    return citizen_id


def get_profile(citizen_id: str) -> Optional[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM profiles WHERE citizen_id = ?", (citizen_id,))
    row = cursor.fetchone()
    conn.close()
    if row:
        return json.loads(row["raw_profile_json"])
    return None


def create_application(app_data: Dict[str, Any]) -> str:
    import random
    tracking_id = app_data.get("tracking_id") or f"TRACK-{random.randint(100000, 999999)}"
    now_iso = datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")

    # Initial timeline
    timeline = [
        {"status": "submitted", "title": "Application Submitted", "timestamp": now_iso, "description": "Application successfully recorded at YojnaMitraa Gateway."}
    ]

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
    INSERT INTO applications (
        tracking_id, scheme_id, scheme_code, citizen_id, applicant_name,
        applicant_data_json, attached_docs_json, risk_report_json,
        status, status_timeline_json, submission_date, department_remarks, mock_flag
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        tracking_id,
        app_data.get("scheme_id"),
        app_data.get("scheme_code", "UNKNOWN"),
        app_data.get("citizen_id", "ANONYMOUS"),
        app_data.get("applicant_name", "Citizen"),
        json.dumps(app_data.get("applicant_data", {})),
        json.dumps(app_data.get("attached_docs", [])),
        json.dumps(app_data.get("risk_report", {})),
        "submitted",
        json.dumps(timeline),
        now_iso,
        "Simulated Department Portal - Pending Document Verification",
        1
    ))
    conn.commit()
    conn.close()
    return tracking_id


def get_application(tracking_id: str) -> Optional[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM applications WHERE tracking_id = ?", (tracking_id,))
    row = cursor.fetchone()
    conn.close()
    if not row:
        return None

    return {
        "id": row["id"],
        "tracking_id": row["tracking_id"],
        "scheme_id": row["scheme_id"],
        "scheme_code": row["scheme_code"],
        "citizen_id": row["citizen_id"],
        "applicant_name": row["applicant_name"],
        "applicant_data": json.loads(row["applicant_data_json"]),
        "attached_docs": json.loads(row["attached_docs_json"]),
        "risk_report": json.loads(row["risk_report_json"]),
        "status": row["status"],
        "status_timeline": json.loads(row["status_timeline_json"] or "[]"),
        "submission_date": row["submission_date"],
        "department_remarks": row["department_remarks"],
        "mock_flag": bool(row["mock_flag"])
    }


def get_all_applications() -> List[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM applications ORDER BY id DESC")
    rows = cursor.fetchall()
    apps = []
    for r in rows:
        apps.append({
            "id": r["id"],
            "tracking_id": r["tracking_id"],
            "scheme_id": r["scheme_id"],
            "scheme_code": r["scheme_code"],
            "citizen_id": r["citizen_id"],
            "applicant_name": r["applicant_name"],
            "applicant_data": json.loads(r["applicant_data_json"]),
            "attached_docs": json.loads(r["attached_docs_json"]),
            "risk_report": json.loads(r["risk_report_json"]),
            "status": r["status"],
            "status_timeline": json.loads(r["status_timeline_json"] or "[]"),
            "submission_date": r["submission_date"],
            "department_remarks": r["department_remarks"],
            "mock_flag": bool(r["mock_flag"])
        })
    conn.close()
    return apps


def update_application_status(tracking_id: str, new_status: str, remarks: str = "") -> bool:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT status_timeline_json FROM applications WHERE tracking_id = ?", (tracking_id,))
    row = cursor.fetchone()
    if not row:
        conn.close()
        return False

    timeline = json.loads(row["status_timeline_json"] or "[]")
    now_iso = datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")

    title_map = {
        "under_review": "Under Department Review",
        "doc_verification": "Document Verification Passed",
        "field_inspection": "Field Verification Scheduled",
        "approved": "Sanction Approved / Disbursal Scheduled",
        "rejected": "Application Rejected / Resubmission Allowed"
    }

    timeline.append({
        "status": new_status,
        "title": title_map.get(new_status, new_status.replace("_", " ").title()),
        "timestamp": now_iso,
        "description": remarks or f"Status changed to {new_status} by officer."
    })

    cursor.execute("""
    UPDATE applications SET
        status = ?,
        department_remarks = ?,
        status_timeline_json = ?
    WHERE tracking_id = ?
    """, (new_status, remarks, json.dumps(timeline), tracking_id))

    conn.commit()
    conn.close()
    return True
