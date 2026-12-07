import React from "react";
import { useLanguage } from "../context/LanguageContext";
import Logo from "./Logo";
import { Globe, Mic, Volume2, ShieldCheck, UserCheck, HelpCircle } from "lucide-react";

export default function Navbar({
  currentRole,
  onRoleChange,
  onOpenVoiceAssistant,
  onOpenProfile,
  citizenProfile
}) {
  const { lang, toggleLanguage, t, isSpeaking, isListening } = useLanguage();

  return (
    <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.06),0_1px_2px_rgba(15,23,42,0.04)]">
      {/* Top Government Disclaimer & Helpline Bar */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-900 to-teal-900 text-white text-[12px] py-1.5 px-4 sm:px-8 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)] animate-pulse"></span>
          <span className="font-medium opacity-90">{t("nationalPortal")}</span>
          <span className="hidden md:inline-block text-slate-400">|</span>
          <span className="hidden md:inline-block text-slate-300">
            {lang === "hi" ? "हेल्पलाइन: 1800-11-2026 (टोल फ्री)" : "Citizen Welfare Helpline: 1800-11-2026 (Toll Free)"}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[11px] bg-teal-500/15 text-teal-300 px-2 py-0.5 rounded-full border border-teal-400/30 font-medium">
            {t("govtTrustBadge")}
          </span>
        </div>
      </div>

      {/* Main Navbar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between">
        <Logo />

        {/* Action Controls */}
        <div className="flex items-center gap-2 sm:gap-4">
          {/* Voice Assistant Quick Launcher */}
          <button
            onClick={onOpenVoiceAssistant}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-full text-sm font-semibold transition-all border shadow-xs ${
              isListening
                ? "bg-rose-50 text-rose-700 border-rose-300 voice-recording-pulse"
                : isSpeaking
                ? "bg-teal-50 text-teal-700 border-teal-300"
                : "bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100"
            }`}
            title={lang === "hi" ? "आवाज सहायक चालू करें" : "Open Voice Assistant"}
          >
            {isSpeaking ? (
              <Volume2 className="w-4 h-4 text-teal-600 animate-bounce" />
            ) : (
              <Mic className={`w-4 h-4 ${isListening ? "text-rose-600 animate-pulse" : "text-teal-700"}`} />
            )}
            <span className="hidden sm:inline">
              {isListening ? t("voiceListening") : isSpeaking ? t("voiceSpeaking") : t("voiceAssistantBtn")}
            </span>
          </button>

          {/* Citizen Profile Quick Pill */}
          {citizenProfile?.name && (
            <button
              onClick={onOpenProfile}
              className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium border border-slate-200 transition-colors"
            >
              <UserCheck className="w-3.5 h-3.5 text-teal-600" />
              <span>{citizenProfile.name}</span>
              <span className="text-slate-400">({citizenProfile.state || "UP"})</span>
            </button>
          )}

          {/* Hindi / English Language Toggle */}
          <button
            onClick={toggleLanguage}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold text-xs border border-slate-300 shadow-2xs transition-all active:scale-95"
            aria-label="Toggle Language"
          >
            <Globe className="w-3.5 h-3.5 text-teal-600" />
            <span>{t("langToggle")}</span>
          </button>

          {/* Role Switcher (Citizen vs Admin) */}
          <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200">
            <button
              onClick={() => onRoleChange("citizen")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                currentRole === "citizen"
                  ? "bg-white text-teal-800 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t("switchRoleCitizen")}
            </button>
            <button
              onClick={() => onRoleChange("admin")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                currentRole === "admin"
                  ? "bg-slate-800 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t("switchRoleAdmin")}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
