import React, { useState, useEffect, useRef } from "react";
import { useLanguage } from "../context/LanguageContext";
import { rankSchemesForProfile } from "../eligibilityEngine";
import { INITIAL_SCHEMES } from "../schemesData";
import {
  isNo,
  isYes,
  mentionsFarmer,
  parseSpokenAmount,
  matchState,
  wantsSchemes,
} from "../voiceParsing";
import {
  Mic, MicOff, Volume2, VolumeX, X, Send,
  Bot, User, RefreshCw, AlertCircle, CheckCircle2,
  ChevronLeft, ChevronRight, Play, Square, ArrowRight
} from "lucide-react";

const getGreeting = (lang) =>
  lang === "hi"
    ? "नमस्ते! मैं आपका योजनामित्रा आवाज सहायक हूँ। मैं आपको सरकारी योजनाओं की खोज और आवेदन में सहायता करूँगा। आपकी वार्षिक पारिवारिक आय कितनी है?"
    : "Hello! I am your YojnaMitraa Voice Assistant. I will help you discover welfare schemes. What is your total annual family income?";

const getSpeechErrorMessage = (errorCode, lang) => {
  if (errorCode === "not-allowed" || errorCode === "service-not-allowed") {
    return lang === "hi"
      ? "माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया ब्राउज़र में माइक की अनुमति दें या नीचे टाइप करें।"
      : "Microphone permission denied. Please allow mic access in your browser or type below.";
  }
  if (errorCode === "audio-capture") {
    return lang === "hi"
      ? "कोई माइक्रोफ़ोन नहीं मिला। कृपया माइक जांचें या नीचे टाइप करें।"
      : "No microphone detected. Please check your mic or type below.";
  }
  if (errorCode === "no-speech") {
    return lang === "hi"
      ? "कोई आवाज़ सुनाई नहीं दी। कृपया फिर से बोलें या नीचे टाइप करें।"
      : "No speech detected. Please speak again or type below.";
  }
  if (errorCode === "network") {
    return lang === "hi"
      ? "आवाज़ पहचान के लिए इंटरनेट कनेक्शन आवश्यक है। आप नीचे टाइप भी कर सकते हैं।"
      : "Speech recognition requires an internet connection. You can also type below.";
  }
  if (errorCode === "not-supported") {
    return lang === "hi"
      ? "आपका ब्राउज़र वॉइस इनपुट सपोर्ट नहीं करता। कृपया Chrome या Edge का उपयोग करें।"
      : "Speech recognition is not supported in this browser. Please use Chrome or Edge.";
  }
  return lang === "hi"
    ? "आवाज़ पहचान में समस्या आई। कृपया पुनः प्रयास करें या नीचे टाइप करें।"
    : "Voice recognition encountered an issue. Please try again or type below.";
};

export default function HindiVoiceAssistant({
  isOpen,
  onClose,
  citizenProfile,
  schemes = [],
  onUpdateProfile,
  onFindSchemes,
  onSelectScheme
}) {
  const {
    lang,
    speak,
    stopSpeaking,
    isSpeaking,
    startListening,
    stopListening,
    isListening,
    narrationIndex,
    isNarratingRef,
    startSchemeNarration,
    stopSchemeNarration,
  } = useLanguage();

  const [workingProfile, setWorkingProfile] = useState(citizenProfile || {});
  const [dialogueHistory, setDialogueHistory] = useState(() => [
    { sender: "assistant", text: getGreeting(lang) }
  ]);
  const [inputMessage, setInputMessage] = useState("");
  const [currentQuestionStep, setCurrentQuestionStep] = useState(0);
  const [pendingConfirmation, setPendingConfirmation] = useState(null);
  const [voiceNotice, setVoiceNotice] = useState(null);

  // Eligible schemes shown on screen at the end & read one by one
  const [eligibleSchemes, setEligibleSchemes] = useState([]);
  const readingIndex = narrationIndex;

  const scrollRef = useRef(null);
  const schemeCardRefs = useRef([]);
  const latestTranscriptRef = useRef("");
  const processInputRef = useRef(null);
  const wasOpenRef = useRef(false);
  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;

  useEffect(() => {
    if (citizenProfile) {
      setWorkingProfile(citizenProfile);
    }
  }, [citizenProfile]);

  useEffect(() => {
    if (currentQuestionStep === 0 && !pendingConfirmation && dialogueHistory.length === 1) {
      setDialogueHistory([{ sender: "assistant", text: getGreeting(lang) }]);
    }
  }, [lang]);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      setVoiceNotice(null);
      if (currentQuestionStep === 0 && dialogueHistory.length === 1 && !isNarratingRef.current) {
        const greeting = getGreeting(lang);
        setDialogueHistory([{ sender: "assistant", text: greeting }]);
        speak(greeting);
      }
    } else if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
      stopListening();
      // Only stop speech on window close if we're NOT currently reading matched schemes
      if (!isNarratingRef.current) {
        stopSpeaking();
      }
    }
  }, [isOpen]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [dialogueHistory]);

  // Auto-scroll active eligible scheme card into view as assistant reads it
  useEffect(() => {
    if (readingIndex !== null && schemeCardRefs.current[readingIndex]) {
      schemeCardRefs.current[readingIndex].scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [readingIndex]);

  const stopReadingSequence = () => {
    stopSchemeNarration(false);
  };

  const startReadingEligibleSchemes = (list, introText = null, startIdx = 0) => {
    startSchemeNarration(list, introText, startIdx, () => {
      // If modal is still open when all schemes finish reading, switch gently to dashboard
      if (isOpenRef.current) {
        setTimeout(() => {
          if (isOpenRef.current && !isNarratingRef.current) {
            onClose();
          }
        }, 700);
      }
    });
  };

  const evaluateAndPresentEligibleSchemes = (profileToEval, savedStateLabel = null) => {
    const pool = schemes && schemes.length > 0 ? schemes : INITIAL_SCHEMES;
    const evaluated = rankSchemesForProfile(pool, profileToEval);
    // Strictly keep schemes where the candidate satisfies ALL criteria (100% / HIGH_MATCH with 0 failed rules)
    const matched = evaluated.filter(
      (s) =>
        s.match_percentage === 100 ||
        (s.status_code === "HIGH_MATCH" && (s.unsatisfied_criteria?.length || 0) === 0)
    );

    setEligibleSchemes(matched);
    setCurrentQuestionStep(3);

    if (matched.length === 0) {
      const noneMsg = lang === "hi"
        ? "आपकी वर्तमान जानकारी के अनुसार कोई 100% पात्र योजना नहीं मिली। आप प्रोफ़ाइल बदलकर पुनः खोज सकते हैं या डैशबोर्ड पर आंशिक योजनाएं देख सकते हैं।"
        : "No schemes matched 100% of eligibility criteria for your current profile. You can update your profile or view partial matches on the dashboard.";
      setDialogueHistory((prev) => [...prev, { sender: "assistant", text: noneMsg }]);
      speak(noneMsg);
      return;
    }

    const intro = savedStateLabel
      ? (lang === "hi"
        ? `धन्यवाद ${profileToEval.name || "नागरिक"} जी! राज्य '${savedStateLabel}' दर्ज कर लिया गया है। आप ${matched.length} सरकारी योजनाओं के लिए 100% पात्र हैं। मैं एक-एक करके सभी योजनाओं की जानकारी सुना रहा हूँ।`
        : `Thank you ${profileToEval.name || "Citizen"}! State '${savedStateLabel}' saved. You are fully eligible for ${matched.length} government schemes. Reading them one by one now.`)
      : (lang === "hi"
        ? `आपकी पात्रता के अनुसार ${matched.length} सरकारी योजनाएं मिली हैं। मैं इन्हें एक-एक करके सुना रहा हूँ।`
        : `Found ${matched.length} eligible schemes for you. Reading them one by one now.`);

    setDialogueHistory((prev) => [...prev, { sender: "assistant", text: intro }]);
    startReadingEligibleSchemes(matched, intro, 0);
  };

  const handleRestart = () => {
    stopReadingSequence();
    stopListening();
    stopSpeaking();
    setVoiceNotice(null);
    setPendingConfirmation(null);
    setEligibleSchemes([]);
    setCurrentQuestionStep(0);
    setInputMessage("");
    latestTranscriptRef.current = "";
    const greeting = getGreeting(lang);
    setDialogueHistory([{ sender: "assistant", text: greeting }]);
    speak(greeting);
  };

  const triggerNextQuestion = (step, prefixText = "", currentProf = workingProfile) => {
    let question = "";
    if (step === 1) {
      question = lang === "hi"
        ? "क्या आपके पास खेती योग्य जमीन है? क्या आप किसान हैं?"
        : "Do you own agricultural land? Are you a farmer?";
      const fullMsg = `${prefixText} ${question}`.trim();
      setDialogueHistory((prev) => [...prev, { sender: "assistant", text: fullMsg }]);
      speak(fullMsg);
    } else if (step === 2) {
      question = lang === "hi"
        ? "आप किस राज्य में रहते हैं? जैसे उत्तर प्रदेश, बिहार, मध्य प्रदेश?"
        : "Which state do you reside in?";
      const fullMsg = `${prefixText} ${question}`.trim();
      setDialogueHistory((prev) => [...prev, { sender: "assistant", text: fullMsg }]);
      speak(fullMsg);
    } else {
      onFindSchemes(currentProf);
      evaluateAndPresentEligibleSchemes(currentProf);
    }
  };

  const handleProcessInput = (userText) => {
    const trimmed = String(userText || "").trim();
    if (!trimmed) return;

    setVoiceNotice(null);
    setDialogueHistory((prev) => [...prev, { sender: "user", text: trimmed }]);
    setInputMessage("");
    latestTranscriptRef.current = "";

    const textLower = trimmed.toLowerCase();

    // Narration voice controls when eligible schemes are displayed / being read
    if (currentQuestionStep >= 3 && eligibleSchemes.length > 0) {
      const wantsStop =
        textLower.includes("रोको") || textLower.includes("रुको") ||
        textLower.includes("stop") || textLower.includes("pause") || textLower.includes("band");
      const wantsNext =
        textLower.includes("अगला") || textLower.includes("agla") || textLower.includes("next");
      const wantsPrev =
        textLower.includes("पिछला") || textLower.includes("pichhla") || textLower.includes("previous");
      const wantsRepeat =
        textLower.includes("दोहराओ") || textLower.includes("dobara") || textLower.includes("repeat");
      const wantsReplayAll =
        textLower.includes("फिर से") || textLower.includes("phir se") ||
        textLower.includes("read all") || textLower.includes("सभी सुनाओ") ||
        textLower.includes("मेरी योजना");

      if (wantsStop) {
        stopReadingSequence();
        const msg = lang === "hi" ? "योजना पढ़ना रोक दिया गया है।" : "Stopped reading schemes.";
        setDialogueHistory((prev) => [...prev, { sender: "assistant", text: msg }]);
        return;
      }
      if (wantsNext) {
        const nextIdx = readingIndex !== null ? readingIndex + 1 : 0;
        if (nextIdx < eligibleSchemes.length) {
          startReadingEligibleSchemes(eligibleSchemes, null, nextIdx);
        } else {
          stopReadingSequence();
          const msg = lang === "hi" ? "यह अंतिम पात्र योजना थी।" : "That was the last eligible scheme.";
          setDialogueHistory((prev) => [...prev, { sender: "assistant", text: msg }]);
          speak(msg);
        }
        return;
      }
      if (wantsPrev) {
        const prevIdx = readingIndex !== null ? Math.max(0, readingIndex - 1) : 0;
        startReadingEligibleSchemes(eligibleSchemes, null, prevIdx);
        return;
      }
      if (wantsRepeat) {
        const curIdx = readingIndex !== null ? readingIndex : 0;
        startReadingEligibleSchemes(eligibleSchemes, null, curIdx);
        return;
      }
      if (wantsReplayAll) {
        startReadingEligibleSchemes(eligibleSchemes, null, 0);
        return;
      }
    }

    // 1. Pending confirmation (Yes / No)
    if (pendingConfirmation) {
      if (isYes(trimmed)) {
        const updated = { ...workingProfile, [pendingConfirmation.field]: pendingConfirmation.value };
        if (pendingConfirmation.field === "is_farmer") {
          if (pendingConfirmation.value === false) {
            updated.land_holding_acres = 0;
            if (updated.occupation === "farmer") updated.occupation = "other";
          } else {
            updated.occupation = "farmer";
            if (!updated.land_holding_acres || updated.land_holding_acres <= 0) {
              updated.land_holding_acres = 1.8;
            }
          }
        }
        setWorkingProfile(updated);
        onUpdateProfile(updated);

        const displayVal =
          typeof pendingConfirmation.value === "boolean"
            ? pendingConfirmation.value
              ? (lang === "hi" ? "हाँ" : "Yes")
              : (lang === "hi" ? "नहीं" : "No")
            : pendingConfirmation.field === "annual_income"
              ? `₹${Number(pendingConfirmation.value).toLocaleString("en-IN")}`
              : pendingConfirmation.value;

        const reply = lang === "hi"
          ? `बहुत अच्छा! मैंने दर्ज कर लिया है: ${pendingConfirmation.label} = ${displayVal}।`
          : `Great! Confirmed: ${pendingConfirmation.label} = ${displayVal}.`;

        const nextStep = currentQuestionStep + 1;
        setCurrentQuestionStep(nextStep);
        setPendingConfirmation(null);
        triggerNextQuestion(nextStep, reply, updated);
      } else if (isNo(trimmed)) {
        const repeatPrompt =
          pendingConfirmation.field === "annual_income"
            ? (lang === "hi"
              ? "माफ़ कीजिए, कृपया सही वार्षिक आय पुनः बताएं (जैसे 95000 या एक लाख):"
              : "Understood, please tell me your annual income again (e.g. 95000 or One Lakh):")
            : (lang === "hi"
              ? "माफ़ कीजिए, कृपया सही जानकारी पुनः बताएं:"
              : "Understood, please tell me the correct information again:");
        setDialogueHistory((prev) => [...prev, { sender: "assistant", text: repeatPrompt }]);
        speak(repeatPrompt);
        setPendingConfirmation(null);
      } else if (pendingConfirmation.field === "annual_income") {
        const newAmount = parseSpokenAmount(trimmed);
        if (newAmount && newAmount > 0) {
          setPendingConfirmation({
            field: "annual_income",
            value: newAmount,
            label: lang === "hi" ? "वार्षिक आय" : "Annual Income",
          });
          const confirmQ = lang === "hi"
            ? `आपने वार्षिक पारिवारिक आय ₹${newAmount.toLocaleString("en-IN")} बताई है। क्या यह सही है? (हाँ या नहीं कहें)`
            : `You mentioned annual family income as ₹${newAmount.toLocaleString("en-IN")}. Is this correct? (Say Yes or No)`;
          setDialogueHistory((prev) => [...prev, { sender: "assistant", text: confirmQ }]);
          speak(confirmQ);
        } else {
          const askYesNo = lang === "hi"
            ? "कृपया \"हाँ\" या \"नहीं\" कहकर पुष्टि करें।"
            : "Please confirm by saying \"Yes\" or \"No\".";
          setDialogueHistory((prev) => [...prev, { sender: "assistant", text: askYesNo }]);
          speak(askYesNo);
        }
      } else {
        const askYesNo = lang === "hi"
          ? "कृपया \"हाँ\" या \"नहीं\" कहकर पुष्टि करें।"
          : "Please confirm by saying \"Yes\" or \"No\".";
        setDialogueHistory((prev) => [...prev, { sender: "assistant", text: askYesNo }]);
        speak(askYesNo);
      }
      return;
    }

    // 2. Step 0: Annual Income
    if (currentQuestionStep === 0) {
      const amount = parseSpokenAmount(trimmed);
      if (!amount || amount <= 0) {
        const clarify = lang === "hi"
          ? "माफ़ कीजिए, मैं आपकी आय समझ नहीं पाया। कृपया संख्या में बताएं जैसे \"95000\" या \"एक लाख\"।"
          : "Sorry, I could not understand the income amount. Please say a number like \"95000\" or \"One Lakh\".";
        setDialogueHistory((prev) => [...prev, { sender: "assistant", text: clarify }]);
        speak(clarify);
        return;
      }

      setPendingConfirmation({
        field: "annual_income",
        value: amount,
        label: lang === "hi" ? "वार्षिक आय" : "Income",
      });

      const confirmQuestion = lang === "hi"
        ? `आपने वार्षिक पारिवारिक आय ₹${amount.toLocaleString("en-IN")} बताई है। क्या यह सही है? (हाँ या नहीं कहें)`
        : `You mentioned annual family income as ₹${amount.toLocaleString("en-IN")}. Is this correct? (Say Yes or No)`;

      setDialogueHistory((prev) => [...prev, { sender: "assistant", text: confirmQuestion }]);
      speak(confirmQuestion);

      // 3. Step 1: Farmer status (negation always overrides positive keywords)
    } else if (currentQuestionStep === 1) {
      const negated = isNo(trimmed);
      const positive = isYes(trimmed) || (mentionsFarmer(trimmed) && !negated);

      if (!positive && !negated) {
        const clarify = lang === "hi"
          ? "कृपया \"हाँ, मैं किसान हूँ\" या \"नहीं, मैं किसान नहीं हूँ\" में उत्तर दें।"
          : "Please answer with \"Yes, I am a farmer\" or \"No, I am not a farmer\".";
        setDialogueHistory((prev) => [...prev, { sender: "assistant", text: clarify }]);
        speak(clarify);
        return;
      }

      const isFarmer = positive && !negated;
      setPendingConfirmation({
        field: "is_farmer",
        value: isFarmer,
        label: lang === "hi" ? "किसान स्थिति" : "Farmer Status",
      });

      const confirmQuestion = lang === "hi"
        ? `आपने बताया कि आप ${isFarmer ? "किसान हैं" : "किसान नहीं हैं"}। क्या यह सही है?`
        : `You indicated that you ${isFarmer ? "are a farmer" : "are not a farmer"}. Is this correct?`;

      setDialogueHistory((prev) => [...prev, { sender: "assistant", text: confirmQuestion }]);
      speak(confirmQuestion);

      // 4. Step 2: State -> evaluate, display ALL eligible schemes on screen, and read one by one
    } else if (currentQuestionStep === 2) {
      const matchedState = matchState(trimmed);
      if (!matchedState && (isYes(trimmed) || isNo(trimmed))) {
        const clarify = lang === "hi"
          ? "कृपया अपने राज्य का नाम बताएं, जैसे उत्तर प्रदेश, बिहार, मध्य प्रदेश या राजस्थान।"
          : "Please tell me the name of your state, e.g. Uttar Pradesh, Bihar, Madhya Pradesh, or Rajasthan.";
        setDialogueHistory((prev) => [...prev, { sender: "assistant", text: clarify }]);
        speak(clarify);
        return;
      }

      const stateMatch = matchedState || trimmed;
      const updated = { ...workingProfile, state: stateMatch };
      setWorkingProfile(updated);
      onUpdateProfile(updated);
      onFindSchemes(updated);
      evaluateAndPresentEligibleSchemes(updated, stateMatch);

      // 5. General conversational Q&A after onboarding steps
    } else {
      stopReadingSequence();
      let reply = "";
      if (mentionsFarmer(trimmed) || textLower.includes("pm-kisan") || textLower.includes("pm kisan")) {
        reply = lang === "hi"
          ? "पीएम किसान सम्मान निधि योजना के तहत किसानों को ₹6,000 प्रति वर्ष 3 किस्तों में मिलते हैं। आप डैशबोर्ड पर 'PM-KISAN' कार्ड से तुरंत आवेदन कर सकते हैं।"
          : "Under PM Kisan Samman Nidhi, eligible farmers receive ₹6,000 annually in 3 installments. You can apply directly on the dashboard.";
      } else if (textLower.includes("आवास") || textLower.includes("awas") || textLower.includes("मकान") || textLower.includes("house")) {
        reply = lang === "hi"
          ? "पीएम आवास योजना (ग्रामीण) के तहत पक्के मकान निर्माण हेतु ₹1,20,000 तक की वित्तीय सहायता प्रदान की जाती है।"
          : "Under PM Awas Yojana Gramin, financial assistance up to ₹1,20,000 is provided for permanent house construction.";
      } else if (textLower.includes("आयुष्मान") || textLower.includes("ayushman") || textLower.includes("इलाज") || textLower.includes("health")) {
        reply = lang === "hi"
          ? "आयुष्मान भारत योजना के तहत प्रति परिवार प्रति वर्ष ₹5 लाख तक का कैशलेस अस्पताल उपचार उपलब्ध है।"
          : "Ayushman Bharat PM-JAY provides up to ₹5 Lakh cashless healthcare coverage per family per year.";
      } else if (textLower.includes("छात्रवृत्ति") || textLower.includes("scholarship") || textLower.includes("पढ़ाई")) {
        reply = lang === "hi"
          ? "पोस्ट-मैट्रिक छात्रवृत्ति के तहत 100% शिक्षण शुल्क प्रतिपूर्ति एवं ₹13,500 तक का वार्षिक रख-रखाव भत्ता दिया जाता है।"
          : "Post-Matric Scholarship provides 100% tuition waiver and maintenance allowance for students.";
      } else if (textLower.includes("लोन") || textLower.includes("मुद्रा") || textLower.includes("mudra") || textLower.includes("व्यापार")) {
        reply = lang === "hi"
          ? "मुद्रा योजना (PMMY) के तहत छोटे व्यवसायों एवं स्वरोजगार हेतु ₹10 लाख तक का बिना गारंटी का बैंक ऋण मिलता है।"
          : "Pradhan Mantri MUDRA Yojana offers collateral-free loans up to ₹10 Lakh for small enterprises and businesses.";
      } else if (wantsSchemes(trimmed)) {
        evaluateAndPresentEligibleSchemes(workingProfile);
        return;
      } else {
        reply = lang === "hi"
          ? "मैंने आपकी बात समझ ली है। आप ऊपर दिखाई गई किसी भी पात्र योजना पर क्लिक करके सुन सकते हैं या आवेदन कर सकते हैं।"
          : "Understood! You can click any eligible scheme shown above to listen to it or apply.";
      }

      setDialogueHistory((prev) => [...prev, { sender: "assistant", text: reply }]);
      speak(reply);
    }
  };

  processInputRef.current = handleProcessInput;

  const toggleMic = () => {
    if (isListening) {
      stopListening();
    } else {
      stopReadingSequence();
      stopSpeaking();
      setVoiceNotice(null);
      latestTranscriptRef.current = "";
      setInputMessage("");
      startListening(
        (transcript) => {
          latestTranscriptRef.current = transcript;
          setInputMessage(transcript);
        },
        () => {
          const finalText = latestTranscriptRef.current.trim();
          if (finalText) {
            processInputRef.current?.(finalText);
          }
        },
        null,
        (errorCode) => {
          setVoiceNotice(getSpeechErrorMessage(errorCode, lang));
        }
      );
    }
  };

  // Early return AFTER all hooks and functions
  if (!isOpen) return null;

  const showResultsPanel = currentQuestionStep >= 3 && eligibleSchemes.length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden flex flex-col h-[640px] animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-gradient-to-r from-teal-800 to-slate-900 text-white p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-teal-600/50 border border-teal-400 flex items-center justify-center">
              <Bot className="w-5 h-5 text-teal-200" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-sm font-bold text-white">
                  {lang === "hi" ? "योजनामित्रा आवाज सहायक" : "YojnaMitraa Voice Assistant"}
                </h3>
                <span className="text-[10px] bg-teal-500/30 text-teal-300 px-1.5 py-0.5 rounded font-mono">
                  {lang === "hi" ? "hi-IN" : "en-IN"}
                </span>
              </div>
              <p className="text-[11px] text-teal-200">
                {readingIndex !== null
                  ? (lang === "hi"
                    ? `योजना ${readingIndex + 1} / ${eligibleSchemes.length} पढ़ी जा रही है...`
                    : `Reading scheme ${readingIndex + 1} of ${eligibleSchemes.length}...`)
                  : isSpeaking
                    ? (lang === "hi" ? "सहायक बोल रहा है..." : "Assistant is speaking...")
                    : isListening
                      ? (lang === "hi" ? "आपकी आवाज़ सुनी जा रही है..." : "Listening...")
                      : (lang === "hi" ? "हिंदी या अंग्रेजी में बोलें" : "Speech Recognition Active")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleRestart}
              className="p-1.5 text-teal-200 hover:text-white rounded-full hover:bg-white/10"
              title={lang === "hi" ? "नई बातचीत शुरू करें" : "Restart conversation"}
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (isSpeaking || readingIndex !== null) {
                  stopReadingSequence();
                } else if (eligibleSchemes.length > 0) {
                  startReadingEligibleSchemes(eligibleSchemes, null, 0);
                } else {
                  speak(dialogueHistory[dialogueHistory.length - 1]?.text);
                }
              }}
              className="p-1.5 text-teal-200 hover:text-white rounded-full hover:bg-white/10"
              title={lang === "hi" ? "आवाज़ रोकें / दोहराएं" : "Stop / Repeat speech"}
            >
              {isSpeaking || readingIndex !== null
                ? <VolumeX className="w-4 h-4 text-amber-300" />
                : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-teal-200 hover:text-white rounded-full hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main Content: Eligible Schemes Results Panel + Chat History */}
        <div className="flex-1 overflow-hidden flex flex-col bg-slate-50">
          {showResultsPanel && (
            <div className="border-b border-teal-200 bg-white flex flex-col max-h-[58%]">
              {/* Results Header & Playback Bar */}
              <div className="px-4 py-2.5 bg-teal-50 border-b border-teal-100 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-teal-700" />
                  <span className="text-xs font-bold text-teal-900">
                    {lang === "hi"
                      ? `आपके लिए पात्र योजनाएं (${eligibleSchemes.length})`
                      : `Eligible Schemes for You (${eligibleSchemes.length})`}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const prev = readingIndex !== null ? Math.max(0, readingIndex - 1) : 0;
                      startReadingEligibleSchemes(eligibleSchemes, null, prev);
                    }}
                    disabled={readingIndex === 0}
                    className="p-1 rounded bg-white border border-teal-200 text-teal-800 hover:bg-teal-100 disabled:opacity-40"
                    title={lang === "hi" ? "पिछली योजना" : "Previous scheme"}
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = readingIndex !== null ? readingIndex + 1 : 0;
                      if (next < eligibleSchemes.length) {
                        startReadingEligibleSchemes(eligibleSchemes, null, next);
                      }
                    }}
                    disabled={readingIndex !== null && readingIndex >= eligibleSchemes.length - 1}
                    className="p-1 rounded bg-white border border-teal-200 text-teal-800 hover:bg-teal-100 disabled:opacity-40"
                    title={lang === "hi" ? "अगली योजना" : "Next scheme"}
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  {readingIndex !== null ? (
                    <button
                      type="button"
                      onClick={stopReadingSequence}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-rose-100 hover:bg-rose-200 text-rose-800 text-[11px] font-semibold"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      <span>{lang === "hi" ? "रोकें" : "Stop"}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startReadingEligibleSchemes(eligibleSchemes, null, 0)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-semibold"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>{lang === "hi" ? "सभी सुनें" : "Read All"}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Scrollable List of Eligible Scheme Cards */}
              <div className="p-3 overflow-y-auto space-y-2">
                {eligibleSchemes.map((s, idx) => {
                  const isActive = readingIndex === idx;
                  const schemeTitle = lang === "hi"
                    ? (s.scheme_name_hi || s.name_hi)
                    : (s.scheme_name_en || s.name_en);
                  const benefits = lang === "hi" ? s.benefits_hi : s.benefits_en;
                  const dept = lang === "hi" ? s.department_hi : s.department_en;
                  const matchColor = s.match_percentage >= 80
                    ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                    : "bg-amber-100 text-amber-800 border-amber-200";

                  return (
                    <div
                      key={s.scheme_code || s.code || idx}
                      ref={(el) => { schemeCardRefs.current[idx] = el; }}
                      onClick={() => startReadingEligibleSchemes(eligibleSchemes, null, idx)}
                      className={`cursor-pointer rounded-xl p-3 border transition-all ${isActive
                          ? "bg-teal-50 border-teal-500 ring-2 ring-teal-400/50 shadow-sm"
                          : "bg-white border-slate-200 hover:border-teal-300 hover:bg-slate-50"
                        }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 ${isActive ? "bg-teal-700 text-white animate-pulse" : "bg-slate-200 text-slate-700"
                              }`}
                          >
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="text-xs font-bold text-slate-900">
                                {schemeTitle}
                              </h4>
                              {isActive && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-teal-700 text-white text-[10px] font-semibold">
                                  <Volume2 className="w-2.5 h-2.5" />
                                  {lang === "hi" ? "पढ़ रहा हूँ" : "Reading"}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">{dept}</p>
                            <p className="text-[11px] text-slate-700 mt-1 leading-snug">{benefits}</p>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${matchColor}`}>
                            {s.match_percentage}% {lang === "hi" ? "पात्र" : "Match"}
                          </span>
                          {onSelectScheme && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                stopReadingSequence();
                                onSelectScheme(s);
                              }}
                              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-teal-700 hover:text-teal-900"
                            >
                              <span>{lang === "hi" ? "विवरण" : "Details"}</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Chat History */}
          <div ref={scrollRef} className="flex-1 p-4 overflow-y-auto space-y-3">
            {dialogueHistory.map((msg, idx) => (
              <div
                key={idx}
                className={`flex items-start gap-2.5 ${msg.sender === "user" ? "flex-row-reverse" : "flex-row"}`}
              >
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs shrink-0 ${msg.sender === "user" ? "bg-slate-700 text-white" : "bg-teal-700 text-teal-100"
                    }`}
                >
                  {msg.sender === "user" ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
                </div>
                <div
                  className={`p-3 rounded-2xl max-w-[80%] text-xs leading-relaxed shadow-sm ${msg.sender === "user"
                      ? "bg-teal-700 text-white rounded-tr-sm"
                      : "bg-white text-slate-800 border border-slate-200 rounded-tl-sm"
                    }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {isListening && (
              <div className="flex items-center gap-2 p-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-ping"></span>
                <span>{lang === "hi" ? "सुन रहा हूँ... बोलिए!" : "Listening to your voice..."}</span>
              </div>
            )}

            {voiceNotice && (
              <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <span>{voiceNotice}</span>
              </div>
            )}
          </div>
        </div>

        {/* Input & Voice Controls */}
        <div className="p-4 bg-white border-t border-slate-200 space-y-2">
          {/* Quick chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            {showResultsPanel ? (
              <>
                <button
                  type="button"
                  onClick={() => handleProcessInput(lang === "hi" ? "अगला" : "Next")}
                  className="px-2.5 py-1 rounded-full bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-[11px] font-medium shrink-0"
                >
                  ⏭ {lang === "hi" ? "अगला" : "Next"}
                </button>
                <button
                  type="button"
                  onClick={() => handleProcessInput(lang === "hi" ? "दोहराओ" : "Repeat")}
                  className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-[11px] font-medium shrink-0"
                >
                  🔁 {lang === "hi" ? "दोहराओ" : "Repeat"}
                </button>
                <button
                  type="button"
                  onClick={() => handleProcessInput(lang === "hi" ? "रोको" : "Stop")}
                  className="px-2.5 py-1 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-medium shrink-0"
                >
                  ⏹ {lang === "hi" ? "रोको" : "Stop"}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-2.5 py-1 rounded-full bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-semibold shrink-0"
                >
                  ✅ {lang === "hi" ? "डैशबोर्ड पर देखें" : "View on Dashboard"}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleProcessInput(lang === "hi" ? "हाँ, सही है" : "Yes, correct")}
                  className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 border border-slate-200 text-[11px] font-medium shrink-0"
                >
                  👍 {lang === "hi" ? "हाँ (Yes)" : "Yes"}
                </button>
                <button
                  type="button"
                  onClick={() => handleProcessInput(lang === "hi" ? "नहीं, गलत है" : "No, incorrect")}
                  className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-800 border border-slate-200 text-[11px] font-medium shrink-0"
                >
                  👎 {lang === "hi" ? "नहीं (No)" : "No"}
                </button>
                <button
                  type="button"
                  onClick={() => handleProcessInput(lang === "hi" ? "एक लाख रुपये" : "One Lakh")}
                  className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-[11px] font-medium shrink-0"
                >
                  ₹ {lang === "hi" ? "1 लाख" : "1 Lakh"}
                </button>
                <button
                  type="button"
                  onClick={() => handleProcessInput(lang === "hi" ? "हाँ, मैं किसान हूँ" : "Yes, I am a farmer")}
                  className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-[11px] font-medium shrink-0"
                >
                  🌾 {lang === "hi" ? "मैं किसान हूँ" : "I am a farmer"}
                </button>
                <button
                  type="button"
                  onClick={() => handleProcessInput(lang === "hi" ? "मैं किसान नहीं हूँ" : "No, I am not a farmer")}
                  className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-[11px] font-medium shrink-0"
                >
                  🙅 {lang === "hi" ? "किसान नहीं हूँ" : "Not a farmer"}
                </button>
                <button
                  type="button"
                  onClick={() => handleProcessInput(lang === "hi" ? "मेरे लिए योजनाएं खोजें" : "Find schemes for me")}
                  className="px-2.5 py-1 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-medium shrink-0"
                >
                  ✨ {lang === "hi" ? "योजनाएं खोजें" : "Find Schemes"}
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMic}
              className={`p-3 rounded-full text-white shadow-md transition-all active:scale-95 ${isListening ? "bg-rose-600 animate-pulse" : "bg-teal-700 hover:bg-teal-800"
                }`}
              title={lang === "hi" ? "माइक चालू/बंद करें" : "Toggle Microphone"}
            >
              {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>

            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleProcessInput(inputMessage);
              }}
              placeholder={lang === "hi" ? "बोलें या यहां टाइप करें..." : "Speak or type your answer..."}
              className="flex-1 px-3.5 py-2.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
            />

            <button
              type="button"
              onClick={() => handleProcessInput(inputMessage)}
              className="p-2.5 bg-slate-900 text-white rounded-xl hover:bg-slate-800 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
