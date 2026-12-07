import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import { translations } from "../translations";

const LanguageContext = createContext();

export const LanguageProvider = ({ children }) => {
  const [lang, setLang] = useState("hi"); // Default to Hindi as per user journey requirement
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [speechError, setSpeechError] = useState(null);

  const recognitionRef = useRef(null);
  const voicesRef = useRef([]);
  const speakIdRef = useRef(0); // lets old utterances' callbacks know they are outdated

  // Translation helper
  const t = (key) => translations[lang]?.[key] || translations["en"]?.[key] || key;

  // ── Voices ────────────────────────────────────────────────────────────────
  // getVoices() is usually empty on the first call in Chrome; it fills in later and
  // fires "voiceschanged". Cache the list so speak() always sees the Hindi voice.
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const loadVoices = () => {
      voicesRef.current = window.speechSynthesis.getVoices();
    };
    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
  }, []);

  // ── Text to Speech ────────────────────────────────────────────────────────
  const stopSpeaking = useCallback(() => {
    speakIdRef.current += 1; // invalidate callbacks of whatever is playing
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, []);

  // Internal speaker. onDone runs only when the last sentence finishes naturally
  // (not when the speech is cancelled or replaced by something newer).
  const speakRaw = useCallback(
    (text, overrideLang = null, onDone = null) => {
      if (!text) return;
      if (!("speechSynthesis" in window)) {
        console.warn("Web Speech API Text-to-Speech is not supported in this browser.");
        return;
      }

      window.speechSynthesis.cancel(); // stop anything active
      const myId = ++speakIdRef.current;

      const targetLang = overrideLang || (lang === "hi" ? "hi-IN" : "en-IN");
      const voices = voicesRef.current.length ? voicesRef.current : window.speechSynthesis.getVoices();
      const voiceMatch =
        voices.find((v) => v.lang === targetLang) ||
        voices.find((v) => v.lang.startsWith(targetLang.slice(0, 2)));

      // Chrome silently stops long utterances after roughly 15 seconds, so speak sentence by sentence.
      const chunks = (text.match(/[^.!?।]+[.!?।]*\s*/g) || [text]).filter((c) => c.trim());

      const queueAll = () => {
        if (speakIdRef.current !== myId) return;
        let lastIndex = chunks.length - 1;
        chunks.forEach((chunk, i) => {
          const utterance = new SpeechSynthesisUtterance(chunk);
          utterance.lang = targetLang;
          utterance.rate = lang === "hi" ? 1.05 : 1.1;
          utterance.pitch = 1.0;
          if (voiceMatch) utterance.voice = voiceMatch;

          if (i === 0) {
            utterance.onstart = () => {
              if (speakIdRef.current === myId) setIsSpeaking(true);
            };
          }
          const done = (natural) => {
            if (speakIdRef.current === myId && i === lastIndex) {
              setIsSpeaking(false);
              if (natural && onDone) onDone();
            }
          };
          utterance.onend = () => done(true);
          utterance.onerror = () => done(false);

          window.speechSynthesis.speak(utterance);
        });
      };

      // Queueing every chunk only after cancel() has fully settled avoids both
      // problems at once: Chrome drops utterances spoken during a pending
      // cancel (which used to swallow the first sentence), and queuing all
      // chunks upfront keeps sentences gapless instead of pausing between them.
      setTimeout(queueAll, 150);
    },
    [lang]
  );

  // ── Scheme narration (reads matched schemes aloud, one after another) ─────
  const [narrationSchemes, setNarrationSchemes] = useState([]);
  const [narrationIndex, setNarrationIndex] = useState(null);
  const narrationRef = useRef({ schemes: [], index: null });
  const narrateRef = useRef(null);
  const isNarratingRef = useRef(false);

  const clearNarration = useCallback(() => {
    isNarratingRef.current = false;
    narrationRef.current = { schemes: [], index: null };
    setNarrationSchemes([]);
    setNarrationIndex(null);
  }, []);

  const schemeSpeech = (sc) => {
    const hi = lang === "hi";
    const name = hi
      ? sc.scheme_name_hi || sc.name_hi || sc.scheme_name_en || sc.name_en
      : sc.scheme_name_en || sc.name_en || sc.scheme_name_hi || sc.name_hi;
    const desc = hi
      ? sc.description_hi || sc.short_description_hi || sc.benefit_hi || sc.benefits_hi
      : sc.description_en || sc.short_description_en || sc.benefit_en || sc.benefits_en;
    const match =
      typeof sc.match_percentage === "number"
        ? hi
          ? ` आपकी पात्रता ${Math.round(sc.match_percentage)} प्रतिशत है।`
          : ` You match ${Math.round(sc.match_percentage)} percent.`
        : "";
    return `${name || ""}. ${desc || ""}${match}`.trim();
  };

  // Always points at the newest closure, so the auto-advance never uses a stale language.
  narrateRef.current = (schemes, idx) => {
    if (!Array.isArray(schemes) || idx < 0 || idx >= schemes.length) {
      clearNarration();
      return;
    }
    narrationRef.current = { schemes, index: idx };
    isNarratingRef.current = true;
    setNarrationSchemes(schemes);
    setNarrationIndex(idx);
    speakRaw(schemeSpeech(schemes[idx]), null, () => {
      const cur = narrationRef.current;
      if (cur.schemes === schemes && cur.index === idx) narrateRef.current(schemes, idx + 1);
    });
  };

  // App.jsx calls startSchemeNarration(schemes, null, index). The second argument is ignored.
  const startSchemeNarration = useCallback((schemes, _unused = null, startIndex = 0) => {
    narrateRef.current(schemes, startIndex);
  }, []);

  const stopSchemeNarration = useCallback(() => {
    clearNarration();
    speakIdRef.current += 1;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, [clearNarration]);

  // Any other speech (for example the assistant replying) takes over from narration.
  const speak = useCallback(
    (text, overrideLang = null) => {
      if (narrationRef.current.index !== null) clearNarration();
      speakRaw(text, overrideLang);
    },
    [speakRaw, clearNarration]
  );

  // ── Speech Recognition (Speech to Text) ───────────────────────────────────
  const detachRecognition = () => {
    const old = recognitionRef.current;
    if (!old) return;
    // Remove handlers first, otherwise abort() fires onend and an old transcript is processed again.
    old.onstart = old.onresult = old.onerror = old.onend = null;
    try {
      old.abort();
    } catch (e) {
      /* already stopped */
    }
    recognitionRef.current = null;
  };

  const startListening = useCallback(
    (onResultCallback, onEndCallback, overrideLang = null) => {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognition) {
        setSpeechError("unsupported");
        return;
      }

      detachRecognition();
      setSpeechError(null);

      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.lang = overrideLang || (lang === "hi" ? "hi-IN" : "en-IN");

      recognition.onstart = () => {
        setIsListening(true);
        setTranscript("");
      };

      recognition.onresult = (event) => {
        // Rebuild the whole transcript each time, not just the newest piece.
        let current = "";
        for (let i = 0; i < event.results.length; i++) {
          current += event.results[i][0].transcript;
        }
        setTranscript(current);
        if (onResultCallback) onResultCallback(current);
      };

      recognition.onerror = (event) => {
        console.error("Speech Recognition Error:", event.error);
        // "no-speech" and "aborted" are normal; the others need a message for the user.
        if (event.error !== "no-speech" && event.error !== "aborted") setSpeechError(event.error);
        else if (event.error === "no-speech") setSpeechError("no-speech");
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
        if (onEndCallback) onEndCallback();
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch (e) {
        console.error("Could not start speech recognition:", e);
        setSpeechError("start-failed");
      }
    },
    [lang]
  );

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop(); // lets onend run so the final transcript is delivered
      } catch (e) {
        /* already stopped */
      }
    }
    setIsListening(false);
  }, []);

  const toggleLanguage = () => {
    stopSpeaking();
    detachRecognition();
    setIsListening(false);
    setLang((prev) => (prev === "hi" ? "en" : "hi"));
  };

  // Stop everything when the provider unmounts.
  useEffect(
    () => () => {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      detachRecognition();
    },
    []
  );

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
