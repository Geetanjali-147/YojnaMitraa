# YojnaMitraa (योजनामित्रा)
### AI-Powered Personalized Assistant for Discovering & Applying for Government Welfare Schemes

[![FastAPI](https://img.shields.io/badge/Backend-FastAPI_0.141-teal.svg)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/Frontend-React_19_Vite-blue.svg)](https://react.dev)
[![TailwindCSS](https://img.shields.io/badge/Styling-Tailwind_CSS_v4-06B6D4.svg)](https://tailwindcss.com)
[![OpenCV](https://img.shields.io/badge/Vision-OpenCV_4.11-green.svg)](https://opencv.org)
[![Web Speech API](https://img.shields.io/badge/Voice-Web_Speech_API_Hindi_%26_English-amber.svg)](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API)

---

## 1. Project Overview

**YojnaMitraa** is an end-to-end, AI-powered citizen welfare platform designed specifically for Indian citizens. It bridges the critical last-mile digital literacy gap, enabling rural citizens, low-income households, and Hindi-speaking populations to seamlessly navigate government schemes, verify their eligibility, audit document quality, prepare forms with voice assistance, and track mock submissions.

### The Complete 15-Step Citizen Journey

```
Citizen Profile (Voice/Text)
       ↓
Consent Collection
       ↓
Eligibility Engine (Rule-by-Rule Scoring)
       ↓
Scheme Recommendations & Ranking
       ↓
Document Intelligence (OpenCV Blur Check + OCR + Masking)
       ↓
Configuration-Driven Dynamic Form Engine
       ↓
Pre-Submission Rejection-Risk Checker
       ↓
Hindi/English Voice Read-Back & Confirmation
       ↓
Simulated Department Portal & Mock Tracking ID Generation
       ↓
Real-Time Lifecycle Tracking & Receipt Generation
```

---

## 2. Core Architecture & Modules

### 🏛️ Module A: Citizen Dashboard
- **Welcome & Profile Summary**: Displays citizen demographic card with quick edits.
- **"Find Schemes for Me"**: High-visibility trigger running full socioeconomic matching.
- **Live Search & Filter**: Real-time filtering across Agriculture, Housing, Education, Healthcare, Social Security, and Loans.
- **Transparent Recommendation Cards**: Percentage match gauges, satisfied criteria badges, and official ministry links.
- **Saved Schemes & Application Progress**: Persistent quick-access widgets.

### 📝 Module B: Consent and Profile Collection
- **Multi-step Citizen Onboarding Wizard**:
  - Step 1: Personal Details (Name, Age, DOB, Gender, State, District, Residence Rural/Urban)
  - Step 2: Socioeconomic Information (Annual Income, Occupation, Student/Farmer status, Land holdings, BPL card)
  - Step 3: Special Categories (Caste category, Divyangjan disability percentage, Family size)
  - Step 4: Digital Consent & Audio Readout
- **Dual Voice & Text Input**: Citizens can click the microphone beside any field to speak their details in Hindi or English (e.g., *"मेरी वार्षिक आय पंचानवे हजार रुपये है"*).

### 🧠 Module C: Eligibility Engine
- **Declarative Rule Engine**: Evaluates citizen parameters against JSON rule definitions with transparent weighted percentages.
- **Rule Breakdown**: Clearly segregates satisfied conditions, unsatisfied conditions, and missing data points.
- **Multilingual Rationale**: Explains why a scheme was recommended in simple Hindi and English.
- **Scrutiny Disclaimer**: Explicitly marks preliminary matches versus official government sanction.

### 📄 Module D: Document Intelligence (Vision & OCR)
- **OpenCV Blur Score (Laplacian Variance)**: Detects camera shake or unreadable document scans (sharpness score < 75 flagged with severity HIGH).
- **OCR Text Extraction**: Parses text from identity proofs, certificates, and land records.
- **Sensitive Data Masking**: Masks 12-digit Aadhaar numbers to `XXXX XXXX 1234`.
- **Fuzzy Name Mismatch Detection**: Compares profile name with OCR extracted names using Levenshtein distance and token sort ratios to warn of spelling discrepancies.
- **1-Click Test Samples**: Pre-loaded test cards (Sample Aadhaar, Income Certificate, Blurry Scan) for instant local demonstration without real sensitive documents.

### ⚙️ Module E: Configuration-Driven Form Engine
- **Dynamic JSON Specifications**: Generates scheme forms dynamically from declarative JSON schema definitions.
- **Auto-Prefill Mappings**: Automatically pulls citizen profile values (e.g. `mapped_from: "name"`) into form fields.
- **Validation**: Strict pattern and required-field checks with inline warnings.

### ⚠️ Module F: Rejection-Risk Checker
- **Pre-Submission Audit**: Validates against the top reasons government portals reject applications:
  - Missing mandatory documents.
  - Blurry scans below threshold.
  - Applicant name discrepancies between profile and certificates.
  - Incomplete required fields or invalid IFSC / account formats.
- **Severity Rating**: HIGH RISK (Immediate rejection risk), MEDIUM ALERT, and LOW RISK with suggested remediation advice.

### 🎙️ Module G: Hindi Voice Assistant
- **Browser Web Speech API Integration**: Native speech recognition (`SpeechRecognition` / `webkitSpeechRecognition`) and text-to-speech synthesis (`speechSynthesis`) configured for Hindi (`hi-IN`) and English (`en-IN`).
- **Step-by-Step Questioning**: Asks simple questions one at a time.
- **Confirmation Loop**: Confirms spoken details before recording:
  - *Assistant:* "आपकी वार्षिक पारिवारिक आय कितनी है?"
  - *Citizen:* "एक लाख रुपये।"
  - *Assistant:* "आपने वार्षिक पारिवारिक आय एक लाख रुपये बताई है। क्या यह सही है?"
  - *Citizen:* "हाँ।"
- **Full Application Audio Readback**: Reads back final applicant details and bank DBT information before submission.

### 🏢 Module H: Application Preview & Mock Department Portal
- **Preview Summary**: Full review of applicant data, selected scheme, and verified attachments.
- **Mock Tracking ID Generation**: Generates official tracking IDs (e.g. `TRACK-893021`).
- **Simulated Department Portal**:
  - Live 4-stage tracking timeline (Submitted → Document Verification → Field Inspection → Sanction Approved).
  - **Officer Simulation Buttons**: Test how government scrutiny officers review, verify documents, and issue sanction orders.
  - **Print Receipt**: Downloadable/printable formal acknowledgement slip.

### 🛡️ Module I: Admin Dashboard
- **Role-Based Access**: Toggle between Citizen View and Admin View from the navbar.
- **Scheme Catalog Oversight**: View, activate, and manage welfare schemes.
- **Dynamic Form JSON Editor**: Live in-browser editor to modify form schemas without touching frontend code.
- **Application Oversight**: View all mock citizen submissions and audit risk reports.
- **Rejection Risk Analytics**: Visual metrics on top rejection drivers (blurry scans, name mismatch, missing RoR).

---

## 3. Technology Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 19 + Vite | Fast, responsive Single Page Application |
| **Styling** | Tailwind CSS v4 | Professional, accessible Indian public service UI |
| **Icons** | Lucide React | High-clarity SVG iconography |
| **Backend** | Python FastAPI | High-performance asynchronous REST API |
| **Database** | SQLite3 | Zero-configuration local database |
| **Computer Vision** | OpenCV + Pillow | Laplacian variance blur detection & image analysis |
| **OCR Engine** | Pytesseract + Heuristic Parser | Text extraction and document field identification |
| **Voice / Speech** | Browser Web Speech API | Dual Hindi (`hi-IN`) & English speech-to-text & TTS |

---

## 4. Curated Scheme Catalog (Sample Dataset)

The application comes pre-loaded in SQLite with 8 realistic welfare schemes:
1. **PM-KISAN**: Pradhan Mantri Kisan Samman Nidhi (₹6,000/yr DBT to farmers).
2. **PMAY-G**: Pradhan Mantri Awas Yojana - Gramin (₹1,20,000 pucca house assistance).
3. **NSP-POSTMATRIC**: Post-Matric Scholarship for SC/ST/OBC/Minority students.
4. **IGNOAPS**: Indira Gandhi National Old Age Pension Scheme (₹1,000 - ₹2,500/mo).
5. **PM-JAY**: Ayushman Bharat Jan Arogya Yojana (₹5 Lakh cashless health cover).
6. **PM-DIVYANG**: Divyangjan Social Security Pension (Disability financial support).
7. **PM-UJJWALA**: Pradhan Mantri Ujjwala 2.0 (Free LPG cylinder & gas stove for women).
8. **PM-MUDRA**: Pradhan Mantri MUDRA Yojana (Collateral-free business loan up to ₹10 Lakh).

---

## 5. Getting Started & Local Setup

### Prerequisites
- **Python**: 3.10+ installed
- **Node.js**: v18+ installed

### Step 1: Clone or Navigate to the Project Directory
```powershell
cd C:\Users\ASUS\.gemini\antigravity\scratch\yojnamitraa
```

### Step 2: Install Python Backend Dependencies
```powershell
cd backend
python -m pip install -r requirements.txt
# (fastapi, uvicorn, opencv-python, pillow, pytesseract, python-multipart)
```

### Step 3: Run the Automated Verification Suite
Verify all 10 core modules with the test script:
```powershell
python test_backend.py
```

### Step 4: Launch the Full Application
You can run both Backend and Frontend in one command:
```powershell
cd ..
python run_yojnamitraa.py
```

Or run them individually in two terminal windows:

**Terminal 1 (Backend):**
```powershell
cd backend
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

**Terminal 2 (Frontend):**
```powershell
cd frontend
npm run dev
```

Open your browser at **http://localhost:5173**.
Backend API documentation is available at **http://127.0.0.1:8000/docs**.

---

## 6. Directory Structure

```
yojnamitraa/
├── backend/
│   ├── main.py                     # FastAPI routes & middleware
│   ├── database.py                 # SQLite schema & database queries
│   ├── schemes_data.py             # Curated scheme catalog & JSON form schemas
│   ├── eligibility_engine.py       # Rule-based matching engine
│   ├── document_engine.py          # OpenCV blur detection & OCR parser
│   ├── form_engine.py              # Configuration-driven dynamic form generator
│   ├── rejection_risk.py           # Pre-submission quality & rejection checker
│   ├── voice_service.py            # Multilingual voice dialogue helper
│   ├── test_backend.py             # Automated end-to-end verification suite
│   ├── requirements.txt            # Python dependencies
│   ├── yojnamitraa.db              # SQLite persistent database file
│   └── uploads/                    # Uploaded citizen documents & previews
├── frontend/
│   ├── src/
│   │   ├── context/
│   │   │   └── LanguageContext.jsx # Hindi/English toggle & Web Speech API hook
│   │   ├── components/
│   │   │   ├── Logo.jsx            # SVG YojnaMitraa handshake emblem
│   │   │   ├── Navbar.jsx          # Header with voice launcher & role switcher
│   │   │   ├── CitizenDashboard.jsx# Module A: Welcome & scheme recommendation cards
│   │   │   ├── OnboardingModal.jsx # Module B: Multi-step profile wizard with voice
│   │   │   ├── SchemeDetailModal.jsx# Module C: Scheme breakdown & rule explanations
│   │   │   ├── DocumentUploadModal.jsx# Module D: OCR, blur score & 1-click test cards
│   │   │   ├── DynamicApplicationForm.jsx# Module E: JSON-driven dynamic form
│   │   │   ├── RejectionRiskReport.jsx# Module F: Severity report & remediation
│   │   │   ├── HindiVoiceAssistant.jsx# Module G: Conversational voice assistant
│   │   │   ├── ApplicationPreviewModal.jsx# Module H: Voice read-back & mock submission
│   │   │   ├── TrackingPortal.jsx  # Module H: Simulated department gateway & timeline
│   │   │   └── AdminDashboard.jsx  # Module I: Scheme catalog & JSON editor
│   │   ├── translations.js         # Comprehensive Hindi & English dictionaries
│   │   ├── App.jsx                 # Main application state orchestration
│   │   └── index.css               # Tailwind CSS v4 styling & audio animations
│   ├── vite.config.js              # Vite configuration & backend proxy
│   └── package.json                # Frontend dependencies
├── run_yojnamitraa.py              # Unified single-command launcher
└── README.md                       # Documentation & setup guide
```

---

## 7. Hackathon Demo Walkthrough (for Judges)

1. **Language & Profile**: Open http://localhost:5173. The interface defaults to Hindi (or click "English").
2. **Citizen Assessment**: Click **"मेरे लिए योजनाएं खोजें"** (Find Schemes for Me). Notice the 4-step onboarding wizard. Click the microphone button beside any field to speak in Hindi or English.
3. **Transparent Matching**: Observe how PM-KISAN, PMAY-G, and Ayushman Bharat are ranked with transparent match percentages (e.g., 100% Highly Eligible) and detailed satisfied condition breakdowns.
4. **Scheme Selection**: Click **"विवरण एवं नियम देखें"** on PM-KISAN to see benefits and required documents.
5. **Document Verification**: Click **"योजनामित्रा से आवेदन करें"**. Click **"📄 नमूना आधार कार्ड"** or **"⚠️ धुंधला दस्तावेज़"** to test live OpenCV sharpness scores (Laplacian variance), masked Aadhaar numbers, and name similarity matching.
6. **Dynamic Form**: Proceed to form preparation. The form is generated dynamically from the scheme's JSON configuration and pre-filled from the citizen's profile.
7. **Rejection-Risk Checker**: Submit the form to trigger the pre-submission audit. Review detected issues, severity ratings, and actionable suggestions.
8. **Voice Read-Back**: In the preview modal, click **"🔊 बोलकर सुनें"** to hear the browser read back the applicant's name and DBT account details.
9. **Simulated Submission**: Click **"पुष्टि करें एवं विभाग को भेजें"**. Confetti triggers and a unique tracking ID (`TRACK-XXXXXX`) is generated.
10. **Department Tracking & Admin Controls**: Experience the live 4-stage tracking timeline. Use the interactive officer buttons to simulate L1 document verification and final sanction order approval. Switch to **Admin View** to inspect received applications or edit form schemas live in JSON!

---

*Developed with ❤️ to empower every Indian citizen with simplified, dignified access to government welfare.*
