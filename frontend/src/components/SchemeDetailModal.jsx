import React from "react";
import { useLanguage } from "../context/LanguageContext";
import {
  X, CheckCircle, AlertTriangle, ExternalLink, FileText,
  ShieldAlert, Sparkles, Building2, Award, ArrowRight
} from "lucide-react";

export default function SchemeDetailModal({ isOpen, onClose, scheme, onApplyNow }) {
  const { lang, t } = useLanguage();

  if (!isOpen || !scheme) return null;

  const schemeName = lang === "hi" ? scheme.scheme_name_hi || scheme.name_hi : scheme.scheme_name_en || scheme.name_en;
  const deptName = lang === "hi" ? scheme.department_hi : scheme.department_en;
  const description = lang === "hi" ? scheme.description_hi : scheme.description_en;
  const benefits = lang === "hi" ? scheme.benefits_hi : scheme.benefits_en;
  const matchPct = scheme.match_percentage !== undefined ? scheme.match_percentage : 90;
  const satisfiedCriteria = scheme.satisfied_criteria || [];
  const missingCriteria = scheme.missing_criteria || [];
  const unsatisfiedCriteria = scheme.unsatisfied_criteria || [];
  const requiredDocs = scheme.required_docs || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="bg-slate-900 text-white p-6 relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-full hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 mb-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-500/20 text-teal-300 border border-teal-500/30">
              {scheme.category}
            </span>
            <span className="text-xs text-slate-400">Code: {scheme.scheme_code || scheme.code}</span>
          </div>

          <h2 className="text-xl font-bold text-white pr-8">{schemeName}</h2>
          <div className="flex items-center gap-2 text-xs text-slate-300 mt-1">
            <Building2 className="w-3.5 h-3.5 text-teal-400" />
            <span>{deptName}</span>
          </div>

          {/* Transparent Eligibility Match Meter */}
          <div className="mt-4 p-3 rounded-xl bg-slate-800/90 border border-slate-700 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full flex items-center justify-center font-black text-sm bg-teal-900 text-teal-200 border-2 border-teal-400">
                {matchPct}%
              </div>
              <div>
                <span className="text-xs font-semibold text-slate-300 block">{t("matchScore")}</span>
                <span className="text-sm font-bold text-teal-400">
                  {matchPct >= 80 ? (lang === "hi" ? "उच्च पात्रता (अनुशंसित)" : "Highly Eligible") : (lang === "hi" ? "सशर्त पात्र" : "Conditionally Eligible")}
                </span>
              </div>
            </div>
            <div className="text-right text-xs text-slate-400 max-w-[200px]">
              {satisfiedCriteria.length} {lang === "hi" ? "शर्तें पूरी हैं" : "rules satisfied"}
            </div>
          </div>
        </div>

        {/* Modal Content */}
        <div className="p-6 max-h-[60vh] overflow-y-auto space-y-5">
          {/* Scheme Description */}
          <div>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
              {lang === "hi" ? "योजना का विवरण" : "About the Scheme"}
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed">{description}</p>
          </div>

          {/* Benefits Section */}
          <div className="p-4 rounded-xl bg-teal-50 border border-teal-200">
            <div className="flex items-center gap-2 text-teal-900 font-bold text-xs uppercase tracking-wide mb-1">
              <Award className="w-4 h-4 text-teal-700" />
              <span>{lang === "hi" ? "आर्थिक एवं प्रत्यक्ष लाभ" : "Key Benefits"}</span>
            </div>
            <p className="text-sm text-teal-950 font-medium leading-relaxed">{benefits}</p>
          </div>

          {/* Satisfied Criteria vs Missing */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              {lang === "hi" ? "पारदर्शी नियम मिलान (Rule-by-Rule Breakdown)" : "Rule Match Breakdown"}
            </h3>

            {satisfiedCriteria.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-emerald-800 flex items-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                  {lang === "hi" ? "संतुष्ट पात्रता शर्तें:" : "Satisfied Eligibility Conditions:"}
                </span>
                <ul className="space-y-1 pl-5 list-disc text-xs text-slate-700">
                  {satisfiedCriteria.map((c, idx) => (
                    <li key={idx}>
                      {lang === "hi" ? c.label_hi : c.label_en} ({c.weight}% weight)
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {missingCriteria.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-amber-800 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  {lang === "hi" ? "अतिरिक्त विवरण आवश्यक:" : "Additional Information Needed:"}
                </span>
                <ul className="space-y-1 pl-5 list-disc text-xs text-slate-700">
                  {missingCriteria.map((c, idx) => (
                    <li key={idx}>{lang === "hi" ? c.label_hi : c.label_en}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Required Documents */}
          <div>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
              {lang === "hi" ? "आवश्यक दस्तावेज़ सूची" : "Required Documents"}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {requiredDocs.map((doc, idx) => (
                <div key={idx} className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-700">
                  <FileText className="w-4 h-4 text-teal-600 shrink-0" />
                  <span className="font-medium">{lang === "hi" ? doc.name_hi : doc.name_en}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Disclaimer Banner */}
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong>{lang === "hi" ? "महत्वपूर्ण सूचना:" : "Important Note:"}</strong>{" "}
              {lang === "hi"
                ? "यह प्रारंभिक नियम मिलान स्व-घोषित विवरण पर आधारित है। अंतिम स्वीकृति संबंधित सरकारी विभाग द्वारा भौतिक जांच पर निर्भर करेगी।"
                : "This preliminary match is based on self-reported profile. Official sanction requires department physical verification."}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-5 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          {scheme.official_url ? (
            <a
              href={scheme.official_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:underline"
            >
              <span>{lang === "hi" ? "आधिकारिक पोर्टल देखें" : "Official Portal"}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-lg text-slate-600 hover:text-slate-900"
            >
              {t("cancel")}
            </button>
            <button
              onClick={() => {
                onClose();
                onApplyNow(scheme);
              }}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-semibold text-xs shadow-md shadow-teal-700/20 active:scale-98 transition-all"
            >
              <span>{t("applyNow")}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
