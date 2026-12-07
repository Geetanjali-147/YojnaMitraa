// Shared helpers for document-based autofill, used by the upload modal's review
// panel and by the dynamic application form.

const NOT_FOUND_MARKERS = ["Not Detected", "OCR Unavailable", "Not Extracted"];

// OCR returns either a real value or a placeholder such as "Not Detected in Document".
export function isRealName(name) {
  if (!name || typeof name !== "string") return false;
  return !NOT_FOUND_MARKERS.some((marker) => name.includes(marker));
}

// The profile stores dates as YYYY-MM-DD while OCR prints them as DD/MM/YYYY.
// Returns "" when the value is not a usable date.
export function toISODate(value) {
  if (!value || typeof value !== "string") return "";
  const match = value.trim().match(/^([0-3]?\d)[/-]([0-1]?\d)[/-]((?:19|20)\d{2})$/);
  if (!match) return "";
  const [, day, month, year] = match;
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

// Pulls the core profile fields (name, dob, gender, annual income) out of one
// document's analysis result. Only fields actually found in the document are set.
export function extractCoreFields(analysis) {
  const fields = analysis?.extracted_fields || {};
  const patch = {};

  if (isRealName(fields.extracted_name)) patch.name = fields.extracted_name;

  const dob = toISODate(fields.extracted_dob);
  if (dob) patch.dob = dob;

  if (fields.extracted_gender && fields.extracted_gender !== "Not Detected") {
    patch.gender = fields.extracted_gender;
  }

  if (typeof fields.extracted_income === "number" && fields.extracted_income > 0) {
    patch.annual_income = fields.extracted_income;
  }

  return patch;
}

// Preferred source document for each field type (Aadhaar is the identity record).
const DOC_PRIORITY = ["aadhaar", "income_cert", "ration_card", "land_record"];

// Merges core fields across several documents. For each field the first document
// that carries it (in priority order) wins.
export function collectAutofill(docs = []) {
  const ordered = [...docs].sort((a, b) => {
    const ai = DOC_PRIORITY.indexOf(a.doc_type);
    const bi = DOC_PRIORITY.indexOf(b.doc_type);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });

  const patch = {};
  ordered.forEach((doc) => {
    const core = extractCoreFields(doc);
    Object.entries(core).forEach(([key, value]) => {
      if (patch[key] === undefined) patch[key] = value;
    });
  });
  return patch;
}

// Turns a patch into labelled rows, used both for the review list and the readback.
export function describeAutofill(patch, lang) {
  const rows = [];
  if (patch.name) {
    rows.push({ key: "name", label: lang === "hi" ? "नाम" : "Name", value: patch.name });
  }
  if (patch.dob) {
    rows.push({ key: "dob", label: lang === "hi" ? "जन्म तिथि" : "Date of Birth", value: patch.dob });
  }
  if (patch.gender) {
    const genderText =
      patch.gender === "female" ? (lang === "hi" ? "महिला" : "Female") : lang === "hi" ? "पुरुष" : "Male";
    rows.push({ key: "gender", label: lang === "hi" ? "लिंग" : "Gender", value: genderText });
  }
  if (patch.annual_income) {
    rows.push({
      key: "annual_income",
      label: lang === "hi" ? "वार्षिक आय" : "Annual Income",
      value: `₹${Number(patch.annual_income).toLocaleString("en-IN")}`,
    });
  }
  return rows;
}

// Sentence the assistant reads aloud to confirm the filled details in the review step.
export function buildAutofillSpeech(rows, lang) {
  if (!rows.length) {
    return lang === "hi"
      ? "इस दस्तावेज़ से कोई विवरण नहीं पढ़ा जा सका।"
      : "No details could be read from this document.";
  }
  const joined = rows.map((row) => `${row.label}, ${row.value}`).join(". ");
  return lang === "hi"
    ? `दस्तावेज़ से ये विवरण मिले हैं। ${joined}।`
    : `From the document I read the following details. ${joined}.`;
}
