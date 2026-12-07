import React, { createContext, useContext, useState, useEffect, useRef } from "react";
import { translations } from "../translations";

const LanguageContext = createContext();

export const LanguageProvider = ({ children }) => {
    const [lang, setLang] = useState("hi"); // Default to Hindi as per user journey requirement
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [isListening, setIsListening] = useState(false);
    const [transcript, setTranscript] = useState("");
    const [speechError, setSpeechError] = useState(null);
    const [narrationSchemes, setNarrationSchemes] = useState([]);
    const [narrationIndex, setNarrationIndex] = useState(null);

    const langRef = useRef(lang);
    langRef.current = lang;
    const recognitionRef = useRef(null);
    const voicesRef = useRef([]);
    const speechTokenRef = useRef(0);
    const speakTimeoutRef = useRef(null);
    const activeUtteranceRef = useRef(null);
    const narrationRunIdRef = useRef(0);
    const narrationTimerRef = useRef(null);
    const narrationSchemesRef = useRef([]);
    const isNarratingRef = useRef(false);

    useEffect(() => {
        if (!("speechSynthesis" in window)) return;
        const loadVoices = () => {
            voicesRef.current = window.speechSynthesis.getVoices() || [];
        };
        loadVoices();
        window.speechSynthesis.addEventListener?.("voiceschanged", loadVoices);
        return () => {
            window.speechSynthesis.removeEventListener?.("voiceschanged", loadVoices);
        };
    }, []);

    // Translation helper
    const t = (key) => {
        return translations[lang]?.[key] || translations["en"]?.[key] || key;
    };

    const toggleLanguage = () => {
        setLang((prev) => (prev === "hi" ? "en" : "hi"));
    };

    // Text to Speech (supports optional onEndCallback fired only if not cancelled)
    const speak = (text, overrideLang = null, onEndCallback = null) => {
        if (!text || !("speechSynthesis" in window)) {
            if (!("speechSynthesis" in window)) {
                console.warn("Web Speech API Text-to-Speech is not supported in this browser.");
            }
            if (onEndCallback) onEndCallback();
            return;
        }

        if (speakTimeoutRef.current) {
            clearTimeout(speakTimeoutRef.current);
            speakTimeoutRef.current = null;
        }

        const token = ++speechTokenRef.current;

        const doSpeak = () => {
            if (speechTokenRef.current !== token) return;

            const utterance = new SpeechSynthesisUtterance(text);
            const targetLang = overrideLang || (lang === "hi" ? "hi-IN" : "en-IN");
            utterance.lang = targetLang;
            utterance.rate = lang === "hi" ? 0.95 : 1.0;
            utterance.pitch = 1.0;

            // Pick best matching voice
            const voices = voicesRef.current.length ? voicesRef.current : window.speechSynthesis.getVoices();
            const voiceMatch = voices.find(
                (v) => v.lang.startsWith(targetLang) || (targetLang.startsWith("hi") && v.lang.includes("hi"))
            );
            if (voiceMatch) {
                utterance.voice = voiceMatch;
            }

            // Keep strong reference so Chrome does not GC the utterance before onend fires
            activeUtteranceRef.current = utterance;

            utterance.onstart = () => {
                if (speechTokenRef.current === token) setIsSpeaking(true);
            };
            utterance.onend = () => {
                if (activeUtteranceRef.current === utterance) activeUtteranceRef.current = null;
                if (speechTokenRef.current !== token) return;
                setIsSpeaking(false);
                if (onEndCallback) onEndCallback();
            };
            utterance.onerror = () => {
                if (activeUtteranceRef.current === utterance) activeUtteranceRef.current = null;
                if (speechTokenRef.current !== token) return;
                setIsSpeaking(false);
            };

            window.speechSynthesis.speak(utterance);
        };

        // Chrome can silently drop a new utterance if cancel() and speak() happen synchronously while speaking
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
            window.speechSynthesis.cancel();
            speakTimeoutRef.current = setTimeout(doSpeak, 60);
        } else {
            doSpeak();
        }
    };

    const stopSpeaking = () => {
        speechTokenRef.current += 1;
        if (speakTimeoutRef.current) {
            clearTimeout(speakTimeoutRef.current);
            speakTimeoutRef.current = null;
        }
        activeUtteranceRef.current = null;
        if ("speechSynthesis" in window) {
            window.speechSynthesis.cancel();
        }
        setIsSpeaking(false);
    };

    // Sequential matched-scheme narration (persists even if Voice Assistant modal is closed)
    const buildSchemeNarrationText = (scheme, index, total, currentLang) => {
        const isHi = currentLang === "hi";
        const name = isHi
            ? (scheme.scheme_name_hi || scheme.name_hi)
            : (scheme.scheme_name_en || scheme.name_en);
        const benefits = isHi ? scheme.benefits_hi : scheme.benefits_en;
        const dept = isHi ? scheme.department_hi : scheme.department_en;
        const matchPct = scheme.match_percentage ?? 100;

        if (isHi) {
            return `योजना ${index + 1}, कुल ${total} में से: ${name}। पात्रता ${matchPct} प्रतिशत। विभाग: ${dept}। लाभ: ${benefits}`;
        }
        return `Scheme ${index + 1} of ${total}: ${name}. Match score ${matchPct} percent. Department: ${dept}. Benefit: ${benefits}`;
    };

    const stopSchemeNarration = (clearList = false) => {
        narrationRunIdRef.current += 1;
        isNarratingRef.current = false;
        if (narrationTimerRef.current) {
            clearTimeout(narrationTimerRef.current);
            narrationTimerRef.current = null;
        }
        setNarrationIndex(null);
        if (clearList) {
            narrationSchemesRef.current = [];
            setNarrationSchemes([]);
        }
        stopSpeaking();
    };

    const readNarratedAt = (list, idx, runId, onSchemeFinishAll = null) => {
        if (narrationRunIdRef.current !== runId) return;
        const currentLang = langRef.current;

        if (!list || idx < 0 || idx >= list.length) {
            isNarratingRef.current = false;
            setNarrationIndex(null);
            const doneMsg = currentLang === "hi"
                ? "सभी पात्र योजनाओं का विवरण पूरा हुआ।"
                : "Finished reading all eligible schemes.";
            speak(doneMsg, null, () => {
                if (narrationRunIdRef.current !== runId) return;
                if (onSchemeFinishAll) onSchemeFinishAll();
            });
            return;
        }

        setNarrationIndex(idx);
        const text = buildSchemeNarrationText(list[idx], idx, list.length, currentLang);
        speak(text, null, () => {
            if (narrationRunIdRef.current !== runId) return;
            narrationTimerRef.current = setTimeout(() => {
                readNarratedAt(list, idx + 1, runId, onSchemeFinishAll);
            }, 450);
        });
    };

    const startSchemeNarration = (list, introText = null, startIdx = 0, onCompleteAll = null) => {
        stopSchemeNarration(false);
        if (!list || list.length === 0) return;

        narrationSchemesRef.current = list;
        setNarrationSchemes(list);
        isNarratingRef.current = true;
        const runId = ++narrationRunIdRef.current;

        if (introText) {
            setNarrationIndex(0);
            speak(introText, null, () => {
                if (narrationRunIdRef.current !== runId) return;
                narrationTimerRef.current = setTimeout(() => {
                    readNarratedAt(list, startIdx, runId, onCompleteAll);
                }, 350);
            });
        } else {
            readNarratedAt(list, startIdx, runId, onCompleteAll);
        }
    };

    // Speech Recognition (Speech to Text)
    const startListening = (onResultCallback, onEndCallback, overrideLang = null, onErrorCallback = null) => {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            const msg = "Speech Recognition is not supported by your browser. Please use Chrome or Edge.";
            setSpeechError(msg);
            if (onErrorCallback) onErrorCallback("not-supported", msg);
            return;
        }

        // Detach handlers from any previous instance before aborting so ghost callbacks don't fire
        if (recognitionRef.current) {
            try {
                recognitionRef.current.onresult = null;
                recognitionRef.current.onerror = null;
                recognitionRef.current.onend = null;
                recognitionRef.current.abort();
            } catch {
                // ignore abort errors
            }
            recognitionRef.current = null;
        }

        setSpeechError(null);
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = overrideLang || (lang === "hi" ? "hi-IN" : "en-IN");

        let hadError = false;

        recognition.onstart = () => {
            setIsListening(true);
            setTranscript("");
        };

        recognition.onresult = (event) => {
            let currentTranscript = "";
            for (let i = 0; i < event.results.length; ++i) {
                currentTranscript += event.results[i][0].transcript;
            }
            setTranscript(currentTranscript);
            if (onResultCallback) {
                onResultCallback(currentTranscript);
            }
        };

        recognition.onerror = (event) => {
            console.error("Speech Recognition Error:", event.error);
            hadError = true;
            setIsListening(false);
            setSpeechError(event.error);
            if (onErrorCallback) {
                onErrorCallback(event.error);
            }
        };

        recognition.onend = () => {
            setIsListening(false);
            if (recognitionRef.current === recognition) {
                recognitionRef.current = null;
            }
            if (!hadError && onEndCallback) {
                onEndCallback();
            }
        };

        recognitionRef.current = recognition;
        try {
            recognition.start();
        } catch (err) {
            console.error("Failed to start speech recognition:", err);
            setIsListening(false);
            setSpeechError(err.message || "start-failed");
            if (onErrorCallback) onErrorCallback("start-failed");
        }
    };

    const stopListening = () => {
        if (recognitionRef.current) {
            try {
                recognitionRef.current.stop();
            } catch {
                // ignore stop errors
            }
        }
        setIsListening(false);
    };

    return (
        <LanguageContext.Provider
            value={{
                lang,
                setLang,
                toggleLanguage,
                t,
                speak,
                stopSpeaking,
                isSpeaking,
                startListening,
                stopListening,
                isListening,
                transcript,
                speechError,
                narrationSchemes,
                narrationIndex,
                isNarratingRef,
                startSchemeNarration,
                stopSchemeNarration,
            }}
        >
            {children}
        </LanguageContext.Provider>
    );
};

export const useLanguage = () => useContext(LanguageContext);
