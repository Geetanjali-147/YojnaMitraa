import React, { useState, useEffect } from "react";
import { useLanguage } from "../context/LanguageContext";
import { collectAutofill } from "../autofillUtils";
import {
  X, CheckCircle, AlertCircle, FileCheck, ArrowRight,
  ShieldAlert, Sparkles, Building2, HelpCircle
} from "lucide-react";

export default function DynamicApplicationForm({
  isOpen,
  onClose,
  scheme,
  citizenProfile,
  attachedDocs,
  onProceedToRiskCheck
}) {
  const { lang, t } = useLanguage();

  const [formData, setFormData] = useState({});
  const [formSchema, setFormSchema] = useState(null);
  const [validationErrors, setValidationErrors] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!scheme) return;

    // Fetch dynamic form from Form Engine
    setIsLoading(true);
    fetch("/api/forms/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scheme_code: scheme.scheme_code || scheme.code,
        profile: citizenProfile || {}
      })
    })
      .then((res) => res.json())
      .then((data) => {
        setFormSchema(data.form);

        // Pre-fill form state
        const initial = {};
        data.form?.sections?.forEach((sec) => {
          sec.fields.forEach((f) => {
            initial[f.name] = f.initial_value !== undefined ? f.initial_value : "";
          });
        });

        // --- Auto-fill from OCR-extracted document fields ---
        // Data read from the attached documents takes priority over the profile
        // defaults that were already written into initial_value.
        if (attachedDocs && attachedDocs.length > 0) {
          // Aadhaar number lives on the form only (shown masked for security).
          const aadhaarDoc = attachedDocs.find(
            (d) =>
              d.doc_type === "aadhaar" &&
              d.extracted_fields?.masked_id &&
              d.extracted_fields.masked_id !== "Not Detected"
          );
          if (aadhaarDoc && initial.aadhaar_number !== undefined) {
            initial.aadhaar_number = aadhaarDoc.extracted_fields.masked_id;
          }

          // Core profile fields (name, dob, gender, income) merged across documents.
          const core = collectAutofill(attachedDocs);

          if (core.name) {
            if (initial.applicant_name !== undefined) initial.applicant_name = core.name;
            if (initial.full_name !== undefined) initial.full_name = core.name;
            if (initial.name !== undefined) initial.name = core.name;
          }
          if (core.dob) {
            if (initial.dob !== undefined) initial.dob = core.dob;
            if (initial.date_of_birth !== undefined) initial.date_of_birth = core.dob;
          }
          if (core.gender && initial.gender !== undefined) {
            initial.gender = core.gender;
          }
          if (core.annual_income) {
            if (initial.annual_income !== undefined) initial.annual_income = core.annual_income;
            if (initial.family_income !== undefined) initial.family_income = core.annual_income;
            if (initial.household_income !== undefined) initial.household_income = core.annual_income;
          }

          // Bank details read from a passbook fill the DBT bank section.
          const docField = (key) => {
            const doc = attachedDocs.find((d) => {
              const v = d.extracted_fields?.[key];
              return v && v !== "Not Detected";
            });
            return doc ? doc.extracted_fields[key] : null;
          };

          const bankDoc = attachedDocs.find((d) => d.extracted_fields?.account_number_full);
          if (bankDoc) {
            const bf = bankDoc.extracted_fields;
            if (initial.account_number !== undefined && bf.account_number_full) {
              initial.account_number = bf.account_number_full;
            }
            if (
              initial.ifsc_code !== undefined &&
              bf.extracted_ifsc &&
              bf.extracted_ifsc !== "Not Detected"
            ) {
              initial.ifsc_code = bf.extracted_ifsc;
            }
          }
          const bankName = docField("extracted_bank_name");
          if (initial.bank_name !== undefined && bankName) {
            initial.bank_name = bankName;
          }
          const rationCardNo = docField("extracted_ration_card_no");
          if (initial.income_cert_no !== undefined) {
            const certNo = docField("extracted_income_cert_no");
            if (certNo) initial.income_cert_no = certNo;
          }
          if (initial.ration_card_no !== undefined) {
            if (rationCardNo) {
              initial.ration_card_no = rationCardNo;
            } else {
              // Ration card numbers are often picked up as the masked ID
              // (XXXX XXXX 9484) — use it when no labelled number was found.
              const rationIdDoc = attachedDocs.find(
                (d) =>
                  d.doc_type === "ration_card" &&
                  d.extracted_fields?.masked_id &&
                  d.extracted_fields.masked_id !== "Not Detected"
              );
              if (rationIdDoc) initial.ration_card_no = rationIdDoc.extracted_fields.masked_id;
            }
          }
        }

        setFormData(initial);
      })
      .catch((err) => console.error("Error generating form:", err))
      .finally(() => setIsLoading(false));
  }, [scheme, citizenProfile]);

  if (!isOpen || !scheme) return null;

  const handleFieldChange = (fieldName, value) => {
    setFormData((prev) => ({ ...prev, [fieldName]: value }));
    // Clear validation error for that field if exists
    setValidationErrors((prev) => prev.filter((e) => e.field !== fieldName));
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();

    // Validate form submission via backend Form Engine
    try {
      const res = await fetch("/api/forms/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheme_code: scheme.scheme_code || scheme.code,
          form_data: formData
        })
      });

      const validation = await res.json();
      if (!validation.is_valid) {
        setValidationErrors(validation.errors);
        return;
      }

      // If valid, pass forward to Rejection-Risk Checker
      onProceedToRiskCheck(formData);
    } catch (err) {
      console.error("Form validation error:", err);
      onProceedToRiskCheck(formData);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-gradient-to-r from-teal-800 to-slate-900 text-white p-6 relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 text-teal-200 hover:text-white p-1 rounded-full hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-teal-600/60 text-teal-100 border border-teal-500/40">
              Module E • Form Engine
            </span>
            <span className="text-xs text-teal-200">
              {lang === "hi" ? "कॉन्फ़िगरेशन-संचालित डायनेमिक फ़ॉर्म" : "Configuration-Driven JSON Engine"}
            </span>
          </div>
          <h2 className="text-xl font-bold text-white">
            {formSchema?.title || (lang === "hi" ? "योजना आवेदन पत्र" : "Scheme Application Form")}
          </h2>
          <p className="text-xs text-teal-100 mt-1">
            {lang === "hi"
              ? "आपकी नागरिक प्रोफ़ाइल से विवरण स्वतः भर दिए गए हैं। कृपया समीक्षा करें अथवा आवश्यक सुधार करें।"
              : "Fields pre-populated automatically from citizen profile. Review and update as needed."}
          </p>
        </div>

        {/* Form Body */}
        <form onSubmit={handleFormSubmit}>
          <div className="p-6 max-h-[60vh] overflow-y-auto space-y-6">
            {isLoading && (
              <div className="py-12 text-center text-slate-500 text-sm">
                {lang === "hi" ? "फ़ॉर्म स्कीमा लोड हो रहा है..." : "Loading configuration-driven form schema..."}
              </div>
            )}

            {validationErrors.length > 0 && (
              <div className="p-3.5 rounded-xl border border-rose-300 bg-rose-50 space-y-1">
                <span className="text-xs font-bold text-rose-900 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-rose-700" />
                  <span>{lang === "hi" ? "कृपया निम्नलिखित अनिवार्य फ़ील्ड्स भरें:" : "Please complete the following required fields:"}</span>
                </span>
                <ul className="pl-5 list-disc text-xs text-rose-800">
                  {validationErrors.map((err, idx) => (
                    <li key={idx}>{lang === "hi" ? err.error_hi : err.error_en}</li>
                  ))}
                </ul>
              </div>
            )}

            {formSchema?.sections?.map((section, sIdx) => (
              <div key={sIdx} className="space-y-4">
                <div className="border-b border-slate-200 pb-1.5 flex items-center justify-between">
                  <h3 className="text-xs font-bold text-teal-900 uppercase tracking-wider">
                    {section.title}
                  </h3>
                  <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-medium">
                    Section {sIdx + 1}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {section.fields.map((field) => {
                    const isError = validationErrors.some((e) => e.field === field.name);
                    return (
                      <div
                        key={field.name}
                        className={field.type === "textarea" ? "sm:col-span-2" : ""}
                      >
                        <label className="text-xs font-semibold text-slate-700 block mb-1">
                          {field.label} {field.required && <span className="text-rose-500">*</span>}
                          {field.is_prefilled && (
                            <span className="ml-1.5 text-[10px] text-teal-600 font-normal">
                              ({lang === "hi" ? "प्रोफ़ाइल से भरा" : "prefilled"})
                            </span>
                          )}
                        </label>

                        {field.type === "select" ? (
                          <select
                            value={formData[field.name] || ""}
                            onChange={(e) => handleFieldChange(field.name, e.target.value)}
                            className={`w-full px-3 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-hidden bg-white ${
                              isError ? "border-rose-400 bg-rose-50/50" : "border-slate-300"
                            }`}
                          >
                            <option value="">{lang === "hi" ? "-- चयन करें --" : "-- Select --"}</option>
                            {field.options?.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type={field.type === "number" ? "number" : "text"}
                            value={formData[field.name] !== undefined ? formData[field.name] : ""}
                            onChange={(e) => handleFieldChange(field.name, e.target.value)}
                            placeholder={field.placeholder || ""}
                            className={`w-full px-3 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-hidden ${
                              isError ? "border-rose-400 bg-rose-50/50" : "border-slate-300"
                            }`}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Attached Documents Quick Summary */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <span className="font-bold text-slate-700 block mb-1">
                {lang === "hi" ? "संलग्न सत्यापित दस्तावेज़" : "Attached Verified Documents"}
              </span>
              <div className="flex flex-wrap gap-2">
                {attachedDocs?.map((d, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-teal-100 text-teal-900 font-medium"
                  >
                    <FileCheck className="w-3.5 h-3.5 text-teal-700" />
                    <span>{d.doc_type}</span>
                    <span className="text-[10px] text-teal-600">({d.readability_status})</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="p-5 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-lg text-slate-600 hover:text-slate-900"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-semibold text-xs shadow-md shadow-teal-700/20 active:scale-98 transition-all"
            >
              <span>{lang === "hi" ? "निरस्तीकरण जोखिम जांचें →" : "Run Rejection-Risk Checker →"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
