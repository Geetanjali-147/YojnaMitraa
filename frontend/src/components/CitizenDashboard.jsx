import React, { useState, useEffect, useRef } from "react";
import { useLanguage } from "../context/LanguageContext";
import {
  Search, Sparkles, Filter, CheckCircle2, Bookmark,
  Clock, HelpCircle, ArrowRight, Building2, Award,
  ShieldCheck, FileText, ChevronRight, PhoneCall, Heart, Volume2
} from "lucide-react";

const isFullyEligibleScheme = (s) =>
  s.match_percentage === 100 ||
  (s.status_code === "HIGH_MATCH" && (s.unsatisfied_criteria?.length || 0) === 0);

export default function CitizenDashboard({
  schemes,
  recommendedSchemes,
  citizenProfile,
  onOpenOnboarding,
  onOpenVoiceAssistant,
  onSelectScheme,
  onApplyScheme,
  submittedApplications,
  onTrackApplication,
  autoShowEligibleTrigger = 0,
  activeNarratedSchemeCode = null
}) {
  const { lang, t } = useLanguage();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [onlyEligible, setOnlyEligible] = useState(false);
  const [savedSchemeCodes, setSavedSchemeCodes] = useState(["PM-KISAN", "PMAY-G"]);
  const schemesSectionRef = useRef(null);

  const toggleSaveScheme = (code, e) => {
    e.stopPropagation();
    setSavedSchemeCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  // Determine active scheme list to display (recommended takes precedence if evaluated)
  const displayList = (recommendedSchemes && recommendedSchemes.length > 0)
    ? recommendedSchemes
    : schemes.map((s) => ({
      ...s,
      scheme_code: s.code,
      scheme_name_en: s.name_en,
      scheme_name_hi: s.name_hi,
      match_percentage: 85,
      satisfied_criteria: [{ label_en: "General residency and demographic criteria", label_hi: "सामान्य निवास एवं जनसंख्या दिशानिर्देश" }]
    }));

  const eligibleOnlyList = displayList.filter(isFullyEligibleScheme);

  // When voice assistant / profile evaluation finishes, automatically filter to eligible schemes & scroll into view
  useEffect(() => {
    if (autoShowEligibleTrigger > 0) {
      setSearchQuery("");
      setSelectedCategory("all");
      setOnlyEligible(eligibleOnlyList.length > 0);
      setTimeout(() => {
        schemesSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 150);
    }
  }, [autoShowEligibleTrigger]);

  // Filter schemes by eligibility, search, and category
  const filteredSchemes = (onlyEligible ? eligibleOnlyList : displayList).filter((s) => {
    const nameEn = s.scheme_name_en || s.name_en || "";
    const nameHi = s.scheme_name_hi || s.name_hi || "";
    const dept = s.department_en || s.department_hi || "";
    const cat = s.category || "";

    const query = searchQuery.toLowerCase();
    const matchesSearch =
      !query ||
      nameEn.toLowerCase().includes(query) ||
      nameHi.toLowerCase().includes(query) ||
      dept.toLowerCase().includes(query) ||
      cat.toLowerCase().includes(query);

    const matchesCategory =
      selectedCategory === "all" ||
      cat.toLowerCase() === selectedCategory.toLowerCase();

    return matchesSearch && matchesCategory;
  });

  const categories = [
    { id: "all", label_en: "All Schemes", label_hi: "सभी योजनाएं" },
    { id: "Agriculture", label_en: "Agriculture & Farmers", label_hi: "कृषि एवं किसान" },
    { id: "Housing", label_en: "Housing", label_hi: "आवास योजना" },
    { id: "Education", label_en: "Education & Scholarships", label_hi: "शिक्षा एवं छात्रवृत्ति" },
    { id: "Healthcare", label_en: "Healthcare (Ayushman)", label_hi: "स्वास्थ्य एवं चिकित्सा" },
    { id: "Social Security", label_en: "Pension & Security", label_hi: "पेंशन एवं सुरक्षा" },
    { id: "Disability Welfare", label_en: "Divyangjan Pension", label_hi: "दिव्यांगजन पेंशन" },
    { id: "Energy & Women Welfare", label_en: "Ujjwala Gas (Women)", label_hi: "उज्ज्वला गैस (महिला)" },
    { id: "Self-Employment & Business", label_en: "Mudra & Loans", label_hi: "स्वरोजगार एवं मुद्रा" },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Module A Welcome Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-800 via-teal-900 to-slate-900 text-white p-6 sm:p-10 shadow-[0_20px_50px_-15px_rgba(15,118,110,0.5)] border border-teal-700/40">
        {/* Animated decorative glow */}
        <div className="absolute -right-16 -top-16 w-72 h-72 bg-teal-400/20 rounded-full blur-3xl animate-float pointer-events-none"></div>
        <div className="absolute right-10 bottom-0 w-56 h-56 bg-amber-400/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-teal-400/20 via-transparent to-transparent pointer-events-none"></div>

        <div className="max-w-3xl relative z-10 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/20 border border-teal-400/30 text-teal-300 text-xs font-semibold backdrop-blur-sm">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>{t("welcomeTitle")}</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white leading-tight drop-shadow-sm">
            {lang === "hi"
              ? `नमस्ते ${citizenProfile?.name || "नागरिक"} जी! आपके लिए सरकारी योजनाओं की सरल खोज।`
              : `Hello ${citizenProfile?.name || "Citizen"}! Discover government schemes customized for you.`}
          </h1>

          <p className="text-sm sm:text-base text-teal-100/90 leading-relaxed max-w-2xl">
            {t("welcomeSubtitle")}
          </p>

          {/* Prominent Action Button: "Find Schemes for Me" */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={onOpenOnboarding}
              className="flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-bold text-sm shadow-lg shadow-amber-400/30 active:scale-98 transition-all hover:shadow-amber-400/50 hover:-translate-y-0.5"
            >
              <Sparkles className="w-4 h-4 text-slate-900" />
              <span>{t("findSchemesForMe")}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              onClick={onOpenVoiceAssistant}
              className="flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm border border-white/20 backdrop-blur-xs transition-all hover:-translate-y-0.5"
            >
              <span>{t("voiceStart")}</span>
            </button>
          </div>

          {/* Quick Profile Summary Bar */}
          {citizenProfile?.name && (
            <div className="flex flex-wrap items-center gap-2 pt-2 text-xs text-teal-200">
              <span className="bg-teal-900/60 px-2.5 py-1 rounded-md border border-teal-700/50 backdrop-blur-sm">
                👤 {citizenProfile.name} ({citizenProfile.age} {lang === "hi" ? "वर्ष" : "yrs"})
              </span>
              <span className="bg-teal-900/60 px-2.5 py-1 rounded-md border border-teal-700/50 backdrop-blur-sm">
                📍 {citizenProfile.district}, {citizenProfile.state} ({citizenProfile.residence_type})
              </span>
              <span className="bg-teal-900/60 px-2.5 py-1 rounded-md border border-teal-700/50 backdrop-blur-sm">
                🌾 {citizenProfile.is_farmer ? (lang === "hi" ? "किसान" : "Farmer") : citizenProfile.occupation}
              </span>
              <span className="bg-teal-900/60 px-2.5 py-1 rounded-md border border-teal-700/50 backdrop-blur-sm">
                💰 ₹{citizenProfile.annual_income?.toLocaleString()}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Submitted Application Quick Tracker (if citizen has active applications) */}
      {submittedApplications && submittedApplications.length > 0 && (
        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-teal-600" />
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                {t("myApplications")} ({submittedApplications.length})
              </h3>
            </div>
            <span className="text-xs text-slate-500 font-medium">{t("nationalPortal")}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {submittedApplications.map((app) => (
              <div
                key={app.tracking_id}
                onClick={() => onTrackApplication(app.tracking_id)}
                className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-teal-50/50 hover:border-teal-300 cursor-pointer transition-all flex items-center justify-between"
              >
                <div>
                  <span className="font-mono text-xs font-bold text-teal-800">{app.tracking_id}</span>
                  <div className="text-xs font-medium text-slate-800 truncate">{app.scheme_code}</div>
                  <div className="text-[11px] text-slate-500">{app.submission_date}</div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  {app.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search Bar & Category Filters */}
      <div className="space-y-4">
        <div className="relative">
          <Search className="w-5 h-5 text-slate-400 absolute left-4 top-3.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="w-full pl-12 pr-4 py-3.5 text-sm rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] focus:border-teal-400 focus:ring-2 focus:ring-teal-500/20 focus:outline-none focus:shadow-[0_4px_16px_rgba(13,148,136,0.12)] transition-all"
          />
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${selectedCategory === cat.id
                  ? "bg-gradient-to-r from-teal-700 to-teal-800 text-white shadow-md shadow-teal-700/25"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-teal-50 hover:text-teal-700 hover:border-teal-200"
                }`}
            >
              {lang === "hi" ? cat.label_hi : cat.label_en}
            </button>
          ))}
        </div>
      </div>

      {/* Recommended Schemes Grid */}
      <div ref={schemesSectionRef} className="space-y-4 scroll-mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {onlyEligible
                ? (lang === "hi" ? "आपकी 100% पात्र योजनाएं" : "Schemes You Are 100% Eligible For")
                : recommendedSchemes?.length > 0
                  ? (lang === "hi" ? "आपके लिए अनुशंसित योजनाएं (पात्रता अनुसार)" : "Recommended Schemes for Your Profile")
                  : (lang === "hi" ? "उपलब्ध सरकारी योजनाएं" : "Available Welfare Schemes")}
            </h2>
            <p className="text-xs text-slate-500">
              {filteredSchemes.length} {lang === "hi" ? "योजनाएं उपलब्ध" : "schemes shown"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setOnlyEligible(true)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${onlyEligible
                    ? "bg-emerald-700 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                ✅ {lang === "hi" ? `पात्र (${eligibleOnlyList.length})` : `Eligible (${eligibleOnlyList.length})`}
              </button>
              <button
                type="button"
                onClick={() => setOnlyEligible(false)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${!onlyEligible
                    ? "bg-teal-800 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                {lang === "hi" ? `सभी (${displayList.length})` : `All (${displayList.length})`}
              </button>
            </div>

            <button
              onClick={onOpenOnboarding}
              className="text-xs font-semibold text-teal-700 hover:underline flex items-center gap-1"
            >
              <span>{lang === "hi" ? "प्रोफ़ाइल संपादित करें" : "Edit Profile"}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Empty State when filters yield 0 matches */}
        {filteredSchemes.length === 0 && (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
              <Search className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">
                {lang === "hi" ? "सक्रिय फ़िल्टर में कोई योजना नहीं मिली" : "No schemes matched the active search/filters"}
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                {lang === "hi"
                  ? "कृपया अपना खोज शब्द बदलें अथवा 'सभी योजनाएं' पर क्लिक करके समस्त उपलब्ध योजनाओं की सूची देखें।"
                  : "Please adjust your search keywords or clear the category filter to view all available welfare schemes."}
              </p>
            </div>
            <button
              onClick={() => {
                setSearchQuery("");
                setSelectedCategory("all");
              }}
              className="px-5 py-2.5 rounded-xl bg-teal-800 text-white text-xs font-semibold hover:bg-teal-700 shadow-xs transition-colors"
            >
              {lang === "hi" ? "सभी योजनाएं देखें (फ़िल्टर रीसेट करें)" : "Show All Schemes (Reset Filters)"}
            </button>
          </div>
        )}

        {/* Scheme Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredSchemes.map((scheme) => {
            const code = scheme.scheme_code || scheme.code;
            const name = lang === "hi" ? scheme.scheme_name_hi || scheme.name_hi : scheme.scheme_name_en || scheme.name_en;
            const dept = lang === "hi" ? scheme.department_hi : scheme.department_en;
            const desc = lang === "hi" ? scheme.description_hi : scheme.description_en;
            const benefits = lang === "hi" ? scheme.benefits_hi : scheme.benefits_en;
            const matchPct = scheme.match_percentage !== undefined ? scheme.match_percentage : 90;
            const isSaved = savedSchemeCodes.includes(code);
            const isCurrentlyNarrated = activeNarratedSchemeCode && code === activeNarratedSchemeCode;

            return (
              <div
                key={code}
                onClick={() => onSelectScheme(scheme)}
                className={`card-lift animate-fade-in-up bg-white rounded-2xl border shadow-sm hover:shadow-xl flex flex-col justify-between overflow-hidden cursor-pointer group ${isCurrentlyNarrated
                    ? "border-teal-500 ring-2 ring-teal-400/60 shadow-md"
                    : "border-slate-200 hover:border-teal-300"
                  }`}
              >
                {/* Gradient accent line */}
                <div className="h-1 w-full bg-gradient-to-r from-teal-500 via-teal-400 to-amber-400 opacity-70 group-hover:opacity-100 transition-opacity"></div>
                {/* Card Top: Department & Match Badge */}
                <div className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border">
                        {scheme.category}
                      </span>
                      {isCurrentlyNarrated && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-700 text-white animate-pulse">
                          <Volume2 className="w-3 h-3" />
                          <span>{lang === "hi" ? "पढ़ रहा हूँ" : "Reading"}</span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {/* Match Score Badge */}
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-full border ${matchPct >= 80
                            ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                            : "bg-amber-50 text-amber-800 border-amber-300"
                          }`}
                      >
                        {matchPct}% {t("eligibleBadge")}
                      </span>

                      {/* Bookmark Icon */}
                      <button
                        onClick={(e) => toggleSaveScheme(code, e)}
                        className="p-1 rounded-full text-slate-400 hover:text-rose-500 hover:bg-slate-100 transition-colors"
                      >
                        <Heart className={`w-4 h-4 ${isSaved ? "fill-rose-500 text-rose-500" : ""}`} />
                      </button>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-slate-900 group-hover:text-teal-700 transition-colors line-clamp-2">
                      {name}
                    </h3>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-1 line-clamp-1">
                      <Building2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{dept}</span>
                    </p>
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {desc}
                  </p>

                  {/* Benefits pill */}
                  <div className="p-2.5 rounded-xl bg-teal-50/70 border border-teal-200/80 text-xs text-teal-950 font-medium">
                    <span className="font-bold text-teal-900 block text-[11px] uppercase tracking-wide">
                      {lang === "hi" ? "आर्थिक लाभ:" : "Benefit:"}
                    </span>
                    <span className="line-clamp-2 text-[11px] leading-tight">{benefits}</span>
                  </div>

                  {/* Satisfied Criteria Snippet */}
                  {scheme.satisfied_criteria && scheme.satisfied_criteria.length > 0 && (
                    <div className="text-[11px] text-emerald-800 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate">
                        {scheme.satisfied_criteria.length} {lang === "hi" ? "शर्तें संतुष्ट हैं" : "eligibility rules satisfied"}
                      </span>
                    </div>
                  )}
                </div>

                {/* Card Bottom Actions */}
                <div className="p-4 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between gap-2">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectScheme(scheme);
                    }}
                    className="text-xs font-semibold text-slate-700 hover:text-slate-900 hover:underline"
                  >
                    {t("viewDetails")}
                  </button>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onApplyScheme(scheme);
                    }}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-semibold text-xs shadow-xs active:scale-95 transition-all"
                  >
                    <span>{t("applyNow")}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Help and Support Callout */}
      <div className="p-6 rounded-2xl bg-slate-100 border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-teal-100 text-teal-800 flex items-center justify-center shrink-0">
            <PhoneCall className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-800">
              {lang === "hi" ? "सहायता एवं नागरिक परामर्श केंद्र" : "Help & Citizen Advisory Support"}
            </h4>
            <p className="text-xs text-slate-500">
              {lang === "hi"
                ? "योजना पात्रता या दस्तावेज़ अपलोड में कठिनाई होने पर हमारे टोल-फ्री नंबर पर कॉल करें या आवाज सहायक से पूछें।"
                : "Questions about eligibility criteria or document upload? Use the voice assistant or call toll-free."}
            </p>
          </div>
        </div>

        <button
          onClick={onOpenVoiceAssistant}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 shadow-2xs whitespace-nowrap"
        >
          {t("voiceAssistantBtn")}
        </button>
      </div>

      {/* Prototype Scrutiny Disclaimer */}
      <div className="text-center text-[11px] text-slate-400 py-4">
        {t("disclaimerText")}
      </div>
    </div>
  );
}
