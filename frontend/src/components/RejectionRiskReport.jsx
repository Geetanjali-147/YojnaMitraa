import React, { useState, useEffect } from "react";
import { useLanguage } from "../context/LanguageContext";
import {
  X, AlertTriangle, CheckCircle2, ShieldAlert,
  ArrowRight, RefreshCw, Wrench, FileEdit
} from "lucide-react";

export default function RejectionRiskReport({
  isOpen,
  onClose,
  scheme,
  citizenProfile,
  formData,
  attachedDocs,
  onProceedToPreview,
  onBackToDocs,
  onBackToForm
}) {
  const { lang, t } = useLanguage();

  const [riskReport, setRiskReport] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!scheme) return;

    setIsLoading(true);
    fetch("/api/rejection-risk/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scheme_code: scheme.scheme_code || scheme.code,
        profile: citizenProfile || {},
        form_data: formData || {},
        uploaded_docs: attachedDocs || []
      })
    })
      .then((res) => res.json())
      .then((data) => setRiskReport(data))
      .catch((err) => console.error("Risk check error:", err))
      .finally(() => setIsLoading(false));
  }, [scheme, citizenProfile, formData, attachedDocs]);

  if (!isOpen || !scheme) return null;

  const isHighRisk = riskReport?.overall_risk === "HIGH_RISK";
  const isMedRisk = riskReport?.overall_risk === "MEDIUM_RISK";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div
          className={`p-6 text-white relative ${
            isHighRisk
              ? "bg-gradient-to-r from-rose-700 via-rose-800 to-slate-900"
              : isMedRisk
              ? "bg-gradient-to-r from-amber-700 via-amber-800 to-slate-900"
              : "bg-gradient-to-r from-emerald-700 via-teal-800 to-slate-900"
          }`}
        >
          <button
            onClick={onClose}
            className="absolute top-5 right-5 text-white/70 hover:text-white p-1 rounded-full hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-white/20 text-white border border-white/30">
              Module F • Pre-Submission Quality Audit
            </span>
          </div>
          <h2 className="text-xl font-bold text-white">{t("rejectionRiskTitle")}</h2>
          <p className="text-xs text-white/90 mt-1">{t("rejectionRiskDesc")}</p>
        </div>

        {/* Report Body */}
        <div className="p-6 max-h-[60vh] overflow-y-auto space-y-5">
          {isLoading ? (
            <div className="py-12 text-center text-slate-500 text-sm flex flex-col items-center gap-2">
              <RefreshCw className="w-6 h-6 animate-spin text-teal-600" />
              <span>{lang === "hi" ? "दस्तावेज़ों और फ़ील्ड्स का विश्लेषण किया जा रहा है..." : "Auditing application against scrutiny rejection algorithms..."}</span>
            </div>
          ) : (
            <>
              {/* Executive Summary Card */}
              <div
                className={`p-4 rounded-xl border flex items-start gap-3 ${
                  isHighRisk
                    ? "bg-rose-50 border-rose-300 text-rose-950"
                    : isMedRisk
                    ? "bg-amber-50 border-amber-300 text-amber-950"
                    : "bg-emerald-50 border-emerald-300 text-emerald-950"
                }`}
              >
                {isHighRisk ? (
                  <AlertTriangle className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
                ) : isMedRisk ? (
                  <ShieldAlert className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                )}

                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold">
                      {lang === "hi" ? riskReport.risk_badge_hi : riskReport.risk_badge_en}
                    </span>
                    <span className="text-[11px] px-2 py-0.2 rounded font-semibold uppercase bg-white/80 border">
                      {riskReport.issues?.length || 0} {lang === "hi" ? "चेक ध्वज" : "flags"}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed">
                    {lang === "hi" ? riskReport.summary_hi : riskReport.summary_en}
                  </p>
                </div>
              </div>

              {/* Detected Issues List */}
              {riskReport.issues && riskReport.issues.length > 0 ? (
                <div className="space-y-3">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                    {lang === "hi" ? "पहचानी गई संभावित त्रुटियां" : "Detected Rejection Risks & Remediation"}
                  </h3>

                  <div className="space-y-3">
                    {riskReport.issues.map((issue, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2 hover:border-slate-300 transition-colors"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900">
                            {lang === "hi" ? issue.issue_hi : issue.issue_en}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                              issue.severity === "HIGH"
                                ? "bg-rose-100 text-rose-800 border border-rose-300"
                                : "bg-amber-100 text-amber-800 border border-amber-300"
                            }`}
                          >
                            {issue.severity === "HIGH" ? t("riskSeverityHigh") : t("riskSeverityMed")}
                          </span>
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed">
                          {lang === "hi" ? issue.explanation_hi : issue.explanation_en}
                        </p>

                        <div className="text-xs font-medium text-teal-800 bg-teal-50/80 p-2.5 rounded-lg border border-teal-200 flex items-start gap-1.5">
                          <Wrench className="w-3.5 h-3.5 text-teal-700 shrink-0 mt-0.5" />
                          <div>
                            <strong>{lang === "hi" ? "सुझाव:" : "Suggested Correction:"}</strong>{" "}
                            {lang === "hi" ? issue.correction_hi : issue.correction_en}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center bg-slate-50 rounded-xl border border-slate-200">
                  <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto mb-2" />
                  <h4 className="text-sm font-bold text-slate-800">
                    {lang === "hi" ? "आवेदन पूरी तरह से त्रुटिरहित है!" : "Zero Rejection Risks Detected!"}
                  </h4>
                  <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                    {lang === "hi"
                      ? "आपके सभी दस्तावेज़ स्पष्ट हैं, नाम का मिलान सत्यापित है और अनिवार्य फ़ील्ड्स भरे हुए हैं।"
                      : "Document legibility, identity checks, and required parameters passed scrutiny."}
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-5 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                onClose();
                onBackToDocs();
              }}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 flex items-center gap-1"
            >
              <span>{lang === "hi" ? "दस्तावेज़ सुधारें" : "Fix Documents"}</span>
            </button>
            <button
              onClick={() => {
                onClose();
                onBackToForm();
              }}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 flex items-center gap-1"
            >
              <span>{lang === "hi" ? "फ़ॉर्म सुधारें" : "Edit Form"}</span>
            </button>
          </div>

          <button
            onClick={() => {
              onClose();
              onProceedToPreview(riskReport);
            }}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-semibold text-xs shadow-md shadow-teal-700/20 active:scale-98 transition-all"
          >
            <span>{t("previewApplication")}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
