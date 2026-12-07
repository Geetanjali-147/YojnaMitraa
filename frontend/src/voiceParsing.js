// voiceParsing.js
// Pure helpers for the YojnaMitraa voice assistant. No React, no browser APIs,
// so they can be unit-tested in Node.

const DEVANAGARI_DIGITS = "०१२३४५६७८९";

// ── Word matching ────────────────────────────────────────────────────────────
// \b does not work for Devanagari, so we use unicode lookarounds: a "word" must
// not be directly preceded or followed by another letter, mark or digit.
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const hasWord = (text, words) =>
  words.some((w) =>
    new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${escapeRe(w)}(?![\\p{L}\\p{M}\\p{N}])`, "u").test(text)
  );

// Plain substring check, only for long, unambiguous keywords.
export const hasAny = (text, words) => words.some((w) => text.includes(w));

// ── Yes / No ─────────────────────────────────────────────────────────────────
const NO_WORDS = [
  "no", "not", "nope", "nah", "nahi", "nahin", "nhi", "na", "galat", "wrong", "incorrect",
  "नहीं", "नही", "नहि", "ना", "गलत", "मत",
];
const YES_WORDS = [
  "yes", "yeah", "yep", "haan", "haa", "han", "ha", "ji", "jee", "sahi", "theek", "thik",
  "correct", "right", "ok", "okay", "sure",
  "हाँ", "हां", "हा", "जी", "सही", "ठीक", "बिल्कुल", "जरूर", "ज़रूर",
];

export const isNo = (text) => hasWord(text.toLowerCase(), NO_WORDS);
// "No, incorrect" and "नहीं, गलत है" are NOT yes, even though they contain
// words that look positive. A negation always wins.
export const isYes = (text) => hasWord(text.toLowerCase(), YES_WORDS) && !isNo(text);

const FARMER_WORDS = ["farmer", "kisan", "kisaan", "किसान", "खेती", "kheti"];
export const mentionsFarmer = (text) => hasWord(text.toLowerCase(), FARMER_WORDS);

// ── Numbers spoken as words ──────────────────────────────────────────────────
const EN_UNITS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19,
};
const EN_TENS = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};

// Hindi number words 1..100 (index = value - 1). Variants are listed below.
const HI_LIST = (
  "एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस " +
  "इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस " +
  "इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस " +
  "इकतालीस बयालीस तैंतालीस चौवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास " +
  "इक्यावन बावन तिरेपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ " +
  "इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर " +
  "इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी अस्सी " +
  "इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे " +
  "इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे सौ"
).split(" ");

const HI_MAP = {};
HI_LIST.forEach((w, i) => { HI_MAP[w] = String(i + 1); });
Object.assign(HI_MAP, {
  "पांच": "5", "छः": "6", "छे": "6", "पन्द्रह": "15", "पंचानवे": "95", "पचहतर": "75", "पिचहत्तर": "75",
  "सवा": "1.25", "डेढ़": "1.5", "डेढ": "1.5", "ढाई": "2.5", "अढ़ाई": "2.5",
});

const LAKH_RE = /^(lakhs?|lacs?|laakh|लाख)$/;
const THOUSAND_UNIT = "(?:thousand|k|hazaar|hazar|hajar|हज़ार|हजार)(?![a-z])";

// Lowercase, Devanagari digits → ASCII digits, strip currency, spoken number words → digits.
const preprocess = (raw) => {
  let t = String(raw || "")
    .toLowerCase()
    .replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)))
    .replace(/₹|\brs\b\.?|\brupees?\b|रुपये|रुपए/g, " ")
    .replace(/[।!?]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // English "ninety five" → 95, "twenty" → 20, "nine" → 9
  t = t.replace(
    new RegExp(`\\b(${Object.keys(EN_TENS).join("|")})[\\s-]+(${Object.keys(EN_UNITS).slice(1, 10).join("|")})\\b`, "g"),
    (_, tens, unit) => String(EN_TENS[tens] + EN_UNITS[unit])
  );
  t = t.replace(new RegExp(`\\b(${Object.keys(EN_TENS).join("|")})\\b`, "g"), (_, w) => String(EN_TENS[w]));
  t = t.replace(new RegExp(`\\b(${Object.keys(EN_UNITS).join("|")})\\b`, "g"), (_, w) => String(EN_UNITS[w]));

  // Hindi words → digits, and a bare "lakh" (no number before it) means 1 lakh.
  const tokens = t.split(" ").map((tok) => {
    const bare = tok.replace(/^,+|,+$/g, "");
    return HI_MAP[bare] || tok;
  });
  const out = [];
  tokens.forEach((tok, i) => {
    if (LAKH_RE.test(tok) && !/^\d/.test(tokens[i - 1] || "")) out.push("1");
    out.push(tok);
  });
  return out.join(" ");
};

// ── Income parser ────────────────────────────────────────────────────────────
// Handles: "95000", "95,000", "9 5000", "९५०००", "2.5 lakh", "1 lakh 20 thousand",
// "एक लाख बीस हजार", "ninety five thousand", "डेढ़ लाख", "95k", "10000 per month" (×12).
export const parseSpokenAmount = (text) => {
  const t = preprocess(text);
  if (!t) return null;

  const monthly = /(per month|a month|monthly|मासिक|महीने|महीना|माह|mahine|mahina)/.test(t);
  let value = null;

  // lakh (+ optional thousand part). The combined pattern must be tried before simple ones.
  const lakh = t.match(
    new RegExp(
      `(\\d+(?:\\.\\d+)?)\\s*(?:lakhs?|lacs?|laakh|लाख)` +
      `(?:\\s*(?:and|और)?\\s*(\\d+(?:\\.\\d+)?)(\\s*${THOUSAND_UNIT})?)?`
    )
  );
  if (lakh) {
    value = parseFloat(lakh[1]) * 100000;
    if (lakh[2]) {
      const n = parseFloat(lakh[2]);
      if (lakh[3] || n < 100) value += n * 1000; // "1 lakh 20" means 1 lakh 20 thousand
      else value += n;
    }
  }

  if (value === null) {
    const thousand = t.match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${THOUSAND_UNIT}`));
    if (thousand) value = parseFloat(thousand[1]) * 1000;
  }

  if (value === null) {
    // Raw digits: speech engines often split them ("9 5000") or add commas ("95,000").
    let collapsed = t;
    for (let i = 0; i < 4; i++) collapsed = collapsed.replace(/(\d)[\s,]+(\d)/g, "$1$2");
    const m = collapsed.match(/\d+(?:\.\d+)?/);
    if (m) value = parseFloat(m[0]);
  }

  if (value === null || !isFinite(value) || value <= 0) return null;
  if (monthly) value *= 12;
  value = Math.round(value);
  return value > 100000000 ? null : value; // ignore anything above ₹10 crore as a mishearing
};

// ── State parser ─────────────────────────────────────────────────────────────
const STATES = [
  ["Uttar Pradesh", ["उत्तर प्रदेश", "उत्तरप्रदेश", "uttar pradesh", "uttarpradesh", "up", "u p", "u.p.", "यूपी", "यू पी"]],
  ["Bihar", ["बिहार", "bihar"]],
  ["Madhya Pradesh", ["मध्य प्रदेश", "मध्यप्रदेश", "madhya pradesh", "mp", "m p", "एमपी"]],
  ["Rajasthan", ["राजस्थान", "rajasthan"]],
  ["Maharashtra", ["महाराष्ट्र", "maharashtra"]],
  ["Jharkhand", ["झारखंड", "झारखण्ड", "jharkhand"]],
  ["Chhattisgarh", ["छत्तीसगढ़", "छत्तीसगढ", "chhattisgarh", "chattisgarh"]],
  ["Delhi", ["दिल्ली", "delhi"]],
  ["Gujarat", ["गुजरात", "gujarat"]],
  ["Haryana", ["हरियाणा", "haryana"]],
  ["Punjab", ["पंजाब", "punjab"]],
  ["Uttarakhand", ["उत्तराखंड", "उत्तराखण्ड", "uttarakhand"]],
  ["West Bengal", ["पश्चिम बंगाल", "west bengal"]],
  ["Odisha", ["ओडिशा", "उड़ीसा", "odisha", "orissa"]],
  ["Karnataka", ["कर्नाटक", "karnataka"]],
  ["Tamil Nadu", ["तमिलनाडु", "तमिल नाडु", "tamil nadu", "tamilnadu"]],
  ["Kerala", ["केरल", "kerala"]],
  ["Telangana", ["तेलंगाना", "telangana"]],
  ["Andhra Pradesh", ["आंध्र प्रदेश", "andhra pradesh"]],
  ["Himachal Pradesh", ["हिमाचल प्रदेश", "himachal pradesh"]],
  ["Assam", ["असम", "assam"]],
];

// Returns the canonical state name, or null if nothing matched.
export const matchState = (text) => {
  const t = String(text || "").toLowerCase();
  for (const [name, aliases] of STATES) {
    if (hasWord(t, aliases)) return name;
  }
  return null;
};

// ── Scheme-search intent ─────────────────────────────────────────────────────
export const wantsSchemes = (text) =>
  hasAny(text.toLowerCase(), ["योजना", "scheme", "खोज", "पात्रता", "eligib", "yojana", "yojna"]);
