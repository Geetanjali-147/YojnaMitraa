"""
YojnaMitraa Document Intelligence Engine
Handles image upload, blur detection using OpenCV Laplacian variance,
OCR text extraction, field parsing (Aadhaar, PAN, Income, DOB, Name),
sensitive ID masking, and name mismatch detection.
"""

import os
import re
import shutil
import difflib
import cv2
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from typing import Dict, Any, List, Optional, Tuple

# Try importing pytesseract
try:
    import pytesseract
    PYTESSERACT_AVAILABLE = True
except ImportError:
    PYTESSERACT_AVAILABLE = False


def _find_tesseract_binary() -> Optional[str]:
    """
    Locates the native Tesseract OCR engine. pytesseract is only a wrapper, so
    the engine itself must be installed separately. We check PATH first (covers
    a normal install that added itself to PATH), then the common Windows
    locations so a fresh install works without any code change.
    """
    found = shutil.which("tesseract")
    if found:
        return found

    candidates = [
        r"C:\Program Files\Tesseract-OCR\tesseract.exe",
        r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
        os.path.join(os.environ.get("LOCALAPPDATA", ""), "Tesseract-OCR", "tesseract.exe"),
        os.path.join(os.environ.get("LOCALAPPDATA", ""), "Programs", "Tesseract-OCR", "tesseract.exe"),
    ]
    for candidate in candidates:
        if candidate and os.path.isfile(candidate):
            return candidate
    return None


TESSERACT_CMD = _find_tesseract_binary()
if PYTESSERACT_AVAILABLE and TESSERACT_CMD:
    pytesseract.pytesseract.tesseract_cmd = TESSERACT_CMD
OCR_ENGINE_AVAILABLE = PYTESSERACT_AVAILABLE and TESSERACT_CMD is not None

def _langs_in_dir(directory: str) -> set:
    """Returns the set of language codes available as .traineddata in a folder."""
    try:
        return {
            f[: -len(".traineddata")]
            for f in os.listdir(directory)
            if f.endswith(".traineddata")
        }
    except Exception:
        return set()


def _find_tessdata_dir() -> Optional[str]:
    """
    Locates an optional user-writable folder of Tesseract language files.
    Installing extra scripts (e.g. Hindi) into the system tessdata usually
    needs admin rights, so a per-user folder is supported instead. When found
    and non-empty it is handed to Tesseract via --tessdata-dir, letting extra
    languages work without elevated permissions.
    """
    candidates = [
        os.environ.get("YOJNAMITRAA_TESSDATA"),
        os.path.join(os.environ.get("LOCALAPPDATA", ""), "YojnaMitraa", "tessdata"),
        os.path.join(os.path.dirname(os.path.abspath(__file__)), "tessdata"),
    ]
    for candidate in candidates:
        if candidate and os.path.isdir(candidate) and _langs_in_dir(candidate):
            return candidate
    return None


TESSDATA_DIR = _find_tessdata_dir()
if TESSDATA_DIR:
    # Point Tesseract at the user folder. An environment variable is used rather
    # than --tessdata-dir because pytesseract splits its config with a
    # non-POSIX shlex on Windows, which mishandles quoted paths.
    os.environ["TESSDATA_PREFIX"] = TESSDATA_DIR


def _available_tesseract_langs() -> set:
    """Returns the language codes the installed Tesseract can recognise."""
    if not (PYTESSERACT_AVAILABLE and TESSERACT_CMD):
        return set()
    available = _langs_in_dir(TESSDATA_DIR) if TESSDATA_DIR else set()
    if not available:
        try:
            available = set(pytesseract.get_languages(config=""))
        except Exception:
            available = set()
    return available


def _detect_ocr_lang() -> str:
    """
    Chooses the OCR language(s) actually available to the installed Tesseract.
    Tesseract can only recognise scripts whose traineddata is present. When the
    Hindi (Devanagari) pack is installed it is combined with English so that
    bilingual Indian documents — including documents whose applicant name is
    written in Hindi — are read natively. Otherwise it falls back to English.
    """
    available = _available_tesseract_langs()
    chosen = [code for code in ("eng", "hin") if code in available]
    return "+".join(chosen) if chosen else "eng"


OCR_LANG = _detect_ocr_lang()
# Whether a Devanagari-only reading is possible. The combined eng+hin model can
# turn a Devanagari word into Latin gibberish, so a hin-only pass is used as a
# second source for Hindi names.
HINDI_OCR_AVAILABLE = "hin" in _available_tesseract_langs()


def calculate_blur_score(image_path: str) -> float:
    """
    Calculates image sharpness score using the variance of the Laplacian.
    A score below 80 is typically blurry or unreadable.
    For PDFs, the first page is rendered to an image before scoring.
    """
    try:
        ext = os.path.splitext(image_path)[1].lower()
        if ext == ".pdf":
            try:
                import fitz
                doc = fitz.open(image_path)
                pix = doc[0].get_pixmap(matrix=fitz.Matrix(2.0, 2.0), alpha=False)
                pil_img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples).convert("L")
                gray = np.array(pil_img)
                doc.close()
            except Exception as e:
                print(f"PDF render for blur failed: {e}")
                return 120.0
        else:
            image = cv2.imread(image_path)
            if image is None:
                pil_img = Image.open(image_path).convert('L')
                gray = np.array(pil_img)
            else:
                gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)

        variance = cv2.Laplacian(gray, cv2.CV_64F).var()
        return round(float(variance), 2)
    except Exception as e:
        print(f"Error calculating blur score: {e}")
        return 120.0  # Default safe score if error


def mask_aadhaar_number(text: str) -> Tuple[str, str]:
    """
    Detects 12-digit Aadhaar number pattern and masks all but last 4 digits:
    e.g. 5432 9876 1234 -> XXXX XXXX 1234
    """
    pattern = r'\b(\d{4})[\s-](\d{4})[\s-](\d{4})\b'
    match = re.search(pattern, text)
    if match:
        full_aadhaar = f"{match.group(1)} {match.group(2)} {match.group(3)}"
        masked = f"XXXX XXXX {match.group(3)}"
        return full_aadhaar, masked

    # 12 continuous digits
    pattern_cont = r'\b(\d{8})(\d{4})\b'
    match_cont = re.search(pattern_cont, text)
    if match_cont:
        full_aadhaar = match_cont.group(0)
        masked = f"XXXX XXXX {match_cont.group(2)}"
        return full_aadhaar, masked

    return "", ""


def _mask_digits(digits: str, keep: int = 4) -> str:
    """Masks all but the last `keep` digits, grouped in 4s from the right
    (e.g. 38492017465 -> 'XXX XXXX 1465')."""
    if not digits:
        return ""
    masked = "X" * max(0, len(digits) - keep) + digits[-keep:]
    groups = []
    while masked:
        groups.append(masked[-4:])
        masked = masked[:-4]
    return " ".join(reversed(groups))


def extract_account_number(text: str) -> str:
    """
    Finds a bank account number on a passbook ('Account No : 38492017465',
    'A/C No. 1234-5678-9012'). Returns the plain digits or ''.
    """
    if not text:
        return ""
    match = re.search(
        r'\b(?:account|a/c|acct)\b\s*(?:no\.?|number|#)?\s*[:\-–]?\s*(\d[\d\s\-]{5,20}\d)',
        text,
        re.IGNORECASE,
    )
    if not match:
        return ""
    digits = re.sub(r"\D", "", match.group(1))
    return digits if 8 <= len(digits) <= 18 else ""


def extract_cif_number(text: str) -> str:
    """
    Finds the Customer Information File number on a bank passbook
    ('CIF No. 88429104752'). Returns the digits or ''.
    """
    if not text:
        return ""
    # Letter lookarounds instead of \b: passbooks often print '_CIF No.' where
    # the underscore is a word character and would defeat a word boundary.
    match = re.search(r'(?<![A-Za-z])CIF(?![A-Za-z])[^\d]{0,20}(\d{6,15})', text, re.IGNORECASE)
    return match.group(1) if match else ""


def extract_ifsc(text: str) -> str:
    """
    Finds an IFSC code like 'SBIN0005923'. Tolerates OCR glyph swaps in the
    5th position, which is always '0' (@, O or Q are read for it). The branch
    portion keeps whatever alphanumeric characters were read.
    """
    if not text:
        return ""
    match = re.search(r'\b([A-Za-z]{4})[0O@Q]([A-Za-z0-9]{6})\b', text)
    if not match:
        return ""
    # OCR frequently reads 0 as O/Q in the branch portion; digits dominate real
    # IFSC branch codes, so normalising them back is the safer reading.
    branch = match.group(2).upper().translate(str.maketrans({"O": "0", "Q": "0"}))
    return match.group(1).upper() + "0" + branch


def extract_ration_card_number(text: str) -> str:
    """
    Finds a ration card / Samagra family ID on a ration card or certificate
    ('Ration Card No: BPL-8742910', 'राशन कार्ड संख्या 1234567890'). Returns the
    alphanumeric code or ''.
    """
    if not text:
        return ""
    # The captured token must contain a digit so labels like 'No'/ 'Card' are skipped.
    token = r'((?=[A-Za-z0-9\-/]*\d)[A-Za-z0-9][A-Za-z0-9\-/]{3,18})'
    # Ration-card labels are tried before generic family/member IDs so the
    # card number wins when both appear on the document.
    primary = r'(?:ration\s*card|राशन\s*कार्ड|परिवार\s*समग्र|समग्र\s*आई(?:डी|डी)?)'
    fallback = r'(?:family\s*(?:id|card)|member\s*id)'
    for label in (primary, fallback):
        for match in re.finditer(label + r'[^\n]{0,30}?' + token, text, re.IGNORECASE):
            code = match.group(1).strip(".-/")
            if 4 <= len(code) <= 20:
                return code
    return ""


def extract_income_cert_number(text: str) -> str:
    """
    Finds the certificate number on an income certificate
    ('प्रमाणपत्र No: 342241064593', 'Certificate No: INC/2026/89412').
    Returns the alphanumeric code or ''.
    """
    if not text:
        return ""
    label = r'(?:प्रमाणपत्र|प्रमाण\s*पत्र|आय\s*प्रमाण|income\s*certificate|certificate)'
    token = r'((?=[A-Za-z0-9\-/]*\d)[A-Za-z0-9][A-Za-z0-9\-/]{3,24})'
    date_like = re.compile(r'^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$')
    for match in re.finditer(label + r'[^\n]{0,20}?' + token, text, re.IGNORECASE):
        code = match.group(1).strip(".-/")
        # Skip issue/DOJ dates that sit right after the certificate title.
        if 4 <= len(code) <= 25 and not date_like.match(code):
            return code
    return ""


# Generic uppercase words that may precede 'BANK' on a passbook header but are
# never part of the bank's name.
_BANK_PRE_TOKEN = (
    r'(?!(?:GOVERNMENT|OF|THE|AND|FOR|AUTHORITY|DEPARTMENT|MINISTRY|RESERVE|INDIA)\b)'
    r'[A-Z][A-Z&.\']*'
)
_BANK_POST_TOKEN = r'[A-Z][A-Z&.\']*'
_BANK_NAME_RES = [
    # All-caps names: 'STATE BANK OF INDIA', 'PUNJAB NATIONAL BANK', 'HDFC BANK'.
    re.compile(
        r'\b(?:' + _BANK_PRE_TOKEN + r'\s+){1,4}BANK'
        r'(?:\s+OF\s+' + _BANK_POST_TOKEN + r'(?:\s+' + _BANK_POST_TOKEN + r'){0,3})?\b'
    ),
    # Mixed-case names: 'Bank of India', 'Bank of Baroda'.
    re.compile(r'\bBank of [A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,3}\b'),
]


def extract_bank_name(text: str) -> str:
    """
    Finds the bank's name on a passbook header ('STATE BANK OF INDIA',
    'Bank of India', 'PUNJAB NATIONAL BANK'). Returns '' when not found.
    """
    if not text:
        return ""
    for pattern in _BANK_NAME_RES:
        for match in pattern.finditer(text):
            name = re.sub(r"\s+", " ", match.group(0)).strip(" .,")
            # Trim account-type words the pattern may have absorbed, e.g.
            # 'Bank of India Savings Account' -> 'Bank of India'.
            name = re.split(
                r'\s+(?=(?:Savings?|Accounts?|Branches?|Passbooks?|Cards?|'
                r'Deposits?|Currents?|IFSC|MICR)\b)',
                name,
                flags=re.IGNORECASE,
            )[0].strip(" .,")
            # Reject matches that are really document headers, e.g. a match
            # that swallowed 'GOVERNMENT OF INDIA' before the bank name.
            first = name.split(" ", 1)[0].upper()
            if first in {"GOVERNMENT", "RESERVE", "AUTHORITY", "DEPARTMENT", "MINISTRY"}:
                continue
            if 4 <= len(name) <= 45:
                return name
    return ""


def extract_income_amount(text: str) -> Optional[float]:
    """
    Extracts monetary figures (e.g. Rs. 85,000, ₹1,20,000, 75000, रु. 96000).
    Also picks up an unlabelled 4–8 digit number that sits inside an income
    sentence (… आय … 96000 …) since OCR often garbles the currency symbol
    between the word 'आय' and the amount.

    When several income figures are present (e.g. monthly 8000 and annual
    96000) the largest is returned, which for welfare schemes is the relevant
    annual household income.
    """
    if not text:
        return None
    patterns = [
        # 'रु' must be followed by a digit/dot/space so it is read as the rupee
        # symbol and not as a substring of another Devanagari word (e.g. 'पुरुष').
        r'(?:Rs\.?|INR|₹|रु(?=[\d.\s])|आय|income)\s*[^\d]{0,15}([0-9,]+)',
        r'([0-9,]{4,8})\s*(?:/-|rupees|प्रति वर्ष|per annum)',
    ]
    amounts: List[float] = []
    for p in patterns:
        for m in re.finditer(p, text, re.IGNORECASE):
            clean_num = m.group(1).replace(",", "").strip()
            try:
                amounts.append(float(clean_num))
            except ValueError:
                pass
    if not amounts:
        return None
    return max(amounts)


def extract_dob_or_date(text: str) -> Optional[str]:
    """
    Extracts Date of Birth or Issue Date (DD/MM/YYYY or DD-MM-YYYY)
    """
    date_pattern = r'\b([0-3]?[0-9][/-][0-1]?[0-9][/-](?:19|20)\d{2})\b'
    match = re.search(date_pattern, text)
    if match:
        return match.group(1)
    return None


def extract_dob(text: str) -> Optional[str]:
    """
    Extracts a date that is explicitly labelled as a Date of Birth, so an income
    certificate's *issue date* is never mistaken for a birth date. Returns the
    date as printed (DD/MM/YYYY) or None.
    """
    if not text:
        return None
    date_pat = r'([0-3]?[0-9][/-][0-1]?[0-9][/-](?:19|20)\d{2})'
    label = r'(?:D\.?\s*O\.?\s*B\.?|Date\s*of\s*Birth|जन्म\s*तिथि|जन्मतिथि|जन्म\s*दिनांक)'
    match = re.search(label + r'\s*[:\-–]?\s*' + date_pat, text, re.IGNORECASE)
    if match:
        return match.group(1)
    return None


def extract_gender(text: str) -> str:
    """
    Detects the applicant's gender from common English/Hindi labels.
    Returns 'male', 'female' or '' when not confidently found.
    """
    if not text:
        return ""
    if re.search(r'\b(?:female|woman)\b|महिला|स्त्री', text, re.IGNORECASE):
        return "female"
    if re.search(r'\b(?:male|man)\b|पुरुष|पुरूष', text, re.IGNORECASE):
        return "male"
    return ""


def calculate_name_similarity(name1: str, name2: str) -> float:
    """
    Computes name similarity ratio (0.0 to 1.0) handling token reordering
    e.g. 'Ramesh Kumar Sharma' vs 'Ramesh Sharma'
    """
    if not name1 or not name2:
        return 0.0

    n1 = name1.lower().strip()
    n2 = name2.lower().strip()

    # Exact match
    if n1 == n2:
        return 1.0

    # Sequence matcher
    seq_ratio = difflib.SequenceMatcher(None, n1, n2).ratio()

    # Token overlap
    tokens1 = set(n1.split())
    tokens2 = set(n2.split())
    if tokens1 and tokens2:
        common = tokens1.intersection(tokens2)
        token_ratio = (2.0 * len(common)) / (len(tokens1) + len(tokens2))
        return round(max(seq_ratio, token_ratio), 2)

    return round(seq_ratio, 2)


# ---------------------------------------------------------------------------
# OCR pipeline
# ---------------------------------------------------------------------------

def extract_pdf_text(pdf_path: str) -> str:
    """
    Reads the embedded text layer from a PDF (e-Aadhaar, downloaded certificates,
    etc.). Returns an empty string for scanned PDFs that carry no text layer.
    """
    try:
        from pypdf import PdfReader
        reader = PdfReader(pdf_path)
        pages = [(page.extract_text() or "") for page in reader.pages]
        return "\n".join(pages).strip()
    except Exception as e:
        print(f"PDF text extraction error: {e}")
        return ""


def _preprocess_variants(pil_img: "Image.Image") -> List[Tuple[str, "Image.Image"]]:
    """
    Builds a set of progressively normalised versions of a document image so the
    OCR step can pick whichever reads best. This is deliberately generic — it
    assumes nothing about the document type and is designed to defeat the
    problems that break real uploads:
      * watermarks / stamps sitting behind the text,
      * uneven lighting, shadows and paper colour,
      * low contrast or faint ink.
    The page is first background-normalised (dividing out a heavily closed copy
    of itself), which flattens shading. It is then binarised with a ladder of
    thresholds: a global Otsu split plus adaptive splits with increasing
    constants. A watermark is lighter than the ink, so a higher constant drops
    more of it while keeping the sharp foreground strokes — trying several
    levels means the correct strength is found automatically for any document.
    """
    try:
        rgb = pil_img.convert("RGB")

        # Tesseract is happiest with reasonably large glyphs. Upscale small
        # images (typical phone crops) to give it more pixels per character.
        w, h = rgb.size
        if max(w, h) < 1600:
            scale = 1600 / max(w, h, 1)
            rgb = rgb.resize((int(w * scale), int(h * scale)), Image.LANCZOS)

        gray = cv2.cvtColor(np.array(rgb), cv2.COLOR_RGB2GRAY)

        variants: List[Tuple[str, "Image.Image"]] = [("gray", Image.fromarray(gray))]

        # Background normalisation: use a morphologically closed copy as the
        # paper background and divide it out to flatten gradients and shadows.
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25))
        background = cv2.morphologyEx(gray, cv2.MORPH_CLOSE, kernel)
        normalized = cv2.divide(gray, background, scale=255)

        # Global (Otsu) binarisation.
        _, otsu = cv2.threshold(normalized, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        variants.append(("otsu", Image.fromarray(otsu)))

        # Adaptive (local) binarisation at increasing strength. Larger constants
        # suppress lighter-than-ink watermarks and cope with uneven lighting.
        for constant in (25, 40, 55):
            adaptive = cv2.adaptiveThreshold(
                normalized, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                cv2.THRESH_BINARY, 35, constant
            )
            variants.append((f"adaptive{constant}", Image.fromarray(adaptive)))

        return variants
    except Exception as e:
        print(f"Preprocessing error: {e}")
        try:
            return [("original", pil_img.convert("RGB"))]
        except Exception:
            return []


def _tesseract_data_to_text(data: Dict[str, list]) -> Tuple[str, float, int]:
    """
    Rebuilds line-structured text from pytesseract's image_to_data output (so
    line breaks are preserved for downstream field parsing) and returns the
    mean confidence of the recognised words together with their count.
    """
    lines: Dict[Tuple[int, int, int], List[str]] = {}
    confidences: List[float] = []
    for i in range(len(data.get("text", []))):
        word = (data["text"][i] or "").strip()
        if not word:
            continue
        try:
            conf = float(data["conf"][i])
        except (TypeError, ValueError):
            conf = -1.0
        if conf >= 0:
            confidences.append(conf)
        key = (data["block_num"][i], data["par_num"][i], data["line_num"][i])
        lines.setdefault(key, []).append(word)

    ordered = sorted(lines.items(), key=lambda kv: kv[0])
    text = "\n".join(" ".join(words) for _, words in ordered)
    mean_conf = sum(confidences) / len(confidences) if confidences else 0.0
    return text, mean_conf, len(confidences)


def _ocr_single_variant(
    img: "Image.Image", lang: Optional[str] = None, psm: int = 3
) -> Tuple[str, float, int]:
    """Runs Tesseract on one image variant, returning (text, mean_conf, words)."""
    if not OCR_ENGINE_AVAILABLE:
        return "", 0.0, 0
    try:
        data = pytesseract.image_to_data(
            img,
            lang=lang or OCR_LANG,
            config=f"--oem 3 --psm {psm}",
            output_type=pytesseract.Output.DICT,
        )
        return _tesseract_data_to_text(data)
    except Exception as e:
        print(f"Pytesseract error: {e}")
        return "", 0.0, 0


def _ocr_two_column(img: "Image.Image", lang: Optional[str] = None) -> Tuple[str, float, int]:
    """
    Splits a two-column document down the middle and OCRs each column with
    single-column segmentation (psm 4), concatenating left then right.

    Many government certificates print a sentence (e.g. 'प्रमाणित किया जाता है
    कि') in the left column and the applicant name in the right column on the
    same row. Tesseract's fully-automatic layout (psm 3) reads the left column
    top-to-bottom first and drops the right-column name. Reading each column
    independently keeps both, and concatenating them places the name right
    after the certifying sentence so downstream parsing finds it.
    """
    try:
        rgb = img.convert("RGB")
        w, h = rgb.size
        mid = w // 2
        left = rgb.crop((0, 0, mid, h))
        right = rgb.crop((mid, 0, w, h))

        left_text, left_conf, left_words = _ocr_single_variant(left, lang, psm=4)
        right_text, right_conf, right_words = _ocr_single_variant(right, lang, psm=4)

        combined = (left_text + "\n" + right_text).strip()
        total_words = left_words + right_words
        mean_conf = 0.0
        if total_words:
            mean_conf = (left_conf * left_words + right_conf * right_words) / total_words
        return combined, mean_conf, total_words
    except Exception as e:
        print(f"Two-column OCR error: {e}")
        return "", 0.0, 0


def _best_ocr_text(pil_img: "Image.Image", lang: Optional[str] = None) -> str:
    """
    Runs every preprocessed variant with the given language and returns the most
    reliable reading. Selection is driven primarily by how much of the document
    was actually captured (word count), with mean confidence used only to break
    ties. This matters because a partial reading of a two-column certificate can
    have high per-word confidence while silently dropping the right-hand column
    that holds the applicant's name — a complete-but-noisier reading is far more
    useful than a crisp one that omits the key data.

    For each image variant two layout strategies are tried: the default
    fully-automatic page segmentation and a two-column split. The latter is
    needed for certificates whose name sits in a right-hand column.
    """
    # Tesseract runs as a separate process per call and releases the GIL while
    # it works, so the per-variant recognitions can run concurrently across CPU
    # cores. Every variant and both layout strategies are still evaluated and
    # scored exactly as before — only the wall-clock time changes.
    variants = _preprocess_variants(pil_img)
    groups: List[List[Tuple["Image.Image", int]]] = []
    flat: List[Tuple["Image.Image", int]] = []
    for _, variant_img in variants:
        group: List[Tuple["Image.Image", int]] = [(variant_img, 3)]
        try:
            rgb = variant_img.convert("RGB")
            w, h = rgb.size
            mid = w // 2
            group += [
                (rgb.crop((0, 0, mid, h)), 4),
                (rgb.crop((mid, 0, w, h)), 4),
            ]
        except Exception:
            pass
        groups.append(group)
        flat.extend(group)

    if not flat:
        return ""

    workers = max(1, min(6, os.cpu_count() or 1, len(flat)))
    with ThreadPoolExecutor(max_workers=workers) as pool:
        results = list(pool.map(lambda t: _ocr_single_variant(t[0], lang, t[1]), flat))

    best_text = ""
    best_score = -1.0
    pos = 0
    for group in groups:
        page_text, page_conf, page_words = results[pos]
        pos += 1
        if page_words > 0 and page_text.strip():
            # Word count dominates (completeness); confidence only breaks ties.
            score = min(page_words, 500) + page_conf * 0.05
            if score > best_score:
                best_text, best_score = page_text, score

        if len(group) == 3:
            left = results[pos]
            right = results[pos + 1]
            pos += 2
            left_text, left_conf, left_words = left
            right_text, right_conf, right_words = right
            total_words = left_words + right_words
            if total_words > 0:
                combined = (left_text + "\n" + right_text).strip()
                mean_conf = (
                    (left_conf * left_words + right_conf * right_words) / total_words
                    if total_words else 0.0
                )
                score2 = min(total_words, 500) + mean_conf * 0.05
                if combined and score2 > best_score:
                    best_text, best_score = combined, score2
    return best_text.strip()


def ocr_image_with_tesseract(image_obj) -> str:
    """
    Runs Tesseract OCR on a PIL image (or anything Image.open can handle).

    Instead of a single raw pass, several preprocessed variants are recognised
    and the most reliable reading is returned, driven by mean word confidence.
    Works for any document type with no hardcoded rules.
    """
    if not OCR_ENGINE_AVAILABLE:
        return ""
    try:
        pil_img = image_obj if isinstance(image_obj, Image.Image) else Image.open(image_obj)
        pil_img.load()
    except Exception as e:
        print(f"Image load error: {e}")
        return ""

    return _best_ocr_text(pil_img)


def ocr_pdf_via_render(pdf_path: str) -> str:
    """
    Renders each page of a PDF to an image and OCRs it. Used for scanned PDFs
    that have no extractable text layer. PyMuPDF (fitz) is used because it
    bundles its own renderer and needs no external poppler.
    """
    try:
        import fitz  # PyMuPDF
    except ImportError:
        print("PyMuPDF (fitz) not installed; cannot render PDF pages for OCR.")
        return ""

    try:
        doc = fitz.open(pdf_path)
        page_texts = []
        for page in doc:
            # 2x zoom gives a crisp image for OCR
            mat = fitz.Matrix(2.0, 2.0)
            pix = page.get_pixmap(matrix=mat, alpha=False)
            img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
            page_texts.append(ocr_image_with_tesseract(img))
        doc.close()
        return "\n".join(page_texts).strip()
    except Exception as e:
        print(f"PDF render/OCR error: {e}")
        return ""


def _demo_text_for_basename(image_path: str) -> str:
    """
    Last-resort sample text used only when no OCR engine is available, so the
    demo workflow stays explorable offline. The caller flags this with
    ocr_source='demo_sample' so the UI can warn it is not real extraction.
    """
    base_name = os.path.basename(image_path).lower()
    if "aadhaar" in base_name or "aadhar" in base_name or "uid" in base_name:
        return (
            "GOVERNMENT OF INDIA / भारत सरकार\n"
            "UNIQUE IDENTIFICATION AUTHORITY OF INDIA\n"
            "Name: Ramesh Kumar Sharma\n"
            "DOB: 15/08/1982\n"
            "Gender / लिंग: Male / पुरुष\n"
            "5432 9876 1234\n"
            "मेरा आधार, मेरी पहचान"
        )
    elif "income" in base_name or "aay" in base_name:
        return (
            "OFFICE OF THE TEHSILDAR / कार्यालय तहसीलदार\n"
            "INCOME CERTIFICATE / आय प्रमाण पत्र\n"
            "Certificate No: INC/2026/89412\n"
            "Applicant: Ramesh Kumar Sharma\n"
            "Father's Name: Hari Prasad Sharma\n"
            "Annual Household Income: Rs. 95,000/- (Ninety Five Thousand Only)\n"
            "Date of Issue: 12/01/2026\n"
            "Valid for: 3 Years"
        )
    elif "caste" in base_name or "jati" in base_name:
        return (
            "GOVERNMENT OF UTTAR PRADESH\n"
            "CASTE CERTIFICATE / जाति प्रमाण पत्र\n"
            "Applicant: Ramesh Sharma\n"
            "Category: Other Backward Class (OBC)\n"
            "Sub-caste: Maurya\n"
            "Certificate ID: CST/UP/2025/3910"
        )
    elif "land" in base_name or "khasra" in base_name or "ror" in base_name:
        return (
            "REVENUE DEPARTMENT / राजस्व परिषद\n"
            "RECORD OF RIGHTS (ROR) / खतौनी नकल\n"
            "Khasra No: 142/3, Khata No: 88\n"
            "Landholder: Ramesh Kumar\n"
            "Area: 1.85 Acres / 0.75 Hectare\n"
            "Village: Rampur, Tehsil: Sadar"
        )
    elif "passbook" in base_name or "bank" in base_name:
        return (
            "STATE BANK OF INDIA / भारतीय स्टेट बैंक\n"
            "SAVINGS BANK PASSBOOK\n"
            "Account Holder: Ramesh Kumar Sharma\n"
            "A/C No: 319800010001234\n"
            "IFSC: SBIN0001234\n"
            "Aadhaar Seeding Status: Linked / DBT Active"
        )
    elif "marksheet" in base_name or "education" in base_name:
        return (
            "BOARD OF SECONDARY EDUCATION\n"
            "SENIOR SECONDARY EXAMINATION MARKSHEET\n"
            "Candidate Name: Ramesh Kumar Sharma\n"
            "Roll No: 2618903\n"
            "Marks Obtained: 395/500\n"
            "Percentage: 79.0%\n"
            "Result: PASS WITH DISTINCTION"
        )
    return (
        "VERIFIED DOCUMENT\n"
        "GOVERNMENT SERVICE APPLICANT RECORD\n"
        "Name: Ramesh Kumar Sharma\n"
        "ID: 9843-2190-4412\n"
        "Income: Rs. 1,00,000\n"
        "Date: 01/01/2026"
    )


def run_ocr_on_image(image_path: str) -> Tuple[str, str]:
    """
    Returns (extracted_text, source) where source is one of:
      - 'pdf_text'    : text read directly from a PDF's embedded text layer
      - 'ocr'         : text recognised from an image (or rendered PDF page) by Tesseract
      - 'demo_sample' : no readable text/engine available; sample text returned
    """
    ext = os.path.splitext(image_path)[1].lower()

    # 1) PDFs: read the embedded text layer first — needs no OCR engine.
    if ext == ".pdf":
        pdf_text = extract_pdf_text(image_path)
        if len(pdf_text.strip()) >= 10:
            return pdf_text, "pdf_text"
        # No text layer (scanned PDF) — render pages to images and OCR.
        rendered = ocr_pdf_via_render(image_path)
        if len(rendered.strip()) >= 10:
            return rendered, "ocr"

    # 2) Images (and PDFs without a text layer handled above if fitz present):
    #    run Tesseract OCR directly.
    if ext != ".pdf":
        try:
            pil_img = Image.open(image_path)
            text = ocr_image_with_tesseract(pil_img)
            if len(text.strip()) >= 10:
                return text, "ocr"
        except Exception as e:
            print(f"Image OCR error: {e}")

    # 3) Nothing readable available — fall back to clearly-labelled demo text.
    return _demo_text_for_basename(image_path), "demo_sample"


def ocr_devanagari_text(image_path: str) -> str:
    """
    Runs a Devanagari-only OCR pass and returns the text, or '' when Hindi
    traineddata is not installed or nothing readable is found.

    The combined 'eng+hin' model sometimes reads a Devanagari word as Latin
    gibberish (e.g. a Hindi name becoming 'area'), because the Latin model claims
    the glyphs. A Hindi-only reading keeps Devanagari as Devanagari, so it is
    used as a second source when extracting Hindi names.
    """
    if not (HINDI_OCR_AVAILABLE and OCR_ENGINE_AVAILABLE):
        return ""

    ext = os.path.splitext(image_path)[1].lower()
    try:
        if ext == ".pdf":
            try:
                import fitz  # PyMuPDF
            except ImportError:
                return ""
            doc = fitz.open(image_path)
            parts = []
            for page in doc:
                mat = fitz.Matrix(2.0, 2.0)
                pix = page.get_pixmap(matrix=mat, alpha=False)
                img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
                parts.append(_best_ocr_text(img, "hin"))
            doc.close()
            return "\n".join(parts).strip()

        pil_img = Image.open(image_path)
        pil_img.load()
        return _best_ocr_text(pil_img, "hin")
    except Exception as e:
        print(f"Devanagari OCR error: {e}")
        return ""


# ---------------------------------------------------------------------------
# Name extraction
# ---------------------------------------------------------------------------

# Labels that introduce the applicant's own name on a document.
# The Devanagari word boundary keeps 'नाम' from matching inside a longer word
# such as 'नामांकन' (enrollment); the \b guards stop 'name' matching 'surname'.
_DEVA = r'\u0900-\u097F'
_NAME_LABEL_PATTERN = (
    r'(?:\bapplicant(?:\s+name)?\b|\bcandidate(?:\s+name)?\b|\bcustomer\s+name\b|'
    r'\baccount\s+holder\b|\bcard\s+holder\b|\bland\s*holder\b|\bholder\b|\bname\b|'
    r'(?<![' + _DEVA + r'])नाम(?![' + _DEVA + r']))'
)
_NAME_LABEL_SEP_RE = re.compile(_NAME_LABEL_PATTERN + r'\s*[:\-–.]\s*(.+)$', re.IGNORECASE)
_NAME_LABEL_START_RE = re.compile(r'^\s*' + _NAME_LABEL_PATTERN + r'\s*[:\-–.]?\s*(.+)$', re.IGNORECASE)
_BARE_LABEL_RE = re.compile(r'^\s*' + _NAME_LABEL_PATTERN + r'\s*$', re.IGNORECASE)

# Relationship fields describe a relative, never the applicant — always skip them.
_RELATION_WORDS = [
    "father", "mother", "husband", "spouse", "wife", "guardian",
    "s/o", "d/o", "w/o", "c/o", "s/d/w/h", "पिता", "माता", "पति", "अभिभावक",
]


def _clean_name(value: str) -> str:
    """Trims trailing labels (DOB, Address, …) and non-name characters."""
    value = re.split(
        r'\s{2,}|\b(?:DOB|Date of Birth|Address|Gender|लिंग|पता)\b',
        value,
        flags=re.IGNORECASE,
    )[0]
    value = re.sub(r'[^A-Za-z\u0900-\u097F\s.\'-]', ' ', value)
    # Drop stray periods that follow a lowercase letter (OCR noise on watermarked
    # text) while keeping genuine initials such as "K." that follow an uppercase.
    value = re.sub(r'(?<=[a-z])\.', '', value)
    return re.sub(r'\s+', ' ', value).strip(" .:'-")


def _is_plausible_name(value: str) -> bool:
    if not value:
        return False
    words = value.split()
    if not (1 <= len(words) <= 6) or not (2 <= len(value) <= 60):
        return False
    return sum(c.isalpha() for c in value) >= 2


def _has_devanagari(text: str) -> bool:
    return any('\u0900' <= ch <= '\u097F' for ch in text)


def _has_latin(text: str) -> bool:
    return any('a' <= ch.lower() <= 'z' for ch in text)


def _prefer_devanagari_name(primary: str, devanagari: str) -> str:
    """
    Chooses between the combined-model name and the Devanagari-only name.

    When the combined eng+hin reading mixes scripts — the classic sign that a
    Devanagari word was misread as Latin gibberish — and the Devanagari pass
    produced a clean Devanagari name, the latter is used.
    """
    if devanagari and _is_plausible_name(devanagari) and _has_devanagari(devanagari):
        if not primary or (_has_devanagari(primary) and _has_latin(primary)):
            return devanagari
    return primary or devanagari


# Certificates (income, caste, domicile, …) state the name inside a standard
# sentence: "यह प्रमाणित किया जाता है कि <NAME> पुत्र ..." / "This is to certify
# that <NAME> ...". That sentence is a stronger signal than the generic labels,
# so it is matched first, before line-by-line label scanning.
_CERTIFY_PHRASE_RE = re.compile(
    # Anchors on the stable '… जाता है' wording that introduces the name. The word
    # before it ('प्रमाणित') is frequently misread by OCR (e.g. 'ब्रमाणित',
    # 'प्रमाणति'), so only 'माणित' is required with anything allowed before it, and the
    # 'किया' word is matched loosely (क + anything).
    r'(?:\S*माणि?त[िी]?\s*क\S*?\s*जाता\s*ह[ैे]|'
    r'This\s+is\s+to\s+certify\s+that|Certified\s+that|Certify\s+that)',
    re.IGNORECASE,
)
# A connector ("कि" / "का" / "that") and optional separator right after the phrase.
_CERTIFY_LEAD_RE = re.compile(r'^\s*(?:कि|का|की|क|that)?\s*[:\-–]?\s*', re.IGNORECASE)
# An honorific that sits between the phrase and the actual name.
_CERTIFY_HONORIFIC_RE = re.compile(
    r'^\s*(?:श्री|श्रीमती|सुश्री|कुमारी|Mr\.?|Mrs\.?|Ms\.?|Smt\.?|Shri|Sri)\s+',
    re.IGNORECASE,
)
# Anything from the first of these markers on is not part of the name.
_CERTIFY_STOP_RE = re.compile(
    r'(?:पुत्री|पुत्र|पिता|माता|पत्नी|पति|अभिभावक|निवासी|निवास|ग्राम|गाँव|गांव|'
    r'जाति|वार्षिक|आय|जन्मतिथि|जन्म|आधार|पता|तहसील|जिला|प्रदेश|रिपोर्ट|'
    r'\bS/?O\b|\bD/?O\b|\bW/?O\b|\bC/?O\b|Father|Mother|Wife|Husband|Son|Daughter|'
    r'Resident|Village|District|Address)',
    re.IGNORECASE,
)


def _scan_first_name_run(text: str) -> str:
    """Scans text for the first run of alphabetic name tokens, skipping leading
    noise (single characters, digits). Returns the run or '' if none found."""
    cleaned = _clean_name(text)
    tokens = cleaned.split()
    name_tokens: List[str] = []
    started = False
    for tok in tokens:
        if re.search(r'\d', tok):
            if started:
                break
            continue
        if not started and len(tok) <= 1:
            continue
        name_tokens.append(tok)
        started = True
        if len(name_tokens) >= 6:
            break
    return " ".join(name_tokens)


def _extract_certified_name(text: str) -> str:
    """Returns the name that follows a wording like 'प्रमाणित किया जाता है कि'
    (or 'This is to certify that'), or '' when that wording is absent.

    The whole text is searched (not per-line) so the sentence still works when
    OCR wraps the name onto the following line. On two-column certificates the
    certifying sentence sits in the left column and the name in the right
    column, so they may be far apart in the OCR text. The function first tries
    the normal stop-marker split (which works for single-column text); if that
    yields only noise, it scans forward from the phrase for the first run of
    name tokens.
    """
    match = _CERTIFY_PHRASE_RE.search(text)
    if not match:
        return ""
    tail = text[match.end():]
    tail = _CERTIFY_LEAD_RE.sub("", tail, count=1)
    tail = _CERTIFY_HONORIFIC_RE.sub("", tail, count=1)

    # 1) Single-column path: split at relationship/field markers.
    stopped = _CERTIFY_STOP_RE.split(tail, maxsplit=1)[0]
    name = _scan_first_name_run(stopped)
    if name and _is_plausible_name(name):
        return name

    # 2) Two-column path: the name may sit after left-column labels, so ignore
    #    the stop markers and scan the whole tail for the first name run.
    name = _scan_first_name_run(tail)
    return name


# UP-style certificates print the applicant name as a Devanagari name followed
# by its Latin transliteration, e.g. "कल्प नाथ / Kalp Nath Awasthi". OCR often
# mangles the surrounding labels past recognition, but this pair survives, so
# it is used as a fallback when the certifying sentence cannot be matched.
# The Latin side is preferred because citizen profiles store names in Latin.
_CERT_NAME_PAIR_RE = re.compile(
    r'([' + _DEVA + r'][\s' + _DEVA + r']{0,40}?)'
    r'[^\n/]{0,20}?/\s*'
    r'([A-Za-z][A-Za-z.\'-]*(?:[ \t]*\n?[ \t]*[A-Za-z][A-Za-z.\'-]*){0,5})'
)
# Aadhaar prints the name as a Devanagari line followed by its Latin
# transliteration on the next line, with no slash: 'गीतांजली अवस्थी' then
# 'Geetanjali Awasthi'. The junk class skips bullets/labels like 'नव' or '•'.
_CERT_NAME_NL_PAIR_RE = re.compile(
    r'([' + _DEVA + r'][\s' + _DEVA + r']{0,30}?)'
    r'\s*\n\s*[^\nA-Za-z]{0,15}?'
    r'([A-Za-z][A-Za-z.\'-]*(?:[ \t]*\n?[ \t]*[A-Za-z][A-Za-z.\'-]*){0,4})'
)
# A slash-pair inside a relative's row ("माता का नाम: X / Y") is never the
# applicant, so matches preceded by a relationship label are skipped.
_CERT_PAIR_REL_CONTEXT_RE = re.compile(
    r'माता|मात्ता|माँ|माताजी|पिता|पति|पत्नी|अभिभावक|'
    r'\b(?:mother|father|husband|wife|spouse|guardian)\b',
    re.IGNORECASE,
)
# Document words that may precede a slash but are never a personal name.
# Includes field labels (नामांकन = enrollment no., जन्म तिथि = DOB, …) so OCR'd
# labels like 'नामांकन क्रम / Enrollmer' can never be read as a name pair.
_CERT_PAIR_STOP_DEVA_RE = re.compile(
    r'प्रमाण|पत्र|आय|जाति|निवास|निवासी|भारत|सरकार|कार्यालय|जिला|तहसील|ग्राम|नगर|'
    r'नामांकन|नामांकित|क्रमांक|संख्या|तिथि|जन्मतिथि|जन्म|लिंग|महिला|पुरुष|'
    r'पता|आधार|प्राधिकरण|जनपद|मोहल्ला|पोस्ट|थाना|मंत्रालय|विभाग|हस्ताक्षर|अधिकारी'
)
_CERT_PAIR_STOP_LATIN = {
    "income", "certificate", "certified", "caste", "domicile", "resident",
    "government", "india", "department", "office", "forms", "form",
    "application", "record", "details", "address", "district", "tehsil",
    "village", "municipal", "corporation", "authority", "board",
    # Label words that OCR can glue onto the transliterated name.
    "name", "applicant", "candidate", "dob", "age", "date", "issued",
    "valid", "signature", "holder", "father", "mother", "husband", "wife",
    "enrollment", "enrolment", "female", "male", "gender", "witness",
    # Currency amounts written in words, e.g. 'Eight Thousand'.
    "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
    "ten", "eleven", "twelve", "twenty", "thirty", "forty", "fifty", "sixty",
    "seventy", "eighty", "ninety", "hundred", "thousand", "lakh", "crore",
    "only", "rupees", "rs", "inr", "amount", "total",
    # Field labels from land/revenue records and other certificates.
    "no", "number", "khata", "khasra", "ror", "record", "rights", "land",
    "area", "acre", "acres", "hectare", "holding", "survey", "patta",
    "mutation", "village", "tehsil", "sadar", "district", "state",
}


def _extract_transliterated_name(text: str) -> str:
    """Finds '<Devanagari name> / <Latin name>' and '<Devanagari name>\n<Latin
    name>' pairs (UP certificates and Aadhaar respectively) and returns the
    Latin transliteration, or '' when none is usable."""
    candidates = []
    for match in _CERT_NAME_PAIR_RE.finditer(text):
        candidates.append((match.start(), match))
    for match in _CERT_NAME_NL_PAIR_RE.finditer(text):
        candidates.append((match.start(), match))

    for _, match in sorted(candidates, key=lambda c: c[0]):
        is_nl = match.re is _CERT_NAME_NL_PAIR_RE
        # Everything from the Devanagari side up to the Latin name is checked
        # for relation/doc words — the name group itself may start mid-label.
        head = text[match.start():match.start(2)]
        context = text[max(0, match.start() - 80):match.start()]
        if _CERT_PAIR_REL_CONTEXT_RE.search(context) or _CERT_PAIR_REL_CONTEXT_RE.search(head):
            continue
        if _CERT_PAIR_STOP_DEVA_RE.search(head):
            continue
        name = _clean_name(match.group(2))
        if not name or not _is_plausible_name(name):
            continue
        words = [w.lower().strip(".") for w in name.split()]
        if any(w in _CERT_PAIR_STOP_LATIN for w in words):
            continue
        if is_nl:
            # The newline pattern is looser, so demand a real multi-word name
            # in title case on both sides — this rejects OCR fragments and
            # header/amount noise such as 'am', 'DOE', 'To', 'EE united Page'
            # or 'Eight Thousand' that random adjacency produces.
            name_words = name.split()
            deva_words = [w for w in match.group(1).split() if w.strip("।.,:;!?")]
            if (
                len(name_words) < 2
                or len(deva_words) < 2
                or not all(w[:1].isupper() and len(w) >= 3 for w in name_words)
            ):
                continue
        return name
    return ""


def extract_applicant_name(text: str) -> str:
    """
    Extracts the primary applicant's name from OCR/document text.

    Handles the layouts that actually appear on Aadhaar cards and certificates:
      - 'Name: Ramesh Kumar Sharma'
      - 'Applicant Name - Ramesh Kumar Sharma'
      - a certificate sentence: 'प्रमाणित किया जाता है कि Ramesh Kumar Sharma पुत्र …'
      - a bare label line ('Name') with the value on the following line
    and skips relationship/relative fields (Father's / Mother's Name, S/O, …),
    which are the most common cause of a wrong name being reported.
    """
    if not text:
        return ""

    # Strongest signal first: the "certified that <NAME>" sentence on certificates.
    certified = _extract_certified_name(text)
    if certified and _is_plausible_name(certified):
        return certified

    # Next: the "<Hindi name> / <Latin name>" pair printed on UP certificates.
    # Heavy OCR noise can garble the certifying sentence past recognition while
    # leaving this pair intact.
    pair_name = _extract_transliterated_name(text)
    if pair_name:
        return pair_name

    lines = [ln.strip() for ln in text.split("\n")]

    for idx, line in enumerate(lines):
        if not line:
            continue
        if any(rel in line.lower() for rel in _RELATION_WORDS):
            continue

        candidate = ""
        sep_match = _NAME_LABEL_SEP_RE.search(line)
        start_match = _NAME_LABEL_START_RE.match(line)
        if sep_match:
            candidate = _clean_name(sep_match.group(1))
        elif start_match:
            candidate = _clean_name(start_match.group(1))

        # Bare label line: the value is on the next non-empty line.
        if not candidate and _BARE_LABEL_RE.match(line):
            for nxt in lines[idx + 1:]:
                nxt = nxt.strip()
                if not nxt:
                    continue
                if any(rel in nxt.lower() for rel in _RELATION_WORDS):
                    break
                candidate = _clean_name(nxt)
                break

        if candidate and _is_plausible_name(candidate) and not any(
            rel in candidate.lower() for rel in _RELATION_WORDS
        ):
            return candidate

    # --- No explicit name label (e.g. Aadhaar prints the name without a label) ---
    # Find a plausible name line: title/mixed-case, 2-4 alphabetic words, no digits,
    # not an address, not a relation, appearing before DOB/Father markers if possible.
    address_kw = {
        "nagar", "colony", "road", "street", "marg", "chowk", "vihar", "puram",
        "basti", "bazaar", "bazar", "estate", "phase", "sector", "block", "lane",
        "avenue", "park", "society", "apartment", "village", "tehsil", "district",
        # English document/meta words that are never the applicant name.
        "certificate", "government", "office", "department", "issued", "issue",
        "date", "application", "no", "sl", "page", "copy", "verified", "record",
        # Hindi equivalents and common non-name document words (Devanagari).
        "नगर", "मार्ग", "गली", "गाँव", "गांव", "ग्राम", "जिला", "तहसील",
        "मोहल्ला", "पोस्ट", "थाना", "भारत", "सरकार", "भारतीय", "प्रमाण",
        "प्रमाणपत्र", "जन्म", "जन्मतिथि", "लिंग", "पुरुष", "महिला", "पता",
        "आय", "जाति", "श्रेणी", "वर्ष", "दिनांक", "हस्ताक्षर", "अधिकारी",
        "विभाग", "मंत्रालय", "कार्यालय", "पंजीकरण", "पहचान", "प्रदेश",
        "उत्तर", "योजना", "नामांकन", "नामांकित", "निवासी", "आधार",
        "अनुप्रयोग", "रसीद", "अद्यतन", "संपर्क", "मोबाइल", "पिता", "माता",
        "पति", "अभिभावक", "श्री", "श्रीमती", "कुमारी",
        # Issue-date / application-header lines (incl. common OCR misreads such
        # as 'दनिंक' for 'दिनांक'), which are never the applicant's name.
        "जारी", "दनिंक", "दनिंक:", "आवेदन", "आवेदनक", "क्र", "क्र०", "क्रमांक",
        "यथा", "विभागीय", "निरीक्षक", "लेखपाल", "जांच", "जाच", "रिपोर्ट",
        "रिपौर्ट", "आधोर", "प्रमाणित", "किया", "जाता", "प्रदत्त", "शासन",
        "अन्तर्गत", "अंतर्गत", "पृष्ठ", "नकल", "प्रति",
    }
    dob_idx = next(
        (i for i, l in enumerate(lines) if re.search(r'\bDOB\b|Date of Birth|जन्म', l, re.IGNORECASE)),
        len(lines),
    )

    candidates = []
    for idx, line in enumerate(lines):
        if not line or any(rel in line.lower() for rel in _RELATION_WORDS):
            continue
        # A line containing a name-label word is a label line, never the bare
        # name (e.g. 'नामांकन', 'नाम', 'Applicant Name'); those are handled by
        # the labelled pass above, so ignore them here.
        if 'नाम' in line or re.search(r'\bname\b', line, re.IGNORECASE):
            continue
        cleaned = _clean_name(line)
        if not _is_plausible_name(cleaned):
            continue
        # Exclude lines that are entirely uppercase (headings/address) or
        # contain address keywords or digits.
        if cleaned.isupper() or re.search(r'\d', cleaned):
            continue
        words = cleaned.lower().split()
        if any(w in address_kw for w in words):
            continue
        # Require a proper-name signal: a capitalised Latin word, or a
        # Devanagari (Hindi) word — Devanagari has no letter case.
        has_capital = any(w[:1].isupper() for w in cleaned.split())
        has_devanagari = any('\u0900' <= ch <= '\u097F' for ch in cleaned)
        if not (has_capital or has_devanagari):
            continue
        candidates.append((idx, cleaned))

    if candidates:
        # Prefer a name that appears more than once (Aadhaar prints it twice).
        from collections import Counter
        counts = Counter(c for _, c in candidates)
        repeated = [(i, c) for i, c in candidates if counts[c] > 1]
        pool = repeated if repeated else candidates
        # Among candidates, prefer one that precedes the DOB line.
        before_dob = [(i, c) for i, c in pool if i < dob_idx]
        chosen = (before_dob or pool)[0][1]
        if chosen and not any(rel in chosen.lower() for rel in _RELATION_WORDS):
            return chosen

    return ""


# ---------------------------------------------------------------------------
# Main analysis
# ---------------------------------------------------------------------------

def analyze_uploaded_document(
    file_path: str,
    doc_type: str,
    citizen_name: str = "",
    declared_income: float = 0.0,
    original_name: str = ""
) -> Dict[str, Any]:
    """
    Comprehensive document analysis:
    - Blur score via OpenCV
    - OCR extraction
    - Field extraction (ID, income, DOB, name)
    - Identity masking
    - Name mismatch check
    - Rejection risks detection
    """
    blur_score = calculate_blur_score(file_path)
    ocr_text, ocr_source = run_ocr_on_image(file_path)

    # Blur threshold check
    is_blurry = blur_score < 75.0
    readability_status = "Readable" if not is_blurry else "Needs Review (Blurry)"

    # Extract fields
    raw_aadhaar, masked_aadhaar = mask_aadhaar_number(ocr_text)
    extracted_income = extract_income_amount(ocr_text)
    extracted_date = extract_dob_or_date(ocr_text)
    extracted_dob = extract_dob(ocr_text)
    extracted_gender = extract_gender(ocr_text)

    # Extract the primary applicant name (skips Father's/Mother's Name, S/O, etc.)
    # Do NOT fall back to citizen_name here — that would hide real mismatches.
    extracted_name = extract_applicant_name(ocr_text)
    # Bank-specific identifiers found on passbooks / account letters. The full
    # account number is kept for form autofill; only the masked form is shown.
    account_number_digits = extract_account_number(ocr_text)
    extracted_account_number = _mask_digits(account_number_digits) if account_number_digits else ""
    extracted_cif_number = extract_cif_number(ocr_text)
    extracted_ifsc = extract_ifsc(ocr_text)
    extracted_bank_name = extract_bank_name(ocr_text)
    extracted_ration_card_no = extract_ration_card_number(ocr_text)
    extracted_income_cert_no = extract_income_cert_number(ocr_text)
    # The combined eng+hin pass can mangle a Hindi name into Latin gibberish
    # (e.g. 'कल्प' -> 'area'). A Devanagari-only reading is used as a second
    # source so Hindi names survive — but only when it can actually change the
    # outcome: _prefer_devanagari_name overrides the primary name solely when
    # it is empty or mixes Devanagari and Latin. A clean single-script name is
    # always kept, so the extra OCR pass is skipped for those documents.
    if (
        HINDI_OCR_AVAILABLE
        and ocr_source == "ocr"
        and (not extracted_name or (_has_devanagari(extracted_name) and _has_latin(extracted_name)))
    ):
        devanagari_name = extract_applicant_name(ocr_devanagari_text(file_path))
        extracted_name = _prefer_devanagari_name(extracted_name, devanagari_name)

    # Check name similarity
    name_similarity = 1.0
    name_mismatch_warning = None
    if citizen_name and extracted_name:
        name_similarity = calculate_name_similarity(citizen_name, extracted_name)
        if name_similarity < 0.7:
            name_mismatch_warning = (
                f"Name mismatch detected: Profile has '{citizen_name}' while document shows '{extracted_name}' (Match: {int(name_similarity * 100)}%)."
            )
    elif citizen_name and not extracted_name:
        # OCR ran but could not extract any name from the document
        name_similarity = 0.0
        name_mismatch_warning = (
            f"Could not extract applicant name from document. "
            f"Profile name is '{citizen_name}'. Please verify the document belongs to the applicant."
        )

    # Detected rejection risks
    issues = []

    if is_blurry:
        issues.append({
            "code": "BLURRY_DOCUMENT",
            "severity": "HIGH",
            "title_en": "Document Image is Blurry",
            "title_hi": "दस्तावेज़ की छवि धुंधली है",
            "description_en": f"Image sharpness score ({blur_score}) is below readable threshold (75). Government portals reject unreadable scans.",
            "description_hi": f"दस्तावेज़ की स्पष्टता ({blur_score}) मानक (75) से कम है। धुंधले दस्तावेज़ विभाग द्वारा निरस्त कर दिए जाते हैं।",
            "suggestion_en": "Re-upload a flat, well-lit, steady photograph or clear PDF scan.",
            "suggestion_hi": "कृपया दस्तावेज़ को समतल सतह पर रखकर अच्छी रोशनी में पुनः फ़ोटो लें।"
        })

    if name_mismatch_warning:
        issues.append({
            "code": "NAME_MISMATCH",
            "severity": "HIGH" if name_similarity < 0.5 else "MEDIUM",
            "title_en": "Name Discrepancy",
            "title_hi": "नाम में अंतर मिला",
            "description_en": name_mismatch_warning,
            "description_hi": f"प्रोफ़ाइल में '{citizen_name}' है जबकि दस्तावेज़ में '{extracted_name}' है।",
            "suggestion_en": "Ensure the document belongs to the applicant, or update profile spelling to match official records.",
            "suggestion_hi": "सुनिश्चित करें कि दस्तावेज़ आवेदक का ही है, अथवा प्रोफ़ाइल नाम को दस्तावेज़ अनुसार ठीक करें।"
        })

    if doc_type == "income_cert" and extracted_income and declared_income > 0:
        if abs(extracted_income - declared_income) > 25000:
            issues.append({
                "code": "INCOME_MISMATCH",
                "severity": "MEDIUM",
                "title_en": "Declared vs Documented Income Mismatch",
                "title_hi": "घोषित आय और दस्तावेज़ आय में अंतर",
                "description_en": f"Profile declares ₹{int(declared_income):,} but certificate indicates ₹{int(extracted_income):,}.",
                "description_hi": f"प्रोफ़ाइल में आय ₹{int(declared_income):,} है जबकि प्रमाणपत्र में ₹{int(extracted_income):,} दर्ज है।",
                "suggestion_en": "Align the application field with the exact amount certified in the official income certificate.",
                "suggestion_hi": "आवेदन में वही आय भरें जो आधिकारिक आय प्रमाणपत्र में दर्ज है।"
            })

    # Status classification
    has_high_issue = any(i["severity"] == "HIGH" for i in issues)
    status_label = "Needs Review" if has_high_issue else ("Minor Review" if issues else "Verified & Ready")

    return {
        "doc_type": doc_type,
        "blur_score": blur_score,
        "readability_status": readability_status,
        "status_label": status_label,
        "ocr_source": ocr_source,
        "ocr_engine_available": OCR_ENGINE_AVAILABLE,
        "ocr_extracted_text": ocr_text,
        "extracted_fields": {
            "masked_id": masked_aadhaar or "Not Detected",
            "extracted_name": extracted_name if extracted_name else "Not Detected in Document",
            "extracted_income": extracted_income,
            "extracted_date": extracted_date or "Not Detected",
            "extracted_dob": extracted_dob or "Not Detected",
            "extracted_gender": extracted_gender or "Not Detected",
            "extracted_account_number": extracted_account_number or "Not Detected",
            "extracted_cif_number": extracted_cif_number or "Not Detected",
            "extracted_ifsc": extracted_ifsc or "Not Detected",
            "extracted_bank_name": extracted_bank_name or "Not Detected",
            "extracted_ration_card_no": extracted_ration_card_no or "Not Detected",
            "extracted_income_cert_no": extracted_income_cert_no or "Not Detected",
            # Full digits, used only to pre-fill the DBT bank fields on the
            # application form — never rendered in the review panel.
            "account_number_full": account_number_digits or "",
            "name_similarity_pct": int(name_similarity * 100)
        },
        "issues": issues,
        "authenticity_disclaimer_en": "OCR and image analysis is an assistive pre-submission check and does not confer legal authenticity.",
        "authenticity_disclaimer_hi": "ओसीआर और छवि विश्लेषण केवल आवेदन पूर्व सहायता हेतु है, यह दस्तावेज़ की वैधानिक प्रामाणिकता का दावा नहीं करता।"
    }
