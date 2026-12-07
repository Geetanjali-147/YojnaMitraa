"""
YojnaMitraa - Schemes Database & Form Schema Specifications
Curated catalog of major Central and State Government Welfare Schemes
with declarative eligibility rules and dynamic JSON form schemas.
"""

INITIAL_SCHEMES = [
    {
        "code": "PM-KISAN",
        "name_en": "PM Kisan Samman Nidhi Yojana",
        "name_hi": "प्रधानमंत्री किसान सम्मान निधि योजना",
        "department_en": "Department of Agriculture and Farmers Welfare",
        "department_hi": "कृषि एवं किसान कल्याण विभाग",
        "category": "Agriculture",
        "description_en": "Direct income support of ₹6,000 per year in three equal installments to all landholding farmer families across India.",
        "description_hi": "देश भर के सभी भूमिधारक किसान परिवारों को तीन समान किश्तों में ₹6,000 प्रति वर्ष की प्रत्यक्ष आय सहायता।",
        "benefits_en": "₹6,000 annually credited directly via DBT in 3 installments of ₹2,000 each into Aadhaar-linked bank accounts.",
        "benefits_hi": "₹6,000 वार्षिक, सीधे आधार से जुड़े बैंक खातों में ₹2,000 की 3 किश्तों में डीबीटी द्वारा हस्तांतरित।",
        "rules": {
            "required_fields": ["is_farmer", "land_holding_acres"],
            "conditions": [
                {"field": "is_farmer", "operator": "==", "value": True, "label_en": "Must be an active landholder/farmer", "label_hi": "सक्रिय भूमिधारक/किसान होना चाहिए", "weight": 40},
                {"field": "land_holding_acres", "operator": ">", "value": 0, "label_en": "Must possess cultivable land", "label_hi": "खेती योग्य भूमि होनी चाहिए", "weight": 30},
                {"field": "annual_income", "operator": "<=", "value": 400000, "label_en": "Annual family income not in high-tax bracket (<= ₹4,00,000)", "label_hi": "वार्षिक पारिवारिक आय ₹4,00,000 से अधिक न हो", "weight": 20},
                {"field": "age", "operator": ">=", "value": 18, "label_en": "Applicant must be an adult (18+ years)", "label_hi": "आवेदक की आयु 18 वर्ष या उससे अधिक होनी चाहिए", "weight": 10}
            ]
        },
        "required_docs": [
            {"doc_type": "aadhaar", "name_en": "Aadhaar Card", "name_hi": "आधार कार्ड", "mandatory": True},
            {"doc_type": "land_record", "name_en": "Land Ownership Record / Khasra-Khatauni (RoR)", "name_hi": "भूमि स्वामित्व रिकॉर्ड / खसरा-खतौनी", "mandatory": True},
            {"doc_type": "bank_passbook", "name_en": "Bank Passbook (Aadhaar Seeded)", "name_hi": "बैंक पासबुक (आधार से जुड़ा)", "mandatory": True}
        ],
        "official_url": "https://pmkisan.gov.in",
        "application_procedure_en": "1. Verify Aadhaar e-KYC. 2. Upload Khasra/Khatauni land records. 3. Enter IFSC & Aadhaar-seeded bank account. 4. Verification by Patwari/Nodal Officer.",
        "application_procedure_hi": "1. आधार ई-केवाईसी सत्यापित करें। 2. खसरा/खतौनी भूमि रिकॉर्ड अपलोड करें। 3. बैंक खाता विवरण दर्ज करें। 4. पटवारी/नोडल अधिकारी द्वारा सत्यापन।",
        "form_schema": {
            "title": "PM Kisan Samman Nidhi Application",
            "sections": [
                {
                    "title": "Farmer & Land Identification",
                    "fields": [
                        {"name": "applicant_name", "label": "Farmer Full Name", "type": "text", "required": True, "mapped_from": "name"},
                        {"name": "aadhaar_number", "label": "Aadhaar Number (12 Digits)", "type": "text", "required": True, "pattern": "^[0-9]{12}$", "placeholder": "1234 5678 9012"},
                        {"name": "state", "label": "State", "type": "text", "required": True, "mapped_from": "state"},
                        {"name": "district", "label": "District", "type": "text", "required": True, "mapped_from": "district"},
                        {"name": "sub_district", "label": "Tehsil / Taluka", "type": "text", "required": True, "placeholder": "e.g. Sadar Tehsil"},
                        {"name": "village", "label": "Village Name", "type": "text", "required": True, "placeholder": "e.g. Rampur"},
                        {"name": "khasra_no", "label": "Khasra / Dag No.", "type": "text", "required": True, "placeholder": "e.g. 142/3"},
                        {"name": "khata_no", "label": "Khatauni / Account No.", "type": "text", "required": True, "placeholder": "e.g. 88"},
                        {"name": "land_area", "label": "Land Area (in Hectares/Acres)", "type": "number", "required": True, "mapped_from": "land_holding_acres"}
                    ]
                },
                {
                    "title": "Bank Account for Direct Benefit Transfer (DBT)",
                    "fields": [
                        {"name": "bank_name", "label": "Bank Name", "type": "text", "required": True, "placeholder": "e.g. State Bank of India"},
                        {"name": "account_number", "label": "Bank Account Number", "type": "text", "required": True, "placeholder": "319800010001234"},
                        {"name": "ifsc_code", "label": "Bank IFSC Code", "type": "text", "required": True, "placeholder": "SBIN0001234"}
                    ]
                }
            ]
        }
    },
    {
        "code": "PMAY-G",
        "name_en": "Pradhan Mantri Awas Yojana - Gramin",
        "name_hi": "प्रधानमंत्री आवास योजना - ग्रामीण",
        "department_en": "Ministry of Rural Development",
        "department_hi": "ग्रामीण विकास मंत्रालय",
        "category": "Housing",
        "description_en": "Financial assistance of up to ₹1,20,000 in plain areas and ₹1,30,000 in hilly/difficult areas for homeless and households living in kutcha/dilapidated houses in rural areas.",
        "description_hi": "ग्रामीण क्षेत्रों में बेघर एवं कच्चे/जीर्ण-शीर्ण मकानों में रहने वाले परिवारों को मैदानी क्षेत्रों में ₹1,20,000 एवं पहाड़ी क्षेत्रों में ₹1,30,000 तक की वित्तीय सहायता।",
        "benefits_en": "Unit assistance of ₹1.20 Lakh in plain areas + ₹12,000 for toilet construction under Swachh Bharat Mission + 90/95 days of unskilled wage under MGNREGS.",
        "benefits_hi": "मैदानी क्षेत्रों में ₹1.20 लाख सहायता + शौचालय निर्माण हेतु ₹12,000 + मनरेगा के तहत 90/95 दिनों का अकुशल मजदूरी लाभ।",
        "rules": {
            "required_fields": ["residence_type", "annual_income"],
            "conditions": [
                {"field": "residence_type", "operator": "==", "value": "rural", "label_en": "Must reside in a rural area", "label_hi": "ग्रामीण क्षेत्र का निवासी होना चाहिए", "weight": 35},
                {"field": "annual_income", "operator": "<=", "value": 300000, "label_en": "Annual household income <= ₹3,00,000", "label_hi": "वार्षिक पारिवारिक आय ₹3,00,000 या कम होनी चाहिए", "weight": 35},
                {"field": "bpl_card_holder", "operator": "==", "value": True, "label_en": "Deprived category / BPL or SECC listed family", "label_hi": "बीपीएल/एसईसीसी वंचित श्रेणी का परिवार", "weight": 20},
                {"field": "age", "operator": ">=", "value": 18, "label_en": "Applicant must be an adult", "label_hi": "आवेदक वयस्क होना चाहिए", "weight": 10}
            ]
        },
        "required_docs": [
            {"doc_type": "aadhaar", "name_en": "Aadhaar Card of Head of Family", "name_hi": "परिवार के मुखिया का आधार कार्ड", "mandatory": True},
            {"doc_type": "bpl_card", "name_en": "Ration Card / BPL / SECC Deprivation Certificate", "name_hi": "राशन कार्ड / बीपीएल प्रमाणपत्र", "mandatory": True},
            {"doc_type": "income_cert", "name_en": "Income Certificate", "name_hi": "आय प्रमाणपत्र", "mandatory": True},
            {"doc_type": "bank_passbook", "name_en": "Bank Account Passbook", "name_hi": "बैंक पासबुक", "mandatory": True}
        ],
        "official_url": "https://pmayg.nic.in",
        "application_procedure_en": "1. Gram Sabha verification of kutcha dwelling. 2. Geo-tagging of existing kutcha house. 3. Sanction letter generation. 4. Release in 3 geo-tagged construction stages.",
        "application_procedure_hi": "1. ग्राम सभा द्वारा कच्चे आवास का सत्यापन। 2. वर्तमान कच्चे घर की जियो-टैगिंग। 3. स्वीकृति पत्र जारी। 4. निर्माण चरणों के अनुसार 3 किस्तों में भुगतान।",
        "form_schema": {
            "title": "PMAY-G Housing Assistance Application",
            "sections": [
                {
                    "title": "Beneficiary & Dwelling Details",
                    "fields": [
                        {"name": "applicant_name", "label": "Applicant Name", "type": "text", "required": True, "mapped_from": "name"},
                        {"name": "ration_card_no", "label": "Ration / SECC Card Number", "type": "text", "required": True, "placeholder": "BPL-8742910"},
                        {"name": "existing_house_type", "label": "Current House Type", "type": "select", "options": ["Kutcha (Thatched/Mud)", "Dilapidated", "No Permanent Shelter"], "required": True},
                        {"name": "family_members_count", "label": "Total Family Members", "type": "number", "required": True, "mapped_from": "family_size"},
                        {"name": "village_gram_panchayat", "label": "Gram Panchayat", "type": "text", "required": True, "placeholder": "e.g. Bilaspur Gram Panchayat"}
                    ]
                },
                {
                    "title": "Income Details",
                    "fields": [
                        {"name": "income_cert_no", "label": "Income Certificate Number", "type": "text", "required": False, "placeholder": "e.g. INC/2026/89412"},
                        {"name": "annual_income", "label": "Annual Household Income (₹)", "type": "number", "required": True, "placeholder": "e.g. 96000"}
                    ]
                },
                {
                    "title": "Direct Benefit Transfer (DBT) Bank Details",
                    "fields": [
                        {"name": "bank_name", "label": "Bank Name", "type": "text", "required": True, "placeholder": "e.g. Punjab National Bank"},
                        {"name": "account_number", "label": "Bank Account Number", "type": "text", "required": True},
                        {"name": "ifsc_code", "label": "IFSC Code", "type": "text", "required": True}
                    ]
                }
            ]
        }
    },
    {
        "code": "NSP-POSTMATRIC",
        "name_en": "Post-Matric Scholarship for SC/ST/OBC/Minority Students",
        "name_hi": "अनुसूचित जाति/जनजाति/पिछड़ा वर्ग हेतु पोस्ट-मैट्रिक छात्रवृत्ति",
        "department_en": "Ministry of Social Justice and Empowerment / NSP",
        "department_hi": "सामाजिक न्याय एवं अधिकारिता मंत्रालय / राष्ट्रीय छात्रवृत्ति पोर्टल",
        "category": "Education",
        "description_en": "Government scholarship offering 100% tuition reimbursement and monthly maintenance allowances to students pursuing Class 11, 12, ITI, Diploma, Undergraduate and Postgraduate studies.",
        "description_hi": "कक्षा 11वीं, 12वीं, आईटीआई, डिप्लोमा, स्नातक एवं स्नातकोत्तर की पढ़ाई कर रहे छात्रों को 100% शिक्षण शुल्क प्रतिपूर्ति एवं मासिक भत्ता।",
        "benefits_en": "Complete academic tuition fee waiver + ₹4,000 to ₹13,500 annual maintenance allowance depending on course group.",
        "benefits_hi": "पूर्ण शैक्षणिक शुल्क प्रतिपूर्ति + पाठ्यक्रम के आधार पर ₹4,000 से ₹13,500 तक वार्षिक रख-रखाव भत्ता।",
        "rules": {
            "required_fields": ["is_student", "annual_income", "caste_category"],
            "conditions": [
                {"field": "is_student", "operator": "==", "value": True, "label_en": "Must be currently enrolled student (Class 11+)", "label_hi": "कक्षा 11वीं या उच्च कक्षा में नामांकित छात्र होना चाहिए", "weight": 35},
                {"field": "annual_income", "operator": "<=", "value": 250000, "label_en": "Annual parental income <= ₹2,50,000", "label_hi": "वार्षिक पारिवारिक आय ₹2,50,000 या कम होनी चाहिए", "weight": 35},
                {"field": "caste_category", "operator": "in", "value": ["SC", "ST", "OBC", "EWS", "Minority"], "label_en": "Eligible category (SC / ST / OBC / EWS / Minority)", "label_hi": "पात्र वर्ग (SC / ST / OBC / EWS / अल्पसंख्यक)", "weight": 20},
                {"field": "age", "operator": ">=", "value": 15, "label_en": "Student age 15 or above", "label_hi": "छात्र की आयु 15 वर्ष या अधिक होनी चाहिए", "weight": 10}
            ]
        },
        "required_docs": [
            {"doc_type": "aadhaar", "name_en": "Student Aadhaar Card", "name_hi": "छात्र का आधार कार्ड", "mandatory": True},
            {"doc_type": "income_cert", "name_en": "Competent Authority Income Certificate", "name_hi": "सक्षम प्राधिकारी द्वारा जारी आय प्रमाणपत्र", "mandatory": True},
            {"doc_type": "caste_cert", "name_en": "Caste Certificate", "name_hi": "जाति प्रमाणपत्र", "mandatory": True},
            {"doc_type": "marksheet", "name_en": "Previous Year Qualifying Marksheet", "name_hi": "गत वर्ष की अंकतालिका", "mandatory": True},
            {"doc_type": "fee_receipt", "name_en": "Current Year College/School Fee Receipt", "name_hi": "चालू सत्र की संस्थान शुल्क रसीद", "mandatory": True},
            {"doc_type": "bank_passbook", "name_en": "Student Bank Passbook", "name_hi": "छात्र की बैंक पासबुक", "mandatory": True}
        ],
        "official_url": "https://scholarships.gov.in",
        "application_procedure_en": "1. Register with OTR on NSP Portal. 2. Fill Academic and Fee Details. 3. Upload Income and Caste Certificates. 4. Institute L1 and District L2 verification.",
        "application_procedure_hi": "1. एनएसपी पोर्टल पर ओटीआर पंजीकरण। 2. शैक्षणिक एवं शुल्क विवरण भरें। 3. आय व जाति प्रमाणपत्र अपलोड करें। 4. संस्थान एवं जिला स्तरीय सत्यापन।",
        "form_schema": {
            "title": "NSP Post-Matric Scholarship Form",
            "sections": [
                {
                    "title": "Student & Academic Information",
                    "fields": [
                        {"name": "applicant_name", "label": "Student Name", "type": "text", "required": True, "mapped_from": "name"},
                        {"name": "institute_name", "label": "College / University Name", "type": "text", "required": True, "placeholder": "e.g. Government Degree College"},
                        {"name": "course_name", "label": "Course / Degree", "type": "select", "options": ["B.A. / B.Sc / B.Com", "B.Tech / Engineering", "Diploma / Polytechnic", "Postgraduate (M.A./M.Sc)", "Class 11 / 12"], "required": True},
                        {"name": "current_year", "label": "Current Year of Study", "type": "select", "options": ["1st Year", "2nd Year", "3rd Year", "4th Year"], "required": True},
                        {"name": "previous_percentage", "label": "Previous Examination Percentage (%)", "type": "number", "required": True, "placeholder": "e.g. 74.5"},
                        {"name": "annual_tuition_fee", "label": "Annual Tuition Fee Paid (₹)", "type": "number", "required": True, "placeholder": "e.g. 8500"}
                    ]
                },
                {
                    "title": "Income Details",
                    "fields": [
                        {"name": "income_cert_no", "label": "Income Certificate Number", "type": "text", "required": False, "placeholder": "e.g. INC/2026/89412"},
                        {"name": "annual_income", "label": "Annual Family Income (₹)", "type": "number", "required": True, "placeholder": "e.g. 96000"}
                    ]
                },
                {
                    "title": "Bank Account for Scholarship DBT",
                    "fields": [
                        {"name": "bank_name", "label": "Bank Name", "type": "text", "required": True},
                        {"name": "account_number", "label": "Student's Bank Account Number", "type": "text", "required": True},
                        {"name": "ifsc_code", "label": "Bank IFSC Code", "type": "text", "required": True}
                    ]
                }
            ]
        }
    },
    {
        "code": "IGNOAPS",
        "name_en": "Indira Gandhi National Old Age Pension Scheme",
        "name_hi": "इंदिरा गांधी राष्ट्रीय वृद्धावस्था पेंशन योजना",
        "department_en": "Ministry of Rural Development / Social Welfare",
        "department_hi": "ग्रामीण विकास मंत्रालय / समाज कल्याण विभाग",
        "category": "Social Security",
        "description_en": "Non-contributory monthly pension provided to senior citizens aged 60 and above living below the poverty line to ensure dignified living and economic security.",
        "description_hi": "गरीबी रेखा से नीचे जीवनयापन करने वाले 60 वर्ष या उससे अधिक आयु के वरिष्ठ नागरिकों को गरिमापूर्ण जीवन एवं आर्थिक सुरक्षा हेतु मासिक पेंशन।",
        "benefits_en": "Monthly pension of ₹1,000 to ₹2,500 (Central + State top-up) directly credited into senior citizen's bank/post office account.",
        "benefits_hi": "₹1,000 से ₹2,500 प्रति माह (केंद्र + राज्य अंश) सीधे वरिष्ठ नागरिक के बैंक/डाकघर खाते में हस्तांतरित।",
        "rules": {
            "required_fields": ["age", "annual_income"],
            "conditions": [
                {"field": "age", "operator": ">=", "value": 60, "label_en": "Applicant age must be 60 years or above", "label_hi": "आवेदक की आयु 60 वर्ष या अधिक होनी चाहिए", "weight": 40},
                {"field": "annual_income", "operator": "<=", "value": 200000, "label_en": "Annual household income <= ₹2,00,000", "label_hi": "वार्षिक पारिवारिक आय ₹2,00,000 या कम होनी चाहिए", "weight": 35},
                {"field": "bpl_card_holder", "operator": "==", "value": True, "label_en": "Must hold BPL card / Antyodaya Ration Card", "label_hi": "बीपीएल / अंत्योदय राशन कार्ड धारक होना चाहिए", "weight": 25}
            ]
        },
        "required_docs": [
            {"doc_type": "aadhaar", "name_en": "Aadhaar Card (Age Proof)", "name_hi": "आधार कार्ड (आयु प्रमाण)", "mandatory": True},
            {"doc_type": "bpl_card", "name_en": "BPL / Ration Card", "name_hi": "बीपीएल / राशन कार्ड", "mandatory": True},
            {"doc_type": "residence_cert", "name_en": "Domicile / Residence Certificate", "name_hi": "मूल निवास प्रमाणपत्र", "mandatory": True},
            {"doc_type": "bank_passbook", "name_en": "Single Bank Account Passbook", "name_hi": "एकल बैंक खाता पासबुक", "mandatory": True}
        ],
        "official_url": "https://nsap.nic.in",
        "application_procedure_en": "1. Submit age and BPL eligibility proof. 2. Verification by Block Development Officer (BDO) / Tahsildar. 3. Sanction order and PPO allotment.",
        "application_procedure_hi": "1. आयु एवं बीपीएल पात्रता प्रमाण प्रस्तुत करें। 2. बीडीओ / तहसीलदार द्वारा सत्यापन। 3. पेंशन स्वीकृति आदेश एवं पीपीओ आवंटन।",
        "form_schema": {
            "title": "Old Age Pension Application Form",
            "sections": [
                {
                    "title": "Senior Citizen Personal Profile",
                    "fields": [
                        {"name": "applicant_name", "label": "Full Name", "type": "text", "required": True, "mapped_from": "name"},
                        {"name": "dob", "label": "Date of Birth", "type": "date", "required": True, "mapped_from": "dob"},
                        {"name": "ration_card_no", "label": "BPL / Antyodaya Card Number", "type": "text", "required": True, "placeholder": "e.g. BPL-992144"},
                        {"name": "living_status", "label": "Living Arrangement", "type": "select", "options": ["Living with Family", "Living Alone / Destitute", "Old Age Home"], "required": True}
                    ]
                },
                {
                    "title": "Pension Disbursal Account",
                    "fields": [
                        {"name": "bank_name", "label": "Bank / Post Office Name", "type": "text", "required": True},
                        {"name": "account_number", "label": "Account Number", "type": "text", "required": True},
                        {"name": "ifsc_code", "label": "IFSC Code", "type": "text", "required": True}
                    ]
                }
            ]
        }
    },
    {
        "code": "PM-JAY",
        "name_en": "Ayushman Bharat - PM Jan Arogya Yojana",
        "name_hi": "आयुष्मान भारत - प्रधानमंत्री जन आरोग्य योजना",
        "department_en": "National Health Authority",
        "department_hi": "राष्ट्रीय स्वास्थ्य प्राधिकरण",
        "category": "Healthcare",
        "description_en": "World's largest government-funded healthcare assurance scheme offering cashless hospital treatment of up to ₹5 Lakh per family per year across 28,000+ empaneled hospitals.",
        "description_hi": "विश्व की सबसे बड़ी स्वास्थ्य बीमा योजना, जिसके तहत प्रति वर्ष प्रति परिवार ₹5 लाख तक का कैशलेस अस्पताल उपचार 28,000 से अधिक संबद्ध अस्पतालों में उपलब्ध है।",
        "benefits_en": "₹5,00,000 health cover per family per year covering secondary and tertiary hospitalization, medicines, diagnostics, and ICU charges.",
        "benefits_hi": "प्रति परिवार प्रति वर्ष ₹5,00,000 का मुफ्त स्वास्थ्य कवर, जिसमें अस्पताल भर्ती, दवाएं, जांच और आईसीयू शुल्क शामिल हैं।",
        "rules": {
            "required_fields": ["annual_income"],
            "conditions": [
                {"field": "annual_income", "operator": "<=", "value": 500000, "label_en": "Family annual income <= ₹5,00,000 (or SECC listed)", "label_hi": "पारिवारिक वार्षिक आय ₹5,00,000 या कम", "weight": 50},
                {"field": "bpl_card_holder", "operator": "==", "value": True, "label_en": "Priority beneficiary / Ration card holder", "label_hi": "प्राथमिकता प्राप्त / राशन कार्ड धारक परिवार", "weight": 50}
            ]
        },
        "required_docs": [
            {"doc_type": "aadhaar", "name_en": "Aadhaar Card of all family members", "name_hi": "परिवार के सभी सदस्यों के आधार कार्ड", "mandatory": True},
            {"doc_type": "ration_card", "name_en": "Ration Card / Family Samagra ID", "name_hi": "राशन कार्ड / परिवार समग्र आईडी", "mandatory": True}
        ],
        "official_url": "https://beneficiary.nha.gov.in",
        "application_procedure_en": "1. Search family in SECC/NFSA database. 2. Complete biometric or Aadhaar OTP e-KYC. 3. Instant Ayushman Golden Card download.",
        "application_procedure_hi": "1. राशन कार्ड या आधार से परिवार खोजें। 2. आधार बायोमेट्रिक/ओटीपी ई-केवाईसी पूर्ण करें। 3. तत्काल आयुष्मान कार्ड डाउनलोड करें।",
        "form_schema": {
            "title": "Ayushman Golden Card Application",
            "sections": [
                {
                    "title": "Beneficiary Family Details",
                    "fields": [
                        {"name": "applicant_name", "label": "Head of Family Name", "type": "text", "required": True, "mapped_from": "name"},
                        {"name": "ration_card_no", "label": "NFSA Ration Card Number", "type": "text", "required": True},
                        {"name": "family_members_count", "label": "Number of Beneficiary Family Members", "type": "number", "required": True, "mapped_from": "family_size"},
                        {"name": "mobile_number", "label": "Aadhaar Linked Mobile Number", "type": "text", "required": True, "pattern": "^[0-9]{10}$"}
                    ]
                }
            ]
        }
    },
    {
        "code": "PM-DIVYANG",
        "name_en": "Divyangjan Social Security Pension Scheme",
        "name_hi": "दिव्यांगजन सामाजिक सुरक्षा पेंशन योजना",
        "department_en": "Department of Empowerment of Persons with Disabilities",
        "department_hi": "दिव्यांगजन सशक्तिकरण विभाग",
        "category": "Disability Welfare",
        "description_en": "Financial security scheme providing a monthly disability pension and aids to persons with 40% or more benchmark disabilities.",
        "description_hi": "40% या उससे अधिक दिव्यांगता वाले विशेष योग्यजनों को सम्मानजनक जीवन एवं आर्थिक सुरक्षा हेतु मासिक पेंशन।",
        "benefits_en": "Monthly pension of ₹1,500 to ₹3,000 + assistive aids and appliances support under ADIP scheme.",
        "benefits_hi": "₹1,500 से ₹3,000 प्रति माह पेंशन + एडिप योजना के तहत सहायक उपकरण सहायता।",
        "rules": {
            "required_fields": ["has_disability", "disability_percent"],
            "conditions": [
                {"field": "has_disability", "operator": "==", "value": True, "label_en": "Must have benchmark disability", "label_hi": "दिव्यांगता श्रेणी होनी चाहिए", "weight": 40},
                {"field": "disability_percent", "operator": ">=", "value": 40, "label_en": "Disability percentage must be 40% or higher", "label_hi": "दिव्यांगता का प्रतिशत 40% या अधिक होना चाहिए", "weight": 35},
                {"field": "annual_income", "operator": "<=", "value": 250000, "label_en": "Annual family income <= ₹2,50,000", "label_hi": "वार्षिक पारिवारिक आय ₹2,50,000 या कम होनी चाहिए", "weight": 25}
            ]
        },
        "required_docs": [
            {"doc_type": "disability_cert", "name_en": "UDID Card / Medical Board Disability Certificate (40%+)", "name_hi": "यूडीआईडी कार्ड / मेडिकल बोर्ड दिव्यांगता प्रमाणपत्र", "mandatory": True},
            {"doc_type": "aadhaar", "name_en": "Aadhaar Card", "name_hi": "आधार कार्ड", "mandatory": True},
            {"doc_type": "income_cert", "name_en": "Income Certificate", "name_hi": "आय प्रमाणपत्र", "mandatory": True},
            {"doc_type": "bank_passbook", "name_en": "Bank Passbook", "name_hi": "बैंक पासबुक", "mandatory": True}
        ],
        "official_url": "https://swavlambancard.gov.in",
        "application_procedure_en": "1. Verify UDID number. 2. Medical officer verification. 3. Social welfare officer sanction.",
        "application_procedure_hi": "1. यूडीआईडी नंबर सत्यापित करें। 2. चिकित्सा अधिकारी द्वारा सत्यापन। 3. समाज कल्याण अधिकारी द्वारा स्वीकृति।",
        "form_schema": {
            "title": "Divyangjan Pension Application",
            "sections": [
                {
                    "title": "Disability & Personal Details",
                    "fields": [
                        {"name": "applicant_name", "label": "Full Name", "type": "text", "required": True, "mapped_from": "name"},
                        {"name": "udid_number", "label": "UDID Card / Enrollment Number", "type": "text", "required": True, "placeholder": "e.g. DL071011985001234"},
                        {"name": "disability_type", "label": "Disability Category", "type": "select", "options": ["Locomotor / Orthopedic", "Visual Impairment", "Hearing Impairment", "Intellectual", "Multiple Disabilities"], "required": True},
                        {"name": "disability_percent", "label": "Percentage of Disability (%)", "type": "number", "required": True, "mapped_from": "disability_percent"}
                    ]
                },
                {
                    "title": "Income Details",
                    "fields": [
                        {"name": "income_cert_no", "label": "Income Certificate Number", "type": "text", "required": False, "placeholder": "e.g. INC/2026/89412"},
                        {"name": "annual_income", "label": "Annual Household Income (₹)", "type": "number", "required": True, "placeholder": "e.g. 96000"}
                    ]
                },
                {
                    "title": "Direct Benefit Transfer Account",
                    "fields": [
                        {"name": "bank_name", "label": "Bank Name", "type": "text", "required": True},
                        {"name": "account_number", "label": "Account Number", "type": "text", "required": True},
                        {"name": "ifsc_code", "label": "IFSC Code", "type": "text", "required": True}
                    ]
                }
            ]
        }
    },
    {
        "code": "PM-UJJWALA",
        "name_en": "Pradhan Mantri Ujjwala Yojana (2.0)",
        "name_hi": "प्रधानमंत्री उज्ज्वला योजना (2.0)",
        "department_en": "Ministry of Petroleum and Natural Gas",
        "department_hi": "पेट्रोलियम एवं प्राकृतिक गैस मंत्रालय",
        "category": "Energy & Women Welfare",
        "description_en": "Free LPG connection with security deposit waiver, first cylinder refill, and hotplate free of cost to adult women from poor and underprivileged households.",
        "description_hi": "गरीब और वंचित परिवारों की वयस्क महिलाओं को बिना किसी सुरक्षा जमा के मुफ्त एलपीजी गैस कनेक्शन, पहला भरा सिलेंडर और गैस चूल्हा।",
        "benefits_en": "Free deposit-free 14.2kg LPG cylinder connection + First refill + Free gas stove + Target subsidy of ₹300 per refill.",
        "benefits_hi": "जमा-मुक्त 14.2 किग्रा एलपीजी गैस कनेक्शन + पहला सिलेंडर रिफिल मुफ्त + गैस चूल्हा + प्रति रिफिल ₹300 सब्सिडी।",
        "rules": {
            "required_fields": ["gender", "annual_income"],
            "conditions": [
                {"field": "gender", "operator": "==", "value": "female", "label_en": "Applicant must be an adult female (18+ years)", "label_hi": "आवेदक वयस्क महिला (18+ वर्ष) होनी चाहिए", "weight": 40},
                {"field": "annual_income", "operator": "<=", "value": 200000, "label_en": "Annual household income <= ₹2,00,000", "label_hi": "वार्षिक पारिवारिक आय ₹2,00,000 या कम होनी चाहिए", "weight": 35},
                {"field": "bpl_card_holder", "operator": "==", "value": True, "label_en": "BPL / Poor Household category", "label_hi": "बीपीएल / गरीब परिवार श्रेणी", "weight": 25}
            ]
        },
        "required_docs": [
            {"doc_type": "aadhaar", "name_en": "Woman Applicant Aadhaar Card", "name_hi": "महिला आवेदक का आधार कार्ड", "mandatory": True},
            {"doc_type": "ration_card", "name_en": "Ration Card (Household Family Tree)", "name_hi": "राशन कार्ड (पारिवारिक सूची)", "mandatory": True},
            {"doc_type": "bank_passbook", "name_en": "Bank Account Details (Aadhaar Seeded)", "name_hi": "बैंक खाता विवरण (आधार लिंक)", "mandatory": True}
        ],
        "official_url": "https://pmuy.gov.in",
        "application_procedure_en": "1. Submit 14-point declaration. 2. De-duplication check against OMC LPG database. 3. Physical distributor release.",
        "application_procedure_hi": "1. 14 सूत्रीय स्व-घोषणा पत्र जमा करें। 2. गैस वितरण डेटाबेस में डुप्लीकेशन जांच। 3. नजदीकी गैस एजेंसी से कनेक्शन जारी।",
        "form_schema": {
            "title": "Ujjwala 2.0 LPG Connection Application",
            "sections": [
                {
                    "title": "Woman Beneficiary Details",
                    "fields": [
                        {"name": "applicant_name", "label": "Woman Applicant Full Name", "type": "text", "required": True, "mapped_from": "name"},
                        {"name": "aadhaar_number", "label": "Aadhaar Number", "type": "text", "required": True},
                        {"name": "ration_card_no", "label": "Ration Card Number", "type": "text", "required": True},
                        {"name": "preferred_distributor", "label": "Preferred Oil Company", "type": "select", "options": ["Indane (Indian Oil)", "Bharat Gas (BPCL)", "HP Gas (HPCL)"], "required": True}
                    ]
                },
                {
                    "title": "Bank Account for Subsidy Transfer",
                    "fields": [
                        {"name": "bank_name", "label": "Bank Name", "type": "text", "required": True},
                        {"name": "account_number", "label": "Account Number", "type": "text", "required": True},
                        {"name": "ifsc_code", "label": "IFSC Code", "type": "text", "required": True}
                    ]
                }
            ]
        }
    },
    {
        "code": "PM-MUDRA",
        "name_en": "Pradhan Mantri MUDRA Yojana (PMMY)",
        "name_hi": "प्रधानमंत्री मुद्रा योजना (पीएमएमवाई)",
        "department_en": "Ministry of Finance - Department of Financial Services",
        "department_hi": "वित्त मंत्रालय - वित्तीय सेवाएं विभाग",
        "category": "Self-Employment & Business",
        "description_en": "Collateral-free institutional credit of up to ₹10 Lakh to micro and small non-corporate, non-farm enterprises for income generating activities.",
        "description_hi": "आय सृजन गतिविधियों हेतु सूक्ष्म एवं लघु गैर-कॉर्पोरेट, गैर-कृषि उद्यमों को ₹10 लाख तक का बिना गारंटी का संस्थागत ऋण।",
        "benefits_en": "Collateral-free business loan: Shishu (up to ₹50,000), Kishore (₹50,000 to ₹5 Lakh), Tarun (₹5 Lakh to ₹10 Lakh) with affordable interest rate.",
        "benefits_hi": "बिना किसी गारंटी के व्यावसायिक ऋण: शिशु (₹50,000 तक), किशोर (₹50,000 से ₹5 लाख), तरुण (₹5 लाख से ₹10 लाख)।",
        "rules": {
            "required_fields": ["age", "occupation"],
            "conditions": [
                {"field": "age", "operator": ">=", "value": 18, "label_en": "Applicant must be at least 18 years old", "label_hi": "आवेदक की आयु न्यूनतम 18 वर्ष होनी चाहिए", "weight": 35},
                {"field": "occupation", "operator": "in", "value": ["self_employed", "artisan", "business", "vendor", "trader"], "label_en": "Small business owner, vendor, artisan, or self-employed", "label_hi": "छोटा व्यवसायी, विक्रेता, कारीगर या स्वरोजगार", "weight": 40},
                {"field": "annual_income", "operator": "<=", "value": 1000000, "label_en": "Micro or small enterprise turnover bracket", "label_hi": "सूक्ष्म या लघु उद्यम सीमा", "weight": 25}
            ]
        },
        "required_docs": [
            {"doc_type": "aadhaar", "name_en": "Aadhaar Card / Voter ID", "name_hi": "आधार कार्ड / मतदाता पहचान पत्र", "mandatory": True},
            {"doc_type": "business_proof", "name_en": "Business Address Proof / Udyam Registration", "name_hi": "व्यवसाय प्रमाण / उद्यम पंजीकरण", "mandatory": True},
            {"doc_type": "bank_statement", "name_en": "Last 6 Months Bank Statement", "name_hi": "पिछले 6 महीने का बैंक स्टेटमेंट", "mandatory": True}
        ],
        "official_url": "https://mudra.org.in",
        "application_procedure_en": "1. Prepare business proposal. 2. Submit Mudra application to any commercial or rural bank. 3. Loan appraisal and disbursal into Mudra card.",
        "application_procedure_hi": "1. व्यावसायिक प्रस्ताव तैयार करें। 2. किसी भी वाणिज्यिक अथवा ग्रामीण बैंक में मुद्रा आवेदन जमा करें। 3. ऋण मूल्यांकन एवं मुद्रा कार्ड जारी।",
        "form_schema": {
            "title": "MUDRA Loan Application Form",
            "sections": [
                {
                    "title": "Business & Enterprise Profile",
                    "fields": [
                        {"name": "applicant_name", "label": "Entrepreneur Name", "type": "text", "required": True, "mapped_from": "name"},
                        {"name": "enterprise_name", "label": "Business / Enterprise Name", "type": "text", "required": True, "placeholder": "e.g. Sharma Grocery Store"},
                        {"name": "mudra_category", "label": "Mudra Loan Category", "type": "select", "options": ["Shishu (Up to ₹50,000)", "Kishore (₹50,001 to ₹5,00,000)", "Tarun (₹5,00,001 to ₹10,00,000)"], "required": True},
                        {"name": "loan_amount_requested", "label": "Requested Loan Amount (₹)", "type": "number", "required": True, "placeholder": "50000"},
                        {"name": "business_activity", "label": "Activity / Trade Description", "type": "text", "required": True, "placeholder": "Retail shop, Tailoring, Food stall..."}
                    ]
                },
                {
                    "title": "Current Bank Account",
                    "fields": [
                        {"name": "bank_name", "label": "Preferred Bank / Branch", "type": "text", "required": True},
                        {"name": "account_number", "label": "Existing Account Number", "type": "text", "required": True},
                        {"name": "ifsc_code", "label": "IFSC Code", "type": "text", "required": True}
                    ]
                }
            ]
        }
    }
]
