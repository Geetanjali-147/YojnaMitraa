import React, { useState, useEffect } from "react";
import { LanguageProvider, useLanguage } from "./context/LanguageContext";
import Navbar from "./components/Navbar";
import CitizenDashboard from "./components/CitizenDashboard";
import OnboardingModal from "./components/OnboardingModal";
import SchemeDetailModal from "./components/SchemeDetailModal";
import DocumentUploadModal from "./components/DocumentUploadModal";
import DynamicApplicationForm from "./components/DynamicApplicationForm";
import RejectionRiskReport from "./components/RejectionRiskReport";
import ApplicationPreviewModal from "./components/ApplicationPreviewModal";
import HindiVoiceAssistant from "./components/HindiVoiceAssistant";
import TrackingPortal from "./components/TrackingPortal";
import AdminDashboard from "./components/AdminDashboard";
import { INITIAL_SCHEMES } from "./schemesData";
import { rankSchemesForProfile } from "./eligibilityEngine";

import {
    Volume2, ChevronLeft, ChevronRight, Square, Maximize2
} from "lucide-react";

const DEFAULT_CITIZEN_PROFILE = {
    citizen_id: "CITIZEN-89104",
    name: "Ramesh Kumar Sharma",
    age: 42,
    dob: "1984-08-15",
    gender: "male",
    state: "Uttar Pradesh",
    district: "Lucknow",
    residence_type: "rural",
    annual_income: 95000,
    occupation: "farmer",
    is_student: false,
    is_farmer: true,
    land_holding_acres: 1.8,
    caste_category: "OBC",
    has_disability: false,
    disability_percent: 0,
    family_size: 5,
    bpl_card_holder: true,
    consent_given: true,
};

function MainApp() {
    const {
        lang,
        speak,
        narrationSchemes,
        narrationIndex,
        startSchemeNarration,
        stopSchemeNarration,
    } = useLanguage();

    const activeNarratedScheme =
        narrationIndex !== null && narrationSchemes[narrationIndex]
            ? narrationSchemes[narrationIndex]
            : null;
    const activeNarratedSchemeCode = activeNarratedScheme
        ? (activeNarratedScheme.scheme_code || activeNarratedScheme.code)
        : null;

    // Role and View State
    const [currentRole, setCurrentRole] = useState("citizen"); // 'citizen' or 'admin'
    const [currentView, setCurrentView] = useState("dashboard"); // 'dashboard' or 'tracking'
    const [activeTrackingId, setActiveTrackingId] = useState(null);

    // Citizen Profile State
    const [citizenProfile, setCitizenProfile] = useState(DEFAULT_CITIZEN_PROFILE);

    // Data State - Pre-populated with curated schemes so UI never shows 0 matched during startup/offline
    const [schemes, setSchemes] = useState(INITIAL_SCHEMES);
    const [recommendedSchemes, setRecommendedSchemes] = useState(() =>
        rankSchemesForProfile(INITIAL_SCHEMES, DEFAULT_CITIZEN_PROFILE)
    );
    const [submittedApplications, setSubmittedApplications] = useState([]);

    // Flow Modals State
    const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
    const [isVoiceAssistantOpen, setIsVoiceAssistantOpen] = useState(false);
    const [selectedScheme, setSelectedScheme] = useState(null);
    const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
    const [isDocUploadOpen, setIsDocUploadOpen] = useState(false);
    const [attachedDocs, setAttachedDocs] = useState([]);
    const [isDynamicFormOpen, setIsDynamicFormOpen] = useState(false);
    const [formData, setFormData] = useState({});
    const [isRiskReportOpen, setIsRiskReportOpen] = useState(false);
    const [riskReport, setRiskReport] = useState(null);
    const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
    const [autoShowEligibleTrigger, setAutoShowEligibleTrigger] = useState(0);

    // Evaluate profile against Eligibility Engine (Dual Local + REST API evaluation)
    const evaluateCitizenEligibility = (profileToEval, schemeList = null) => {
        const list = (schemeList && schemeList.length > 0) ? schemeList : schemes;

        // 1. Instant client-side rule evaluation fallback (0ms latency, works offline)
        try {
            const localRanked = rankSchemesForProfile(list, profileToEval);
            if (localRanked && localRanked.length > 0) {
                setRecommendedSchemes(localRanked);
            }
        } catch (e) {
            console.warn("Local eligibility evaluation error:", e);
        }

        // 2. Synchronize with FastAPI backend
        fetch("/api/schemes/evaluate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ profile: profileToEval })
        })
            .then((r) => {
                if (!r.ok) throw new Error("Evaluation HTTP " + r.status);
                return r.json();
            })
            .then((data) => {
                if (data.recommendations && data.recommendations.length > 0) {
                    setRecommendedSchemes(data.recommendations);
                }
            })
            .catch((err) => {
                console.warn("Backend evaluation fetch failed, relying on local rule engine:", err);
            });
    };

    // Initial Fetch of Schemes & Applications with automatic retry
    useEffect(() => {
        let isMounted = true;

        const loadSchemes = (retryCount = 0) => {
            fetch("/api/schemes")
                .then((r) => {
                    if (!r.ok) throw new Error("Schemes HTTP " + r.status);
                    return r.json();
                })
                .then((data) => {
                    if (!isMounted) return;
                    if (data.schemes && data.schemes.length > 0) {
                        setSchemes(data.schemes);
                        evaluateCitizenEligibility(citizenProfile, data.schemes);
                    }
                })
                .catch((err) => {
                    console.warn(`Initial fetch /api/schemes failed (attempt ${retryCount + 1}):`, err);
                    if (retryCount < 3 && isMounted) {
                        setTimeout(() => loadSchemes(retryCount + 1), (retryCount + 1) * 2000);
                    }
                });
        };

        loadSchemes();

        fetch("/api/applications")
            .then((r) => r.json())
            .then((data) => {
                if (isMounted) setSubmittedApplications(data.applications || []);
            })
            .catch((err) => console.warn("Error fetching applications:", err));

        return () => {
            isMounted = false;
        };
    }, []);

    // Profile save handler
    const handleSaveProfile = (newProfile) => {
        setCitizenProfile(newProfile);
        evaluateCitizenEligibility(newProfile);
        fetch("/api/profile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(newProfile)
        }).catch((err) => console.error("Error saving profile:", err));
    };

    // Start Application Workflow for a selected Scheme
    const handleApplyScheme = (scheme) => {
        setSelectedScheme(scheme);
        setAttachedDocs([]);
        setFormData({});
        setRiskReport(null);
        setIsDocUploadOpen(true);
    };

    // Transition from Doc Upload to Dynamic Form
    const handleProceedToForm = () => {
        setIsDocUploadOpen(false);
        setIsDynamicFormOpen(true);
    };

    // Transition from Dynamic Form to Rejection Risk Check
    const handleProceedToRiskCheck = (submittedFormData) => {
        setFormData(submittedFormData);
        setIsDynamicFormOpen(false);
        setIsRiskReportOpen(true);
    };

    // Transition from Rejection Risk to Application Preview
    const handleProceedToPreview = (finalRiskReport) => {
        setRiskReport(finalRiskReport);
        setIsRiskReportOpen(false);
        setIsPreviewModalOpen(true);
    };

    // Submission Complete handler -> View in Tracking Portal
    const handleSubmitSuccess = (submissionResult) => {
        setIsPreviewModalOpen(false);
        setActiveTrackingId(submissionResult.tracking_id);
        setCurrentView("tracking");

        // Refresh applications list
        fetch("/api/applications")
            .then((r) => r.json())
            .then((data) => setSubmittedApplications(data.applications || []));
    };

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col text-slate-800">
            {/* Universal Navbar */}
            <Navbar
                currentRole={currentRole}
                onRoleChange={setCurrentRole}
                onOpenVoiceAssistant={() => setIsVoiceAssistantOpen(true)}
                onOpenProfile={() => setIsOnboardingOpen(true)}
                citizenProfile={citizenProfile}
            />

            {/* Main Body */}
            <main className="flex-1">
                {currentRole === "admin" ? (
                    <AdminDashboard onSwitchToCitizen={() => setCurrentRole("citizen")} />
                ) : currentView === "tracking" && activeTrackingId ? (
                    <TrackingPortal
                        trackingId={activeTrackingId}
                        onBackToDashboard={() => setCurrentView("dashboard")}
                    />
                ) : (
                    <CitizenDashboard
                        schemes={schemes}
                        recommendedSchemes={recommendedSchemes}
                        citizenProfile={citizenProfile}
                        onOpenOnboarding={() => setIsOnboardingOpen(true)}
                        onOpenVoiceAssistant={() => setIsVoiceAssistantOpen(true)}
                        onSelectScheme={(scheme) => {
                            setSelectedScheme(scheme);
                            setIsDetailModalOpen(true);
                        }}
                        onApplyScheme={handleApplyScheme}
                        submittedApplications={submittedApplications}
                        onTrackApplication={(tid) => {
                            setActiveTrackingId(tid);
                            setCurrentView("tracking");
                        }}
                        autoShowEligibleTrigger={autoShowEligibleTrigger}
                        activeNarratedSchemeCode={activeNarratedSchemeCode}
                    />
                )}
            </main>

            {/* Footer */}
            <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
                <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-700">YojnaMitraa (योजनामित्रा)</span>
                        <span>•</span>
                        <span>AI-Assisted Citizen Welfare Architecture</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                        Local Prototype • FastAPI • React Vite • OpenCV • Web Speech API
                    </div>
                </div>
            </footer>

            {/* --- WORKFLOW MODALS --- */}

            {/* Module B: Citizen Onboarding */}
            <OnboardingModal
                isOpen={isOnboardingOpen}
                onClose={() => setIsOnboardingOpen(false)}
                onSaveProfile={handleSaveProfile}
                initialProfile={citizenProfile}
            />

            {/* Module C: Scheme Details & Rules */}
            <SchemeDetailModal
                isOpen={isDetailModalOpen}
                onClose={() => setIsDetailModalOpen(false)}
                scheme={selectedScheme}
                onApplyNow={handleApplyScheme}
            />

            {/* Module D: Document Intelligence & OCR */}
            <DocumentUploadModal
                isOpen={isDocUploadOpen}
                onClose={() => setIsDocUploadOpen(false)}
                scheme={selectedScheme}
                citizenProfile={citizenProfile}
                onProceedToForm={handleProceedToForm}
                attachedDocs={attachedDocs}
                setAttachedDocs={setAttachedDocs}
            />

            {/* Module E: Dynamic JSON Form Engine */}
            <DynamicApplicationForm
                isOpen={isDynamicFormOpen}
                onClose={() => setIsDynamicFormOpen(false)}
                scheme={selectedScheme}
                citizenProfile={citizenProfile}
                attachedDocs={attachedDocs}
                onProceedToRiskCheck={handleProceedToRiskCheck}
            />

            {/* Module F: Rejection-Risk Checker */}
            <RejectionRiskReport
                isOpen={isRiskReportOpen}
                onClose={() => setIsRiskReportOpen(false)}
                scheme={selectedScheme}
                citizenProfile={citizenProfile}
                formData={formData}
                attachedDocs={attachedDocs}
                onProceedToPreview={handleProceedToPreview}
                onBackToDocs={() => {
                    setIsRiskReportOpen(false);
                    setIsDocUploadOpen(true);
                }}
                onBackToForm={() => {
                    setIsRiskReportOpen(false);
                    setIsDynamicFormOpen(true);
                }}
            />

            {/* Module H: Application Preview & Mock Submit */}
            <ApplicationPreviewModal
                isOpen={isPreviewModalOpen}
                onClose={() => setIsPreviewModalOpen(false)}
                scheme={selectedScheme}
                citizenProfile={citizenProfile}
                formData={formData}
                attachedDocs={attachedDocs}
                riskReport={riskReport}
                onSubmitSuccess={handleSubmitSuccess}
            />

            {/* Module G: Hindi Voice Assistant */}
            <HindiVoiceAssistant
                isOpen={isVoiceAssistantOpen}
                onClose={() => setIsVoiceAssistantOpen(false)}
                citizenProfile={citizenProfile}
                schemes={schemes}
                onUpdateProfile={(updates) => {
                    setCitizenProfile((prev) => {
                        const next = { ...prev, ...updates };
                        return next;
                    });
                }}
                onFindSchemes={(finalProfile) => {
                    const target = finalProfile || citizenProfile;
                    handleSaveProfile(target);
                    setAutoShowEligibleTrigger((c) => c + 1);
                }}
                onSelectScheme={(scheme) => {
                    setIsVoiceAssistantOpen(false);
                    setSelectedScheme(scheme);
                    setIsDetailModalOpen(true);
                }}
            />
            {/* Floating Voice Narration Bar when modal is closed while schemes are still being read */}
            {!isVoiceAssistantOpen && activeNarratedScheme && (
                <div className="fixed bottom-4 right-4 z-40 max-w-sm w-[calc(100%-2rem)] bg-slate-900 text-white rounded-2xl shadow-2xl border border-teal-500/40 p-3.5 flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-4 duration-200">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-teal-600/40 border border-teal-400/50 flex items-center justify-center shrink-0 animate-pulse">
                            <Volume2 className="w-4 h-4 text-teal-300" />
                        </div>
                        <div className="min-w-0">
                            <div className="text-[10px] font-bold text-teal-300 uppercase tracking-wider">
                                {lang === "hi"
                                    ? `योजना पढ़ रहा हूँ (${narrationIndex + 1}/${narrationSchemes.length})`
                                    : `Reading Scheme (${narrationIndex + 1}/${narrationSchemes.length})`}
                            </div>
                            <div className="text-xs font-semibold text-white truncate">
                                {lang === "hi"
                                    ? (activeNarratedScheme.scheme_name_hi || activeNarratedScheme.name_hi)
                                    : (activeNarratedScheme.scheme_name_en || activeNarratedScheme.name_en)}
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                        <button
                            type="button"
                            onClick={() => {
                                const prev = Math.max(0, narrationIndex - 1);
                                startSchemeNarration(narrationSchemes, null, prev);
                            }}
                            disabled={narrationIndex === 0}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-teal-200 disabled:opacity-35"
                            title={lang === "hi" ? "पिछली योजना" : "Previous"}
                        >
                            <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                const next = narrationIndex + 1;
                                if (next < narrationSchemes.length) {
                                    startSchemeNarration(narrationSchemes, null, next);
                                }
                            }}
                            disabled={narrationIndex >= narrationSchemes.length - 1}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-teal-200 disabled:opacity-35"
                            title={lang === "hi" ? "अगली योजना" : "Next"}
                        >
                            <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsVoiceAssistantOpen(true)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-teal-200"
                            title={lang === "hi" ? "सहायक खोलें" : "Open Assistant"}
                        >
                            <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => stopSchemeNarration(false)}
                            className="p-1.5 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-white"
                            title={lang === "hi" ? "रोकें" : "Stop"}
                        >
                            <Square className="w-3.5 h-3.5 fill-current" />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function App() {
    return (
        <LanguageProvider>
            <MainApp />
        </LanguageProvider>
    );
}
