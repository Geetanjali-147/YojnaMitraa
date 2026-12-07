import React from "react";
import { useLanguage } from "../context/LanguageContext";

export default function Logo({ size = "default", className = "" }) {
  const { lang } = useLanguage();

  return (
    <div className={`flex items-center gap-3 select-none ${className}`}>
      {/* Emblem SVG: Handshake assistance inside government circular shield */}
      <div className="relative flex items-center justify-center">
        <svg
          className={size === "small" ? "w-9 h-9" : "w-11 h-11"}
          viewBox="0 0 100 100"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Outer circle gradient shield */}
          <circle cx="50" cy="50" r="46" fill="url(#ym_grad_bg)" stroke="url(#ym_grad_border)" strokeWidth="3" />

          {/* Decorative Ashoka Chakra-style subtle radial rays */}
          <circle cx="50" cy="50" r="41" stroke="#0d9488" strokeWidth="1" strokeDasharray="3 3" opacity="0.35" />

          {/* Saffron & Green Indian digital initiative arches */}
          <path
            d="M 28 20 A 42 42 0 0 1 72 20"
            stroke="#f97316"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M 28 80 A 42 42 0 0 0 72 80"
            stroke="#16a34a"
            strokeWidth="3.5"
            strokeLinecap="round"
          />

          {/* Central AI assistance handshake motif */}
          <g transform="translate(25, 27) scale(0.5)">
            {/* Left Hand reaching right */}
            <path
              d="M 12 50 L 34 30 C 38 26 46 26 50 30 L 60 40 L 46 54 L 32 44 L 12 60 Z"
              fill="#0f766e"
            />
            {/* Right Hand clasping */}
            <path
              d="M 88 50 L 66 30 C 62 26 54 26 50 30 L 40 40 L 54 54 L 68 44 L 88 60 Z"
              fill="#1e3a8a"
            />
            {/* Center Golden Spark / AI Star */}
            <path
              d="M 50 20 L 53 30 L 63 33 L 53 36 L 50 46 L 47 36 L 37 33 L 47 30 Z"
              fill="#fbbf24"
            />
          </g>

          <defs>
            <linearGradient id="ym_grad_bg" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
              <stop stopColor="#f0fdfa" />
              <stop offset="1" stopColor="#e0f2fe" />
            </linearGradient>
            <linearGradient id="ym_grad_border" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
              <stop stopColor="#0d9488" />
              <stop offset="1" stopColor="#1e3a8a" />
            </linearGradient>
          </defs>
        </svg>

        {/* Pulse indicator badge */}
        <span className="absolute -top-1 -right-1 flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-3 w-3 bg-teal-600"></span>
        </span>
      </div>

      {/* Brand Typography */}
      <div className="flex flex-col text-left">
        <div className="flex items-center gap-1.5">
          <span className="text-xl font-bold tracking-tight text-slate-900">
            {lang === "hi" ? "योजना" : "Yojna"}
            <span className="text-teal-700">{lang === "hi" ? "मित्रा" : "Mitraa"}</span>
          </span>
          <span className="text-[10px] font-semibold tracking-wider uppercase px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 border border-teal-200">
            AI Assistant
          </span>
        </div>
        <span className="text-[11px] text-slate-500 font-medium">
          {lang === "hi" ? "सरकारी योजना सेवा सहायक" : "Empowering Citizen Access"}
        </span>
      </div>
    </div>
  );
}
