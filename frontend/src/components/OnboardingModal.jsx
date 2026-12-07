import React, { useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import {
  User, MapPin, IndianRupee, Briefcase, GraduationCap,
  Tractor, HeartPulse, Users, ShieldCheck, Mic, Volume2, X, CheckCircle2, AlertCircle
} from "lucide-react";

export default function OnboardingModal({ isOpen, onClose, onSaveProfile, initialProfile }) {
  const { lang, t, speak, startListening, stopListening, isListening } = useLanguage();

  const [activeStep, setActiveStep] = useState(1);
  const [activeVoiceField, setActiveVoiceField] = useState(null);

  const [formData, setFormData] = useState({
    name: initialProfile?.name || "Ramesh Kumar Sharma",
    age: initialProfile?.age || 42,
    dob: initialProfile?.dob || "1984-08-15",
    gender: initialProfile?.gender || "male",
    state: initialProfile?.state || "Uttar Pradesh",
    district: initialProfile?.district || "Lucknow",
    residence_type: initialProfile?.residence_type || "rural",
    annual_income: initialProfile?.annual_income || 95000,
    occupation: initialProfile?.occupation || "farmer",
    is_student: initialProfile?.is_student || false,
    is_farmer: initialProfile?.is_farmer !== undefined ? initialProfile.is_farmer : true,
    land_holding_acres: initialProfile?.land_holding_acres || 1.8,
    caste_category: initialProfile?.caste_category || "OBC",
    has_disability: initialProfile?.has_disability || false,
    disability_percent: initialProfile?.disability_percent || 0,
    family_size: initialProfile?.family_size || 5,
    bpl_card_holder: initialProfile?.bpl_card_holder !== undefined ? initialProfile.bpl_card_holder : true,
    consent_given: true,
  });

  if (!isOpen) return null;

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  // Voice fill handler for specific input
  const handleVoiceInput = (fieldName, promptText) => {
    speak(promptText);
    setActiveVoiceField(fieldName);

    startListening(
      (transcript) => {
        // Parse spoken transcript
        let parsed = transcript.trim();
        if (fieldName === "annual_income" || fieldName === "age" || fieldName === "family_size" || fieldName === "land_holding_acres") {
          // Extract numbers or words
          const numMatch = transcript.match(/\d+(\.\d+)?/);
          if (numMatch) {
            parsed = parseFloat(numMatch[0]);
          } else if (transcript.includes("एक लाख") || transcript.includes("one lakh")) {
            parsed = 100000;
          } else if (transcript.includes("पचास हजार") || transcript.includes("fifty thousand")) {
            parsed = 50000;
          }
        } else if (fieldName === "is_farmer" || fieldName === "is_student" || fieldName === "bpl_card_holder") {
          parsed = transcript.toLowerCase().includes("हाँ") || transcript.toLowerCase().includes("yes") || transcript.toLowerCase().includes("hu");
        }
        handleChange(fieldName, parsed);
      },
      () => {
        setActiveVoiceField(null);
      }
    );
  };

  const handleNext = () => {
    if (activeStep < 4) {
      setActiveStep(activeStep + 1);
    } else {
      if (!formData.consent_given) {
        alert(lang === "hi" ? "कृपया आगे बढ़ने के लिए सहमति दें।" : "Please provide consent to proceed.");
        return;
      }
      onSaveProfile(formData);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-gradient-to-r from-teal-700 via-teal-800 to-slate-900 text-white p-6 relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 text-teal-200 hover:text-white p-1 rounded-full hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-teal-600/60 text-teal-100 border border-teal-500/40">
              Module B • Onboarding
            </span>
            <span className="text-xs text-teal-200">
              {lang === "hi" ? "आवाज और टेक्स्ट समर्थित" : "Voice & Text Enabled"}
            </span>
          </div>
          <h2 className="text-xl font-bold text-white">{t("onboardingTitle")}</h2>
          <p className="text-xs text-teal-100 mt-1">
            {lang === "hi"
              ? "सटीक पात्रता मूल्यांकन हेतु कृपया अपना विवरण दर्ज करें। आप माइक बटन दबाकर बोल भी सकते हैं।"
              : "Enter your socioeconomic details for accurate scheme matching. You can also tap the mic to speak."}
          </p>

          {/* Stepper Progress */}
          <div className="flex items-center justify-between mt-5 pt-4 border-t border-teal-700/60 text-xs">
            {[1, 2, 3, 4].map((step) => (
              <div
                key={step}
                onClick={() => setActiveStep(step)}
                className={`flex items-center gap-1.5 cursor-pointer font-medium transition-all ${
                  activeStep === step
                    ? "text-amber-300 font-bold"
                    : activeStep > step
                    ? "text-teal-200"
                    : "text-teal-400/60"
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs border ${
                    activeStep === step
                      ? "bg-amber-400 text-slate-900 border-amber-300 shadow-xs"
                      : activeStep > step
                      ? "bg-teal-600 text-white border-teal-500"
                      : "bg-teal-900/60 border-teal-700"
                  }`}
                >
                  {activeStep > step ? "✓" : step}
                </span>
                <span className="hidden sm:inline">
                  {step === 1 && (lang === "hi" ? "व्यक्तिगत" : "Personal")}
                  {step === 2 && (lang === "hi" ? "आर्थिक" : "Economic")}
                  {step === 3 && (lang === "hi" ? "वर्ग/परिवार" : "Category")}
                  {step === 4 && (lang === "hi" ? "सहमति" : "Consent")}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Form Body */}
        <div className="p-6 max-h-[60vh] overflow-y-auto space-y-5">
          {/* STEP 1: Personal Details */}
          {activeStep === 1 && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 flex justify-between items-center mb-1">
                  <span>{t("fullNameLabel")} *</span>
                  <button
                    type="button"
                    onClick={() => handleVoiceInput("name", lang === "hi" ? "कृपया अपना पूरा नाम बताएं" : "Please speak your full name")}
                    className={`flex items-center gap-1 text-[11px] px-2 py-0.5 rounded border transition-colors ${
                      activeVoiceField === "name" && isListening ? "bg-rose-100 text-rose-700 border-rose-300" : "bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-100"
                    }`}
                  >
                    <Mic className="w-3 h-3" />
                    <span>{lang === "hi" ? "बोलें" : "Speak"}</span>
                  </button>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => handleChange("name", e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                    placeholder="e.g. Ramesh Kumar Sharma"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 flex justify-between items-center mb-1">
                    <span>{t("ageLabel")} *</span>
                    <button
                      type="button"
                      onClick={() => handleVoiceInput("age", lang === "hi" ? "आपकी उम्र कितनी है?" : "What is your age?")}
                      className="text-[11px] text-teal-700 hover:underline flex items-center gap-0.5"
                    >
                      <Mic className="w-2.5 h-2.5" /> {lang === "hi" ? "बोलें" : "Speak"}
                    </button>
                  </label>
                  <input
                    type="number"
                    value={formData.age}
                    onChange={(e) => handleChange("age", parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    {t("genderLabel")}
                  </label>
                  <select
                    value={formData.gender}
                    onChange={(e) => handleChange("gender", e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-hidden bg-white"
                  >
                    <option value="male">{lang === "hi" ? "पुरुष (Male)" : "Male"}</option>
                    <option value="female">{lang === "hi" ? "महिला (Female)" : "Female"}</option>
                    <option value="other">{lang === "hi" ? "अन्य (Other)" : "Other"}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">{t("stateLabel")}</label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      value={formData.state}
                      onChange={(e) => handleChange("state", e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">{t("districtLabel")}</label>
                  <input
                    type="text"
                    value={formData.district}
                    onChange={(e) => handleChange("district", e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">{t("residenceLabel")} *</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleChange("residence_type", "rural")}
                    className={`py-2 px-3 text-xs font-medium rounded-lg border text-left flex items-center justify-between transition-all ${
                      formData.residence_type === "rural"
                        ? "bg-teal-50 border-teal-500 text-teal-800 ring-1 ring-teal-500"
                        : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <span>{t("rural")}</span>
                    {formData.residence_type === "rural" && <CheckCircle2 className="w-4 h-4 text-teal-600" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChange("residence_type", "urban")}
                    className={`py-2 px-3 text-xs font-medium rounded-lg border text-left flex items-center justify-between transition-all ${
                      formData.residence_type === "urban"
                        ? "bg-teal-50 border-teal-500 text-teal-800 ring-1 ring-teal-500"
                        : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <span>{t("urban")}</span>
                    {formData.residence_type === "urban" && <CheckCircle2 className="w-4 h-4 text-teal-600" />}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Socioeconomic Details */}
          {activeStep === 2 && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 flex justify-between items-center mb-1">
                  <span>{t("incomeLabel")} *</span>
                  <button
                    type="button"
                    onClick={() => handleVoiceInput("annual_income", lang === "hi" ? "आपकी वार्षिक पारिवारिक आय कितनी है?" : "What is your total annual family income?")}
                    className="text-[11px] text-teal-700 hover:underline flex items-center gap-0.5"
                  >
                    <Mic className="w-2.5 h-2.5" /> {lang === "hi" ? "बोलें" : "Speak"}
                  </button>
                </label>
                <div className="relative">
                  <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="number"
                    value={formData.annual_income}
                    onChange={(e) => handleChange("annual_income", parseFloat(e.target.value) || 0)}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                    placeholder="e.g. 95000"
                  />
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  {lang === "hi" ? "नोट: बीपीएल और आवास योजनाओं हेतु ₹3,00,000 से कम आय आवश्यक है।" : "Note: BPL and Housing schemes require <= ₹3,00,000."}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">{t("occupationLabel")}</label>
                  <select
                    value={formData.occupation}
                    onChange={(e) => handleChange("occupation", e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-hidden bg-white"
                  >
                    <option value="farmer">{lang === "hi" ? "किसान (Farmer)" : "Farmer"}</option>
                    <option value="laborer">{lang === "hi" ? "मजदूर / दैनिक वेतनभोगी (Daily Wage)" : "Laborer / Daily Wage"}</option>
                    <option value="student">{lang === "hi" ? "विद्यार्थी / छात्र (Student)" : "Student"}</option>
                    <option value="self_employed">{lang === "hi" ? "छोटा दुकानदार / स्वरोजगार (Vendor/Artisan)" : "Small Vendor / Self-Employed"}</option>
                    <option value="homemaker">{lang === "hi" ? "गृहणी (Homemaker)" : "Homemaker"}</option>
                    <option value="retired">{lang === "hi" ? "सेवानिवृत्त / वृद्ध (Senior Citizen)" : "Senior Citizen / Retired"}</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">{t("landAcresLabel")}</label>
                  <input
                    type="number"
                    step="0.1"
                    value={formData.land_holding_acres}
                    onChange={(e) => handleChange("land_holding_acres", parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                    placeholder="e.g. 1.8"
                  />
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <label className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_farmer}
                    onChange={(e) => handleChange("is_farmer", e.target.checked)}
                    className="w-4 h-4 text-teal-600 rounded border-slate-300 focus:ring-teal-500"
                  />
                  <div className="text-xs">
                    <span className="font-semibold text-slate-800">{t("isFarmerLabel")}</span>
                    <p className="text-slate-500 text-[11px]">
                      {lang === "hi" ? "पीएम-किसान योजना हेतु भूमि स्वामित्व आवश्यक है।" : "Required for PM-Kisan DBT benefits."}
                    </p>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_student}
                    onChange={(e) => handleChange("is_student", e.target.checked)}
                    className="w-4 h-4 text-teal-600 rounded border-slate-300 focus:ring-teal-500"
                  />
                  <div className="text-xs">
                    <span className="font-semibold text-slate-800">{t("isStudentLabel")}</span>
                    <p className="text-slate-500 text-[11px]">
                      {lang === "hi" ? "एनएसपी पोस्ट-मैट्रिक छात्रवृत्ति हेतु।" : "For National Scholarship Portal eligibility."}
                    </p>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.bpl_card_holder}
                    onChange={(e) => handleChange("bpl_card_holder", e.target.checked)}
                    className="w-4 h-4 text-teal-600 rounded border-slate-300 focus:ring-teal-500"
                  />
                  <div className="text-xs">
                    <span className="font-semibold text-slate-800">{t("bplCardLabel")}</span>
                    <p className="text-slate-500 text-[11px]">
                      {lang === "hi" ? "आवास योजना (PMAY), आयुष्मान भारत एवं वृद्धावस्था पेंशन के लिए।" : "Priority category for PMAY Housing and Ayushman Bharat."}
                    </p>
                  </div>
                </label>
              </div>
            </div>
          )}

          {/* STEP 3: Category & Special Status */}
          {activeStep === 3 && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">{t("casteLabel")} *</label>
                <div className="grid grid-cols-3 gap-2">
                  {["General", "OBC", "SC", "ST", "EWS", "Minority"].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => handleChange("caste_category", cat)}
                      className={`py-2 px-3 text-xs font-medium rounded-lg border transition-all ${
                        formData.caste_category === cat
                          ? "bg-teal-50 border-teal-500 text-teal-800 font-bold"
                          : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">{t("familySizeLabel")}</label>
                <div className="relative">
                  <Users className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="number"
                    value={formData.family_size}
                    onChange={(e) => handleChange("family_size", parseInt(e.target.value) || 1)}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.has_disability}
                    onChange={(e) => handleChange("has_disability", e.target.checked)}
                    className="w-4 h-4 text-teal-600 rounded border-slate-300 focus:ring-teal-500"
                  />
                  <span className="text-xs font-semibold text-slate-800">{t("hasDisabilityLabel")}</span>
                </label>

                {formData.has_disability && (
                  <div>
                    <label className="text-xs font-medium text-slate-600 block mb-1">{t("disabilityPercentLabel")}</label>
                    <input
                      type="number"
                      value={formData.disability_percent}
                      onChange={(e) => handleChange("disability_percent", parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-hidden bg-white"
                      placeholder="e.g. 45"
                    />
                    <p className="text-[11px] text-teal-700 mt-1">
                      {lang === "hi" ? "दिव्यांगजन पेंशन हेतु 40% या अधिक दिव्यांगता आवश्यक है।" : "Disability pension requires >= 40% benchmark disability."}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 4: Consent & Voice Review */}
          {activeStep === 4 && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 space-y-2">
                <div className="flex items-center gap-2 text-teal-900 font-bold text-sm">
                  <ShieldCheck className="w-5 h-5 text-teal-700" />
                  <span>{lang === "hi" ? "नागरिक प्रोफ़ाइल सारांश" : "Citizen Profile Summary"}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-700 pt-1">
                  <div><strong>{lang === "hi" ? "नाम:" : "Name:"}</strong> {formData.name}</div>
                  <div><strong>{lang === "hi" ? "आयु:" : "Age:"}</strong> {formData.age} {lang === "hi" ? "वर्ष" : "yrs"}</div>
                  <div><strong>{lang === "hi" ? "स्थान:" : "Location:"}</strong> {formData.district}, {formData.state} ({formData.residence_type})</div>
                  <div><strong>{lang === "hi" ? "वार्षिक आय:" : "Income:"}</strong> ₹{formData.annual_income.toLocaleString()}</div>
                  <div><strong>{lang === "hi" ? "व्यवसाय:" : "Occupation:"}</strong> {formData.occupation}</div>
                  <div><strong>{lang === "hi" ? "वर्ग:" : "Category:"}</strong> {formData.caste_category}</div>
                </div>
              </div>

              {/* Read Aloud Button */}
              <button
                type="button"
                onClick={() => {
                  const speech = lang === "hi"
                    ? `आपके द्वारा दी गई जानकारी: नाम ${formData.name}, आयु ${formData.age} वर्ष, निवास ${formData.district} ${formData.state}, वार्षिक आय ${formData.annual_income} रुपये। क्या यह सही है?`
                    : `Your summary: Name ${formData.name}, Age ${formData.age}, Resident of ${formData.district}, ${formData.state}, Annual income ${formData.annual_income} rupees.`;
                  speak(speech);
                }}
                className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-300 transition-colors"
              >
                <Volume2 className="w-4 h-4 text-teal-600" />
                <span>{lang === "hi" ? "विवरण बोलकर सुनें (Audio Read-Back)" : "Read Back My Information Aloud"}</span>
              </button>

              {/* Mandatory Consent Checkbox */}
              <div className="p-4 rounded-xl border border-amber-300 bg-amber-50/70 space-y-2">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.consent_given}
                    onChange={(e) => handleChange("consent_given", e.target.checked)}
                    className="w-4 h-4 mt-0.5 text-teal-600 rounded border-slate-300 focus:ring-teal-500"
                  />
                  <div className="text-xs text-amber-950 font-medium leading-relaxed">
                    {t("consentText")}
                  </div>
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-5 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          {activeStep > 1 ? (
            <button
              type="button"
              onClick={() => setActiveStep(activeStep - 1)}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
            >
              {lang === "hi" ? "← पिछला" : "← Back"}
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-lg text-slate-600 hover:text-slate-900"
            >
              {t("cancel")}
            </button>
          )}

          <button
            type="button"
            onClick={handleNext}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-semibold text-xs shadow-md shadow-teal-700/20 active:scale-98 transition-all"
          >
            <span>{activeStep === 4 ? t("saveAndAssess") : (lang === "hi" ? "अगला चरण →" : "Next Step →")}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
