import React, { useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import confetti from "canvas-confetti";
import {
  X, CheckCircle, Volume2, ShieldCheck, FileText,
  AlertTriangle, Building2, User, Send, CheckCircle2
} from "lucide-react";

export default function ApplicationPreviewModal({
  isOpen,
  onClose,
  scheme,
  citizenProfile,
  formData,
  attachedDocs,
  riskReport,
  onSubmitSuccess
}) {
  const { lang, t, speak, stopSpeaking, isSpeaking } = useLanguage();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedDeclaration, setConfirmedDeclaration] = useState(true);

  if (!isOpen || !scheme) return null;

  const schemeName = lang === "hi" ? scheme.scheme_name_hi || scheme.name_hi : scheme.scheme_name_en || scheme.name_en;
  const deptName = lang === "hi" ? scheme.department_hi : scheme.department_en;

  // Voice Read-Back Handler
  const handleVoiceReadBack = async () => {
    try {
      const res = await fetch("/api/voice/readback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          app_data: {
            applicant_name: formData.applicant_name || citizenProfile?.name,
            bank_name: formData.bank_name || "State Bank of India",
            account_number: formData.account_number || "319800010001234"
          },
          scheme_name: schemeName,
          lang: lang
        })
      });
      const data = await res.json();
      speak(data.script);
    } catch (err) {
      console.error("Readback error:", err);
      const fallbackScript = lang === "hi"
        ? `नमस्ते ${citizenProfile?.name} जी। आपने ${schemeName} के लिए आवेदन तैयार किया है। कृपया पुष्टि करें।`
        : `Hello ${citizenProfile?.name}. You have prepared the application for ${schemeName}. Please confirm.`;
      speak(fallbackScript);
    }
  };

  // Final Mock Submission
  const handleFinalSubmit = async () => {
    if (!confirmedDeclaration) {
      alert(lang === "hi" ? "कृपया घोषणा पत्र स्वीकार करें।" : "Please accept the applicant declaration.");
      return;
    }

    setIsSubmitting(true);
    stopSpeaking();

    try {
      const res = await fetch("/api/applications/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheme_code: scheme.scheme_code || scheme.code,
          citizen_id: citizenProfile?.citizen_id,
          applicant_name: formData.applicant_name || citizenProfile?.name || "Citizen",
          applicant_data: formData,
          attached_docs: attachedDocs,
          risk_report: riskReport || {}
        })
      });

      if (!res.ok) throw new Error("Submission failed");
      const result = await res.json();

      // Confetti celebration
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 }
        });
      } catch (e) {}

      // Play success audio
      if (lang === "hi") {
        speak(`बधाई हो! आपका आवेदन सफलतापूर्वक दर्ज हो गया है। आपकी ट्रैकिंग आईडी है ${result.tracking_id}।`);
      } else {
        speak(`Congratulations! Your application has been submitted with tracking ID ${result.tracking_id}.`);
      }

      onSubmitSuccess(result);
    } catch (err) {
      console.error("Submission error:", err);
      alert("Submission error. Please check backend connection.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-slate-900 text-white p-6 relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-full hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30">
              Module H • Application Preview & Confirmation
            </span>
          </div>
          <h2 className="text-xl font-bold text-white">{t("previewApplication")}</h2>
          <p className="text-xs text-slate-300 mt-1">
            {lang === "hi"
              ? "कृपया अपने आवेदन का अंतिम पूर्वावलोकन देखें। आप बोलकर भी सुन सकते हैं।"
              : "Review your completed application and listen to audio confirmation before mock submission."}
          </p>

          {/* Voice Read Back Action Banner */}
          <div className="mt-4 p-3 rounded-xl bg-teal-900/60 border border-teal-700/60 flex items-center justify-between">
            <div className="flex items-center gap-2.5 text-xs text-teal-200">
              <Volume2 className={`w-4 h-4 ${isSpeaking ? "animate-bounce text-amber-300" : "text-teal-400"}`} />
              <span>
                {isSpeaking
                  ? (lang === "hi" ? "आवेदन विवरण बोलकर सुनाया जा रहा है..." : "Reading out application details...")
                  : (lang === "hi" ? "आवाज़ में आवेदन सुनकर पुष्टि करें:" : "Listen to audio read-back:")}
              </span>
            </div>
            <button
              onClick={handleVoiceReadBack}
              className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-semibold text-xs shadow-xs transition-colors"
            >
              {isSpeaking ? (lang === "hi" ? "रोकें" : "Stop") : (lang === "hi" ? "🔊 बोलकर सुनें" : "🔊 Read Aloud")}
            </button>
          </div>
        </div>

        {/* Preview Details Body */}
        <div className="p-6 max-h-[58vh] overflow-y-auto space-y-5">
          {/* Scheme Summary */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-teal-700 uppercase tracking-wider">{scheme.category}</span>
              <span className="text-xs text-slate-500 font-mono">Code: {scheme.scheme_code || scheme.code}</span>
            </div>
            <h3 className="text-base font-bold text-slate-900">{schemeName}</h3>
            <p className="text-xs text-slate-600 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-slate-400" />
              <span>{deptName}</span>
            </p>
          </div>

          {/* Applicant & Form Fields Grid */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              {lang === "hi" ? "आवेदक एवं फ़ॉर्म विवरण" : "Applicant & Form Parameters"}
            </h4>
            <div className="grid grid-cols-2 gap-3 text-xs">
              {Object.entries(formData).map(([k, v]) => {
                if (typeof v === "object" || !v) return null;
                const formattedKey = k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
                return (
                  <div key={k} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block text-[11px]">{formattedKey}</span>
                    <span className="font-semibold text-slate-900 block truncate">{String(v)}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Attached Documents Checklist */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              {lang === "hi" ? "संलग्न सत्यापित दस्तावेज़" : "Attached Scrutiny Documents"}
            </h4>
            <div className="space-y-1.5">
              {attachedDocs.map((doc, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-teal-50/60 border border-teal-200 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    <span className="font-semibold text-teal-950">{doc.file_name || doc.doc_type}</span>
                  </div>
                  <span className="text-[11px] text-teal-700 font-mono">
                    Score: {doc.blur_score} • {doc.readability_status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Simulated Disclaimer */}
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
            <strong>{lang === "hi" ? "सिम्युलेशन सूचना:" : "Simulated Portal Notice:"}</strong>{" "}
            {lang === "hi"
              ? "यह योजनामित्रा का मॉक सबमिशन गेटवे है। यह प्रदर्शन एवं परीक्षण हेतु तैयार किया गया प्रोटोटाइप है।"
              : "This is a prototype simulated department gateway for demonstration and verification purposes."}
          </div>

          {/* Declaration Checkbox */}
          <div className="p-3.5 rounded-xl border border-slate-300 bg-white">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmedDeclaration}
                onChange={(e) => setConfirmedDeclaration(e.target.checked)}
                className="w-4 h-4 mt-0.5 text-teal-600 rounded border-slate-300 focus:ring-teal-500"
              />
              <span className="text-xs text-slate-700 font-medium leading-relaxed">
                {lang === "hi"
                  ? "मैं प्रमाणित करता/करती हूँ कि आवेदन में दी गई सभी जानकारी पूर्णतः सत्य एवं सही है। मैं इसे विभागीय पोर्टल पर जमा करने की पुष्टि करता/करती हूँ।"
                  : "I certify that all details provided are true and accurate to the best of my knowledge. I authorize mock submission to the department."}
              </span>
            </label>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-5 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold rounded-lg text-slate-600 hover:text-slate-900"
          >
            {t("cancel")}
          </button>
          <button
            onClick={handleFinalSubmit}
            disabled={isSubmitting || !confirmedDeclaration}
            className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-bold text-xs shadow-md shadow-emerald-700/20 active:scale-98 transition-all"
          >
            <Send className="w-3.5 h-3.5" />
            <span>
              {isSubmitting
                ? (lang === "hi" ? "जमा किया जा रहा है..." : "Submitting to Portal...")
                : t("confirmSubmitBtn")}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
