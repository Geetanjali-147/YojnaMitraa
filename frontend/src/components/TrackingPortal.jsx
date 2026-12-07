import React, { useState, useEffect } from "react";
import { useLanguage } from "../context/LanguageContext";
import {
  FileText, CheckCircle2, Clock, ShieldCheck, Printer,
  RefreshCw, Building2, User, ArrowLeft, AlertCircle, Share2
} from "lucide-react";

export default function TrackingPortal({ trackingId, onBackToDashboard }) {
  const { lang, t } = useLanguage();

  const [applicationData, setApplicationData] = useState(null);
  const [schemeData, setSchemeData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSimulating, setIsSimulating] = useState(false);

  const fetchStatus = () => {
    if (!trackingId) return;
    setIsLoading(true);
    fetch(`/api/applications/${trackingId}`)
      .then((res) => {
        if (!res.ok) throw new Error("Application not found");
        return res.json();
      })
      .then((data) => {
        setApplicationData(data.application);
        setSchemeData(data.scheme);
      })
      .catch((err) => console.error("Error fetching application:", err))
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    fetchStatus();
  }, [trackingId]);

  // Simulate Department Officer Action
  const handleSimulateStatus = async (newStatus, remarks) => {
    setIsSimulating(true);
    try {
      await fetch(`/api/applications/${trackingId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus, remarks: remarks })
      });
      fetchStatus();
    } catch (err) {
      console.error("Status update error:", err);
    } finally {
      setIsSimulating(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-24 text-center max-w-xl mx-auto space-y-3">
        <RefreshCw className="w-8 h-8 text-teal-600 animate-spin mx-auto" />
        <h3 className="text-sm font-bold text-slate-800">
          {lang === "hi" ? "विभागीय पोर्टल से स्थिति लोड हो रही है..." : "Connecting to Simulated Department Portal..."}
        </h3>
      </div>
    );
  }

  if (!applicationData) {
    return (
      <div className="py-24 text-center max-w-xl mx-auto space-y-4">
        <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
        <h3 className="text-base font-bold text-slate-800">
          {lang === "hi" ? "आवेदन नहीं मिला।" : "Tracking ID not found."}
        </h3>
        <button
          onClick={onBackToDashboard}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-700 text-white"
        >
          {lang === "hi" ? "← डैशबोर्ड पर वापस जाएं" : "← Back to Dashboard"}
        </button>
      </div>
    );
  }

  const timeline = applicationData.status_timeline || [];

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      {/* Back button & Title */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBackToDashboard}
          className="flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{lang === "hi" ? "डैशबोर्ड पर वापस जाएं" : "Back to Dashboard"}</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 shadow-2xs"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{lang === "hi" ? "रसीद प्रिंट करें" : "Print Receipt"}</span>
          </button>
        </div>
      </div>

      {/* Simulated Portal Banner */}
      <div className="p-4 rounded-xl bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-slate-800 shadow-md">
        <div>
          <div className="flex items-center gap-2 text-xs text-teal-400 font-semibold mb-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
            <span>{lang === "hi" ? "विभागीय ट्रैकिंग गेटवे (सिम्युलेटेड)" : "Simulated Department Tracking Gateway"}</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white font-mono">
            {applicationData.tracking_id}
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {lang === "hi" ? "प्रस्तुति दिनांक:" : "Submitted on:"} {applicationData.submission_date}
          </p>
        </div>

        <div className="flex flex-col items-start sm:items-end">
          <span className="text-[11px] text-slate-400 uppercase tracking-wider">{lang === "hi" ? "वर्तमान स्थिति" : "Current Status"}</span>
          <span className="text-sm font-bold text-emerald-400 bg-emerald-950/80 px-3 py-1 rounded-full border border-emerald-800">
            {applicationData.status?.replace(/_/g, " ").toUpperCase()}
          </span>
        </div>
      </div>

      {/* Scheme & Applicant Overview Card */}
      <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-3">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
            {lang === "hi" ? "योजना विवरण" : "Scheme Details"}
          </span>
          <h3 className="text-base font-bold text-slate-900">
            {lang === "hi" ? schemeData?.name_hi || applicationData.scheme_code : schemeData?.name_en || applicationData.scheme_code}
          </h3>
          <p className="text-xs text-slate-600 flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-teal-600" />
            <span>{lang === "hi" ? schemeData?.department_hi : schemeData?.department_en}</span>
          </p>
        </div>

        <div className="space-y-3">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
            {lang === "hi" ? "आवेदक विवरण" : "Applicant Details"}
          </span>
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-teal-600" />
            <span className="text-sm font-bold text-slate-900">{applicationData.applicant_name}</span>
          </div>
          <div className="text-xs text-slate-600 space-y-1">
            <div>
              <strong>{lang === "hi" ? "डीबीटी बैंक खाता:" : "DBT Account:"}</strong>{" "}
              {applicationData.applicant_data?.bank_name || "State Bank of India"} (
              {applicationData.applicant_data?.account_number
                ? `XXXX ${String(applicationData.applicant_data.account_number).slice(-4)}`
                : "Seeded"}
              )
            </div>
            <div>
              <strong>{lang === "hi" ? "संलग्न दस्तावेज़:" : "Attached Docs:"}</strong>{" "}
              {applicationData.attached_docs?.length || 0} {lang === "hi" ? "प्रतियां" : "verified items"}
            </div>
          </div>
        </div>
      </div>

      {/* Real-time Status Tracker Timeline */}
      <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-5">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 className="text-sm font-bold text-slate-800">
            {lang === "hi" ? "आवेदन प्रगति टाइमलाइन" : "Application Progress Timeline"}
          </h3>
          <span className="text-xs text-slate-500 font-mono">
            {timeline.length} {lang === "hi" ? "चरण दर्ज" : "events recorded"}
          </span>
        </div>

        <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-teal-200">
          {timeline.map((event, idx) => (
            <div key={idx} className="relative group">
              <span className="absolute -left-6 top-0.5 w-4 h-4 rounded-full bg-teal-600 border-2 border-white ring-2 ring-teal-300"></span>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900">{event.title}</span>
                  <span className="text-[10px] text-slate-400 font-mono">{event.timestamp}</span>
                </div>
                <p className="text-xs text-slate-600">{event.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Demonstration Controls for Judges / Reviewers */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-teal-50 to-blue-50 border border-teal-200 shadow-xs space-y-3">
        <div className="flex items-center gap-2 text-teal-900 font-bold text-xs uppercase tracking-wide">
          <ShieldCheck className="w-4 h-4 text-teal-700" />
          <span>{lang === "hi" ? "डेमो इंटरेक्शन: संवीक्षा अधिकारी क्रियाएं" : "Demo Simulation: Department Officer Controls"}</span>
        </div>
        <p className="text-xs text-slate-600">
          {lang === "hi"
            ? "परीक्षण एवं मूल्यांकन हेतु नीचे दिए गए बटनों से स्थिति को अगले स्तर पर ले जाएं:"
            : "Simulate administrative officer review to test the live lifecycle of this application:"}
        </p>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            onClick={() =>
              handleSimulateStatus(
                "doc_verification",
                "Physical OCR hash and Aadhaar biometric linkage verified successfully by L1 Scrutiny Officer."
              )
            }
            disabled={isSimulating}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-white border border-teal-300 hover:bg-teal-100 text-teal-800 shadow-2xs transition-colors"
          >
            1. Verify Documents (L1)
          </button>
          <button
            onClick={() =>
              handleSimulateStatus(
                "field_inspection",
                "Field Inspection passed by Tehsil Panchayat Nodal Team. Beneficiary criteria confirmed."
              )
            }
            disabled={isSimulating}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-white border border-blue-300 hover:bg-blue-100 text-blue-800 shadow-2xs transition-colors"
          >
            2. Pass Field Verification
          </button>
          <button
            onClick={() =>
              handleSimulateStatus(
                "approved",
                "Sanction Order Issued. DBT batch scheduled for financial disbursal into Aadhaar-seeded bank account."
              )
            }
            disabled={isSimulating}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs transition-colors"
          >
            3. Issue Sanction Order (Approve)
          </button>
        </div>
      </div>
    </div>
  );
}
