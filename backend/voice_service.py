"""
YojnaMitraa Voice Assistance Helper
Provides dialogue trees, conversational prompts, Hindi/English translations,
and structured voice confirmation speech scripts.
"""

from typing import Dict, Any, List

ONBOARDING_VOICE_STEPS = [
    {
        "id": "name",
        "question_en": "What is your full name as per Aadhaar?",
        "question_hi": "कृपया अपना पूरा नाम बताएं जैसा कि आधार कार्ड में है?",
        "field": "name",
        "type": "text"
    },
    {
        "id": "age",
        "question_en": "What is your age?",
        "question_hi": "आपकी आयु कितनी है?",
        "field": "age",
        "type": "number"
    },
    {
        "id": "location",
        "question_en": "Which state and district do you reside in?",
        "question_hi": "आप किस राज्य और जिले में रहते हैं?",
        "field": "state",
        "type": "text"
    },
    {
        "id": "residence_type",
        "question_en": "Do you live in a rural village or an urban city area?",
        "question_hi": "क्या आप ग्रामीण गांव में रहते हैं या शहरी क्षेत्र में?",
        "field": "residence_type",
        "type": "select",
        "options": ["rural", "urban"]
    },
    {
        "id": "income",
        "question_en": "What is your total annual household income?",
        "question_hi": "आपकी कुल वार्षिक पारिवारिक आय कितनी है?",
        "field": "annual_income",
        "type": "number"
    },
    {
        "id": "occupation",
        "question_en": "What is your primary occupation? For example: Farmer, Student, or Self-employed?",
        "question_hi": "आपका मुख्य व्यवसाय क्या है? जैसे: किसान, छात्र, मजदूर या छोटा दुकानदार?",
        "field": "occupation",
        "type": "text"
    },
    {
        "id": "farmer_status",
        "question_en": "Are you a farmer owning agricultural land? Answer Yes or No.",
        "question_hi": "क्या आपके पास खेती योग्य जमीन है? हाँ या ना में बताएं।",
        "field": "is_farmer",
        "type": "boolean"
    }
]


def generate_voice_readback_script(app_data: Dict[str, Any], scheme_name: str, lang: str = "hi") -> str:
    """
    Generates human-like speech readback of application for final citizen confirmation.
    """
    name = app_data.get("applicant_name") or app_data.get("name") or "आवेदक"
    bank = app_data.get("bank_name", "बैंक")
    account = app_data.get("account_number", "")
    masked_acc = f"XXXX {account[-4:]}" if len(account) >= 4 else account

    if lang == "hi":
        script = (
            f"नमस्ते {name} जी। आपने {scheme_name} के लिए आवेदन पत्र तैयार किया है। "
            f"आपके द्वारा प्रदान किए गए विवरण के अनुसार, आपका डायरेक्ट बेनिफिट ट्रांसफर खाता {bank} में {masked_acc} है। "
            "सभी आवश्यक दस्तावेज़ सफलतापूर्वक जांच लिए गए हैं। "
            "क्या आप इस आवेदन को सत्यापन पोर्टल पर जमा करना चाहते हैं? कृपया पुष्टि के लिए 'हाँ' कहें अथवा 'सबमिट' बटन दबाएं।"
        )
    else:
        script = (
            f"Hello {name}. You have prepared the application for {scheme_name}. "
            f"As per your provided details, your Direct Benefit Transfer account with {bank} ends with {masked_acc}. "
            "All mandatory documents have been checked. "
            "Do you confirm and wish to submit this application to the department portal? Please say 'Yes' or press the submit button."
        )

    return script
