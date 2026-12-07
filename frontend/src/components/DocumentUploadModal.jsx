import React, { useState, useEffect, useRef } from "react";
import { useLanguage } from "../context/LanguageContext";
import { X, UploadCloud, CheckCircle2, AlertTriangle, ArrowRight, Sparkles, Volume2, Square } from "lucide-react";
import { extractCoreFields, describeAutofill, buildAutofillSpeech } from "../autofillUtils";

const BLUR_THRESHOLD = 75; // keep in sync with BLUR_THRESHOLD in document_engine.py
const MAX_FILE_MB = 10;

// Badge colours for the three result states.
const STATUS_STYLES = {
  "Needs Review": "bg-rose-100 text-rose-800 border border-rose-200",
  "Check Incomplete": "bg-rose-100 text-rose-800 border border-rose-200",
  "Minor Review": "bg-amber-100 text-amber-800 border border-amber-200",
  "Verified & Ready": "bg-emerald-100 text-emerald-800 border border-emerald-200",
};

export default function DocumentUploadModal({
  isOpen,
  onClose,
  scheme,
  citizenProfile,
  onProceedToForm,
  onApplyAutofill,
  attachedDocs,
  setAttachedDocs,
}) {
  const { lang, t, speak, isSpeaking, stopSpeaking } = useLanguage();

  const firstDocType = scheme?.required_docs?.[0]?.doc_type || "aadhaar";
  const [selectedDocType, setSelectedDocType] = useState(firstDocType);
  const [isUploading, setIsUploading] = useState(false);
  const [currentAnalysis, setCurrentAnalysis] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [uploadError, setUploadError] = useState(null);
  const [autofillApplied, setAutofillApplied] = useState(false);
  const objectUrlsRef = useRef([]); // blob URLs we created, so they can be released

  // When a different scheme is opened, start from its first document and clear old results.
  useEffect(() => {
    setSelectedDocType(firstDocType);
    setCurrentAnalysis(null);
    setPreviewUrl(null);
    setUploadError(null);
    setAutofillApplied(false);
  }, [scheme?.id, firstDocType]);

  // Reset the "applied" confirmation whenever the reviewed document changes.
  useEffect(() => {
    setAutofillApplied(false);
  }, [currentAnalysis]);

  // Release blob URLs when the modal unmounts.
  useEffect(
    () => () => {
      objectUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      objectUrlsRef.current = [];
    },
    []
  );

  if (!isOpen || !scheme) return null;

  const requiredDocs = scheme.required_docs || [];
  const requiredTypes = requiredDocs.map((d) => d.doc_type);
  const attachedCount = attachedDocs.filter((d) => requiredTypes.includes(d.doc_type)).length;

  // Helper to create synthetic sample images for instant testing.
  // The "blurry" sample is really blurred (not just greyed), so the backend's sharpness check flags it.
  const createSampleImageBlob = (type, isBlurry = false) => {
    const canvas = document.createElement("canvas");
    canvas.width = 700;
    canvas.height = 450;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "#0d9488";
    ctx.lineWidth = 6;
    ctx.strokeRect(15, 15, canvas.width - 30, canvas.height - 30);

    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 20px sans-serif";
    if (type === "aadhaar") {
      ctx.fillText("GOVERNMENT OF INDIA / भारत सरकार", 40, 60);
      ctx.font = "14px sans-serif";
      ctx.fillStyle = "#334155";
      ctx.fillText("UNIQUE IDENTIFICATION AUTHORITY OF INDIA", 40, 85);

      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 18px sans-serif";
      ctx.fillText(`Name: ${citizenProfile?.name || "Ramesh Kumar Sharma"}`, 40, 160);
      ctx.font = "16px sans-serif";
      ctx.fillText(`DOB: ${citizenProfile?.dob || "15/08/1984"}`, 40, 200);
      ctx.fillText(`Gender: ${citizenProfile?.gender === "female" ? "Female / महिला" : "Male / पुरुष"}`, 40, 230);

      ctx.fillStyle = "#0d9488";
      ctx.font = "bold 24px monospace";
      ctx.fillText("5432 9876 1234", 40, 310);
    } else if (type === "income_cert") {
      ctx.fillText("REVENUE DEPARTMENT / राजस्व विभाग", 40, 60);
      ctx.font = "14px sans-serif";
      ctx.fillStyle = "#334155";
      ctx.fillText("OFFICE OF THE TEHSILDAR - INCOME CERTIFICATE", 40, 85);

      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 18px sans-serif";
      ctx.fillText(`Applicant: ${citizenProfile?.name || "Ramesh Kumar Sharma"}`, 40, 160);
      ctx.fillText(
        `Annual Household Income: Rs. ${citizenProfile?.annual_income?.toLocaleString("en-IN") || "95,000"}/-`,
        40,
        200
      );
      ctx.fillText("Date of Issue: 12/01/2026", 40, 240);
    } else {
      ctx.fillText("OFFICIAL RECORD OF RIGHTS / KHASRA-KHATAUNI", 40, 60);
      ctx.font = "bold 18px sans-serif";
      ctx.fillText(`Landholder: ${citizenProfile?.name || "Ramesh Kumar"}`, 40, 160);
      ctx.fillText(`Land Area: ${citizenProfile?.land_holding_acres || 1.8} Acres`, 40, 200);
      ctx.fillText("Village: Rampur, Tehsil: Sadar", 40, 240);
    }

    let source = canvas;
    if (isBlurry) {
      // Real blur: draw the sharp page through a blur filter (supported in Chrome and Edge).
      const blurred = document.createElement("canvas");
      blurred.width = canvas.width;
      blurred.height = canvas.height;
      const bctx = blurred.getContext("2d");
      bctx.filter = "blur(4px)";
      bctx.drawImage(canvas, 0, 0);
      source = blurred;
    }

    return new Promise((resolve) => {
      source.toBlob((blob) => resolve(blob), "image/jpeg", 0.92);
    });
  };

  const checkFile = (file) => {
    const okType = file.type.startsWith("image/") || file.type === "application/pdf";
    if (!okType) return lang === "hi" ? "कृपया PNG, JPG या PDF फ़ाइल चुनें।" : "Please choose a PNG, JPG or PDF file.";
    if (file.size > MAX_FILE_MB * 1024 * 1024)
      return lang === "hi" ? `फ़ाइल ${MAX_FILE_MB}MB से बड़ी है।` : `File is larger than ${MAX_FILE_MB}MB.`;
    return null;
  };

  const saveAnalysis = (analysis, targetType, url) => {
    setCurrentAnalysis(analysis);
    setPreviewUrl(url);
    setAttachedDocs((prev) => [...prev.filter((d) => d.doc_type !== targetType), analysis]);
  };

  // Upload file to Backend Document Engine (with a client-side fallback that never claims "verified")
  const handleUploadFile = async (file, docTypeOverride = null) => {
    const problem = checkFile(file);
    if (problem) {
      setUploadError(problem);
      return;
    }
    setUploadError(null);

    const targetType = docTypeOverride || selectedDocType;
    setIsUploading(true);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("doc_type", targetType);
    formData.append("citizen_name", citizenProfile?.name || "");
    formData.append("declared_income", citizenProfile?.annual_income || 0);

    // Always keep a local preview of what the person uploaded (images only).
    const localUrl = file.type.startsWith("image/") ? URL.createObjectURL(file) : null;
    if (localUrl) objectUrlsRef.current.push(localUrl);

    try {
      const res = await fetch("/api/documents/upload", { method: "POST", body: formData });
      if (!res.ok) throw new Error("Upload HTTP error: " + res.status);
      const analysis = await res.json();
      saveAnalysis({ ...analysis, file_name: analysis.file_name || file.name }, targetType, analysis.file_url || localUrl);
    } catch (err) {
      console.warn("Backend document upload unavailable or errored, using local fallback:", err);

      const isBlurrySample = file.name && file.name.includes("blurry");
      const blurScore = isBlurrySample ? 45.0 : null; // without the backend we cannot measure real sharpness
      const isBlurry = blurScore !== null && blurScore < BLUR_THRESHOLD;

      const fallbackAnalysis = {
        doc_type: targetType,
        file_name: file.name,
        file_url: localUrl,
        blur_score: blurScore,
        readability_status: isBlurry ? "Needs Review (Blurry)" : "Unknown",
        // Never show "Verified" when the checks did not run.
        status_label: "Check Incomplete",
        ocr_source: "none",
        ocr_extracted_text:
          `[OCR ENGINE UNAVAILABLE]\nBackend document analysis service could not be reached.\nDocument Type: ${targetType.toUpperCase()}\nNo text was extracted.\nStatus: Pre-submission check incomplete`,
        extracted_fields: {
          masked_id: "Not Detected",
          extracted_name: "OCR Unavailable – Backend Required",
          extracted_income: null,
          extracted_date: "Not Detected",
          name_similarity_pct: null,
        },
        issues: [
          ...(isBlurry
            ? [
              {
                code: "BLURRY_DOCUMENT",
                severity: "HIGH",
                title_en: "Document Image is Blurry",
                title_hi: "दस्तावेज़ की छवि धुंधली है",
                description_en: `Image sharpness score (${blurScore}) is below readable threshold (${BLUR_THRESHOLD}).`,
                description_hi: `दस्तावेज़ की स्पष्टता (${blurScore}) मानक (${BLUR_THRESHOLD}) से कम है।`,
                suggestion_en: "Re-upload a flat, well-lit, steady photograph or clear PDF scan.",
                suggestion_hi: "कृपया दस्तावेज़ को समतल सतह पर रखकर अच्छी रोशनी में पुनः फ़ोटो लें।",
              },
            ]
            : []),
          {
            code: "OCR_UNAVAILABLE",
            severity: "HIGH",
            title_en: "Document Check Could Not Run",
            title_hi: "दस्तावेज़ जाँच नहीं हो सकी",
            description_en:
              "The document intelligence backend is not running, so sharpness, name and ID checks were skipped. This document is not verified.",
            description_hi:
              "दस्तावेज़ बुद्धिमत्ता बैकएंड नहीं चल रहा, इसलिए स्पष्टता, नाम और आईडी की जाँच नहीं हुई। यह दस्तावेज़ सत्यापित नहीं है।",
            suggestion_en: "Start the backend server (run start_yojnamitraa.bat or python main.py) and upload again.",
            suggestion_hi: "बैकएंड सर्वर प्रारंभ करें और दोबारा अपलोड करें।",
          },
        ],
        authenticity_disclaimer_en: "Pre-submission inspection did not complete.",
        authenticity_disclaimer_hi: "प्रारंभिक दस्तावेज़ जाँच पूर्ण नहीं हुई।",
      };

      saveAnalysis(fallbackAnalysis, targetType, localUrl);
    } finally {
      setIsUploading(false);
    }
  };

  const handleLoadSample = async (sampleType, isBlurry = false) => {
    setSelectedDocType(sampleType);
    const blob = await createSampleImageBlob(sampleType, isBlurry);
    const filename = `${sampleType}_${isBlurry ? "blurry_sample" : "verified_sample"}.jpg`;
    const sampleFile = new File([blob], filename, { type: "image/jpeg" });
    await handleUploadFile(sampleFile, sampleType);
  };

  const isDocAttached = (docType) => attachedDocs.some((d) => d.doc_type === docType);
  const blurScore = currentAnalysis?.blur_score;
  const hasBlurScore = typeof blurScore === "number";
  const similarity = currentAnalysis?.extracted_fields?.name_similarity_pct;

  // Core fields the current document can contribute to the citizen profile / form.
  const autofillPatch = currentAnalysis ? extractCoreFields(currentAnalysis) : {};
  const autofillRows = describeAutofill(autofillPatch, lang);
  const canApplyProfile = autofillRows.length > 0;

  // The masked ID is a form field (not stored in the profile), but it is still part
  // of what was read from the document, so it appears in the review and the readback.
  // Bank identifiers found on a passbook are shown the same way.
  const extractedFields = currentAnalysis?.extracted_fields;
  const maskedId = extractedFields?.masked_id;
  const extraRows = [];
  if (maskedId && maskedId !== "Not Detected") {
    extraRows.push({
      key: "masked_id",
      label: lang === "hi" ? "पहचान नंबर" : "ID Number",
      value: maskedId,
    });
  }
  if (extractedFields?.extracted_account_number && extractedFields.extracted_account_number !== "Not Detected") {
    extraRows.push({
      key: "account_number",
      label: lang === "hi" ? "खाता संख्या" : "Account Number",
      value: extractedFields.extracted_account_number,
    });
  }
  if (extractedFields?.extracted_ifsc && extractedFields.extracted_ifsc !== "Not Detected") {
    extraRows.push({ key: "ifsc", label: "IFSC", value: extractedFields.extracted_ifsc });
  }
  if (extractedFields?.extracted_bank_name && extractedFields.extracted_bank_name !== "Not Detected") {
    extraRows.push({
      key: "bank_name",
      label: lang === "hi" ? "बैंक का नाम" : "Bank Name",
      value: extractedFields.extracted_bank_name,
    });
  }
  if (extractedFields?.extracted_income_cert_no && extractedFields.extracted_income_cert_no !== "Not Detected") {
    extraRows.push({
      key: "income_cert_no",
      label: lang === "hi" ? "आय प्रमाणपत्र संख्या" : "Income Certificate No",
      value: extractedFields.extracted_income_cert_no,
    });
  }
  if (
    extractedFields?.extracted_ration_card_no &&
    extractedFields.extracted_ration_card_no !== "Not Detected"
  ) {
    extraRows.push({
      key: "ration_card_no",
      label: lang === "hi" ? "राशन कार्ड संख्या" : "Ration Card No",
      value: extractedFields.extracted_ration_card_no,
    });
  }
  const reviewRows = [...autofillRows, ...extraRows];
  const hasAutofill = reviewRows.length > 0;

  const handleApplyAutofill = () => {
    if (!canApplyProfile) return;
    if (onApplyAutofill) onApplyAutofill(autofillPatch);
    setAutofillApplied(true);
  };

  // Reads the detected details aloud again in the review stage.
  const handleSpeakAutofill = () => {
    if (isSpeaking) {
      stopSpeaking();
      return;
    }
    speak(buildAutofillSpeech(reviewRows, lang));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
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
              Module D • Document Intelligence
            </span>
            <span className="text-xs text-teal-200">OpenCV + OCR Analysis</span>
          </div>
          <h2 className="text-xl font-bold text-white">{t("docIntelligenceTitle")}</h2>
          <p className="text-xs text-teal-100 mt-1">{t("docIntelligenceDesc")}</p>
        </div>

        {/* Modal Body */}
        <div className="p-6 max-h-[65vh] overflow-y-auto space-y-6">
          {/* Document Type Selector Tabs */}
          <div>
            <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-2">
              {lang === "hi" ? "अपलोड हेतु आवश्यक दस्तावेज़ चुनें" : "Select Document to Upload"}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {requiredDocs.map((doc) => {
                const attached = isDocAttached(doc.doc_type);
                return (
                  <button
                    key={doc.doc_type}
                    type="button"
                    onClick={() => {
                      setSelectedDocType(doc.doc_type);
                      const existing = attachedDocs.find((d) => d.doc_type === doc.doc_type);
                      setCurrentAnalysis(existing || null);
                      setPreviewUrl(existing?.file_url || null);
                      setUploadError(null);
                    }}
                    className={`p-2.5 text-xs font-medium rounded-lg border text-left flex items-center justify-between transition-all ${selectedDocType === doc.doc_type
                        ? "bg-teal-50 border-teal-500 text-teal-900 font-bold ring-1 ring-teal-500"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                      }`}
                  >
                    <span className="truncate">{lang === "hi" ? doc.name_hi : doc.name_en}</span>
                    {attached && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick-Test Sample Document Buttons */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
              <span>{t("sampleDocsTitle")}</span>
              <span className="text-[10px] bg-teal-100 text-teal-800 px-1.5 py-0.5 rounded font-bold">1-Click Test</span>
            </span>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={isUploading}
                onClick={() => handleLoadSample("aadhaar", false)}
                className="px-3 py-1.5 text-xs font-medium rounded-md bg-white border border-slate-300 hover:border-teal-500 hover:text-teal-700 shadow-2xs transition-colors disabled:opacity-50"
              >
                📄 {t("sampleAadhaar")}
              </button>
              <button
                type="button"
                disabled={isUploading}
                onClick={() => handleLoadSample("income_cert", false)}
                className="px-3 py-1.5 text-xs font-medium rounded-md bg-white border border-slate-300 hover:border-teal-500 hover:text-teal-700 shadow-2xs transition-colors disabled:opacity-50"
              >
                📜 {t("sampleIncome")}
              </button>
              <button
                type="button"
                disabled={isUploading}
                onClick={() => handleLoadSample(selectedDocType, true)}
                className="px-3 py-1.5 text-xs font-medium rounded-md bg-rose-50 border border-rose-300 text-rose-700 hover:bg-rose-100 shadow-2xs transition-colors disabled:opacity-50"
              >
                ⚠️ {t("sampleBlurry")}
              </button>
            </div>
          </div>

          {/* File Upload Dropzone */}
          <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center hover:border-teal-500 transition-colors bg-white">
            <input
              type="file"
              id="fileInput"
              accept="image/*,application/pdf"
              className="hidden"
              disabled={isUploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleUploadFile(file);
                e.target.value = ""; // lets the same file be chosen again
              }}
            />
            <label htmlFor="fileInput" className="cursor-pointer flex flex-col items-center">
              <UploadCloud className={`w-10 h-10 text-teal-600 mb-2 ${isUploading ? "animate-pulse" : ""}`} />
              <span className="text-sm font-semibold text-slate-800">
                {isUploading
                  ? lang === "hi"
                    ? "एआई विश्लेषण जारी है..."
                    : "Analyzing with OpenCV & OCR..."
                  : t("uploadDocBtn")}
              </span>
              <span className="text-xs text-slate-500 mt-1">PNG, JPG, PDF up to {MAX_FILE_MB}MB</span>
            </label>
            {uploadError && <p className="text-xs text-rose-700 mt-3">{uploadError}</p>}
          </div>

          {/* OCR & AI Analysis Results Section */}
          {currentAnalysis && (
            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  {lang === "hi" ? "ओसीआर एवं बुद्धिमत्ता विश्लेषण" : "AI Inspection & Extraction"}
                </span>
                <span
                  className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${STATUS_STYLES[currentAnalysis.status_label] || STATUS_STYLES["Needs Review"]
                    }`}
                >
                  {currentAnalysis.status_label}
                </span>
              </div>

              {currentAnalysis.ocr_source === "demo_sample" && (
                <div className="text-[11px] p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800">
                  {lang === "hi"
                    ? "डेमो मोड: ओसीआर को कोई पाठ नहीं मिला, इसलिए नीचे नमूना पाठ दिखाया गया है।"
                    : "Demo mode: OCR found no text, so sample text is shown below."}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Left: Preview, Blur Score & Details */}
                <div className="space-y-3">
                  {previewUrl && (
                    <img
                      src={previewUrl}
                      alt={currentAnalysis.file_name || "Uploaded document"}
                      className="w-full h-28 object-contain rounded-lg border border-slate-200 bg-slate-50"
                    />
                  )}

                  {/* Blur Meter */}
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-semibold text-slate-700">{t("blurScoreLabel")}</span>
                      <span
                        className={`font-mono font-bold ${!hasBlurScore ? "text-slate-500" : blurScore < BLUR_THRESHOLD ? "text-rose-600" : "text-emerald-600"
                          }`}
                      >
                        {hasBlurScore ? `${blurScore} (Min: ${BLUR_THRESHOLD})` : "n/a"}
                      </span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-2">
                      <div
                        className={`h-2 rounded-full ${!hasBlurScore ? "bg-slate-400" : blurScore < BLUR_THRESHOLD ? "bg-rose-500" : "bg-emerald-500"
                          }`}
                        style={{ width: hasBlurScore ? `${Math.min(100, (blurScore / 200) * 100)}%` : "0%" }}
                      ></div>
                    </div>
                    <span className="text-[11px] text-slate-500 mt-1 block">
                      {!hasBlurScore
                        ? lang === "hi"
                          ? "स्पष्टता मापी नहीं जा सकी।"
                          : "Sharpness could not be measured."
                        : blurScore < BLUR_THRESHOLD
                          ? lang === "hi"
                            ? "चेतावनी: धुंधली छवि! सरकारी संवीक्षा में अस्वीकार हो सकती है।"
                            : "Warning: Blurry image detected via OpenCV Laplacian variance."
                          : lang === "hi"
                            ? "छवि स्पष्ट एवं पठनीय है।"
                            : "Image sharpness verified clear."}
                    </span>
                  </div>

                  {/* Extracted Fields */}
                  <div className="p-3 rounded-lg bg-teal-50/70 border border-teal-200 text-xs space-y-1.5">
                    <span className="font-bold text-teal-900 block">
                      {lang === "hi" ? "पहचाने गए फ़ील्ड्स" : "Extracted Fields"}
                    </span>
                    <div>
                      <strong className="text-slate-600">{t("maskedIdLabel")}:</strong>{" "}
                      <span className="font-mono font-bold text-teal-800">{currentAnalysis.extracted_fields?.masked_id}</span>
                    </div>
                    <div>
                      <strong className="text-slate-600">{lang === "hi" ? "आवेदक नाम:" : "Applicant Name:"}</strong>{" "}
                      <span className="font-medium text-slate-800">{currentAnalysis.extracted_fields?.extracted_name}</span>
                    </div>
                    <div>
                      <strong className="text-slate-600">{t("nameSimilarityLabel")}:</strong>{" "}
                      <span className="font-bold text-slate-800">
                        {typeof similarity === "number" ? `${similarity}%` : lang === "hi" ? "तुलना नहीं हुई" : "Not compared"}
                      </span>
                    </div>
                    {currentAnalysis.extracted_fields?.extracted_income && (
                      <div>
                        <strong className="text-slate-600">{t("extractedIncomeLabel")}:</strong>{" "}
                        <span className="font-bold text-teal-800">
                          ₹{currentAnalysis.extracted_fields.extracted_income.toLocaleString("en-IN")}
                        </span>
                      </div>
                    )}
                    {currentAnalysis.extracted_fields?.extracted_account_number &&
                      currentAnalysis.extracted_fields.extracted_account_number !== "Not Detected" && (
                        <div>
                          <strong className="text-slate-600">
                            {lang === "hi" ? "खाता संख्या:" : "Account Number:"}
                          </strong>{" "}
                          <span className="font-mono font-bold text-teal-800">
                            {currentAnalysis.extracted_fields.extracted_account_number}
                          </span>
                        </div>
                      )}
                    {currentAnalysis.extracted_fields?.extracted_cif_number &&
                      currentAnalysis.extracted_fields.extracted_cif_number !== "Not Detected" && (
                        <div>
                          <strong className="text-slate-600">
                            {lang === "hi" ? "सीआईएफ़ संख्या:" : "CIF Number:"}
                          </strong>{" "}
                          <span className="font-mono font-bold text-teal-800">
                            {currentAnalysis.extracted_fields.extracted_cif_number}
                          </span>
                        </div>
                      )}
                    {currentAnalysis.extracted_fields?.extracted_ifsc &&
                      currentAnalysis.extracted_fields.extracted_ifsc !== "Not Detected" && (
                        <div>
                          <strong className="text-slate-600">IFSC:</strong>{" "}
                          <span className="font-mono font-bold text-teal-800">
                            {currentAnalysis.extracted_fields.extracted_ifsc}
                          </span>
                        </div>
                      )}
                    {currentAnalysis.extracted_fields?.extracted_bank_name &&
                      currentAnalysis.extracted_fields.extracted_bank_name !== "Not Detected" && (
                        <div>
                          <strong className="text-slate-600">
                            {lang === "hi" ? "बैंक का नाम:" : "Bank Name:"}
                          </strong>{" "}
                          <span className="font-medium text-slate-800">
                            {currentAnalysis.extracted_fields.extracted_bank_name}
                          </span>
                        </div>
                      )}
                    {currentAnalysis.extracted_fields?.extracted_ration_card_no &&
                      currentAnalysis.extracted_fields.extracted_ration_card_no !== "Not Detected" && (
                        <div>
                          <strong className="text-slate-600">
                            {lang === "hi" ? "राशन कार्ड संख्या:" : "Ration Card No:"}
                          </strong>{" "}
                          <span className="font-mono font-bold text-teal-800">
                            {currentAnalysis.extracted_fields.extracted_ration_card_no}
                          </span>
                        </div>
                      )}
                    {currentAnalysis.extracted_fields?.extracted_income_cert_no &&
                      currentAnalysis.extracted_fields.extracted_income_cert_no !== "Not Detected" && (
                        <div>
                          <strong className="text-slate-600">
                            {lang === "hi" ? "आय प्रमाणपत्र संख्या:" : "Income Certificate No:"}
                          </strong>{" "}
                          <span className="font-mono font-bold text-teal-800">
                            {currentAnalysis.extracted_fields.extracted_income_cert_no}
                          </span>
                        </div>
                      )}
                  </div>
                </div>

                {/* Right: OCR Raw Text Preview */}
                <div className="p-3 rounded-lg bg-slate-900 text-slate-200 text-xs font-mono max-h-64 overflow-y-auto space-y-1">
                  <div className="text-[10px] text-teal-400 font-bold uppercase tracking-wider mb-1 flex items-center justify-between">
                    <span>{t("ocrExtractedText")}</span>
                    <span className="text-[10px] text-slate-400">OCR Engine</span>
                  </div>
                  <pre className="whitespace-pre-wrap leading-relaxed">{currentAnalysis.ocr_extracted_text}</pre>
                </div>
              </div>

              {/* Detected Rejection Risk Checklist */}
              {currentAnalysis.issues && currentAnalysis.issues.length > 0 && (
                <div className="p-3.5 rounded-xl border border-rose-300 bg-rose-50/80 space-y-2">
                  <span className="text-xs font-bold text-rose-900 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-rose-700" />
                    <span>{lang === "hi" ? "दस्तावेज़ निरस्तीकरण जोखिम अलर्ट" : "Document Rejection Risk Alerts"}</span>
                  </span>
                  <div className="space-y-1.5">
                    {currentAnalysis.issues.map((iss, idx) => (
                      <div key={idx} className="text-xs text-rose-950 bg-white/80 p-2.5 rounded border border-rose-200">
                        <div className="font-bold text-rose-800">{lang === "hi" ? iss.title_hi : iss.title_en}</div>
                        <div className="text-[11px] text-slate-700 mt-0.5">
                          {lang === "hi" ? iss.description_hi : iss.description_en}
                        </div>
                        <div className="text-[11px] font-semibold text-teal-800 mt-1">
                          👉 {lang === "hi" ? iss.suggestion_hi : iss.suggestion_en}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Autofill Review — confirm the details read from this document */}
              {hasAutofill && (
                <div className="p-4 rounded-xl border-2 border-teal-300 bg-gradient-to-br from-teal-50 to-white space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-teal-900 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-teal-700" />
                      <span>{lang === "hi" ? "दस्तावेज़ से मिले विवरण" : "Details Found in This Document"}</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleSpeakAutofill}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        isSpeaking
                          ? "bg-rose-600 text-white border-rose-600 hover:bg-rose-700"
                          : "bg-white text-teal-800 border-teal-300 hover:bg-teal-100"
                      }`}
                      title={lang === "hi" ? "विवरण सुनें" : "Listen to details"}
                    >
                      {isSpeaking ? <Square className="w-3.5 h-3.5 fill-current" /> : <Volume2 className="w-3.5 h-3.5" />}
                      <span>{isSpeaking ? (lang === "hi" ? "रोकें" : "Stop") : lang === "hi" ? "सुनें" : "Listen"}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {reviewRows.map((row) => (
                      <div
                        key={row.key}
                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-white border border-teal-200 text-xs"
                      >
                        <span className="text-slate-500 font-medium">{row.label}</span>
                        <span className="font-bold text-slate-800 text-right">{row.value}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <p className="text-[11px] text-slate-500">
                      {canApplyProfile
                        ? lang === "hi"
                          ? "ये विवरण आपकी प्रोफ़ाइल और आवेदन पत्र में भर दिए जाएँगे।"
                          : "These details will be filled into your profile and the application form."
                        : lang === "hi"
                          ? "पहचान नंबर आवेदन पत्र में भर दिया जाएगा।"
                          : "The ID number will be filled into the application form."}
                    </p>
                    {canApplyProfile && (
                      <button
                        type="button"
                        onClick={handleApplyAutofill}
                        disabled={autofillApplied}
                        className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold shadow-sm transition-all active:scale-98 whitespace-nowrap ${
                          autofillApplied
                            ? "bg-emerald-100 text-emerald-800 border border-emerald-300 cursor-default"
                            : "bg-teal-700 hover:bg-teal-800 text-white"
                        }`}
                      >
                        {autofillApplied ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{lang === "hi" ? "प्रोफ़ाइल में भर दिया" : "Applied to Profile"}</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>{lang === "hi" ? "प्रोफ़ाइल में भरें" : "Apply to Profile"}</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-5 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="text-xs text-slate-500">
            {attachedCount} / {requiredDocs.length} {lang === "hi" ? "दस्तावेज़ संलग्न" : "documents attached"}
          </div>
          <div className="flex items-center gap-3">
            <button onClick={onClose} className="px-4 py-2 text-xs font-semibold rounded-lg text-slate-600 hover:text-slate-900">
              {t("cancel")}
            </button>
            <button
              onClick={() => {
                onClose();
                onProceedToForm();
              }}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-semibold text-xs shadow-md shadow-teal-700/20 active:scale-98 transition-all"
            >
              <span>{t("proceedToForm")}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}