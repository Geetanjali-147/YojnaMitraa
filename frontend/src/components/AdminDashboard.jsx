import React, { useState, useEffect } from "react";
import { useLanguage } from "../context/LanguageContext";
import {
  ShieldCheck, PlusCircle, FileText, CheckCircle2, AlertTriangle,
  Building2, Users, Database, Code, RefreshCw, Eye, Edit3
} from "lucide-react";

export default function AdminDashboard({ onSwitchToCitizen }) {
  const { lang, t } = useLanguage();

  const [activeTab, setActiveTab] = useState("schemes"); // schemes, applications, risk_analytics, json_editor
  const [schemes, setSchemes] = useState([]);
  const [applications, setApplications] = useState([]);
  const [selectedSchemeForJson, setSelectedSchemeForJson] = useState(null);
  const [jsonContent, setJsonContent] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState("");

  const loadData = () => {
    setIsLoading(true);
    Promise.all([
      fetch("/api/schemes").then((r) => r.json()),
      fetch("/api/applications").then((r) => r.json())
    ])
      .then(([schemesRes, appsRes]) => {
        setSchemes(schemesRes.schemes || []);
        setApplications(appsRes.applications || []);
        if (schemesRes.schemes?.length > 0 && !selectedSchemeForJson) {
          setSelectedSchemeForJson(schemesRes.schemes[0]);
          setJsonContent(JSON.stringify(schemesRes.schemes[0].form_schema, null, 2));
        }
      })
      .catch((err) => console.error("Error loading admin data:", err))
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSelectSchemeForJson = (sc) => {
    setSelectedSchemeForJson(sc);
    setJsonContent(JSON.stringify(sc.form_schema, null, 2));
  };

  const handleSaveJsonSchema = async () => {
    try {
      const parsed = JSON.parse(jsonContent);
      const updatedScheme = {
        ...selectedSchemeForJson,
        form_schema: parsed
      };

      const res = await fetch("/api/schemes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedScheme)
      });

      if (!res.ok) throw new Error("Save failed");
      setSaveStatus("JSON Form Schema updated successfully!");
      setTimeout(() => setSaveStatus(""), 3000);
      loadData();
    } catch (err) {
      alert("Invalid JSON format. Please verify syntax.");
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Admin Header */}
      <div className="bg-slate-900 text-white p-6 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg border border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30">
              Module I • Administration
            </span>
            <span className="text-xs text-slate-400">Role: Central Welfare Nodal Administrator</span>
          </div>
          <h1 className="text-2xl font-black text-white">{t("adminTitle")}</h1>
          <p className="text-xs text-slate-400 mt-1">
            {lang === "hi"
              ? "योजना नियम, डायनेमिक जेसन फ़ॉर्म स्कीमा, नागरिक आवेदन एवं निरस्तीकरण जोखिम ऑडिट का प्रबंधन।"
              : "Manage welfare scheme conditions, dynamic JSON form schemas, and citizen applications."}
          </p>
        </div>

        <button
          onClick={onSwitchToCitizen}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-600 hover:bg-teal-500 text-white self-start sm:self-auto transition-colors"
        >
          {lang === "hi" ? "← नागरिक दृश्य में लौटें" : "← Switch to Citizen View"}
        </button>
      </div>

      {/* Admin Nav Tabs */}
      <div className="flex border-b border-slate-200 gap-6 text-xs font-bold text-slate-500 overflow-x-auto">
        <button
          onClick={() => setActiveTab("schemes")}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-all ${
            activeTab === "schemes" ? "border-teal-600 text-teal-800" : "border-transparent hover:text-slate-800"
          }`}
        >
          <Database className="w-4 h-4" />
          <span>{t("adminSchemesTab")} ({schemes.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("applications")}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-all ${
            activeTab === "applications" ? "border-teal-600 text-teal-800" : "border-transparent hover:text-slate-800"
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>{t("adminApplicationsTab")} ({applications.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("json_editor")}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-all ${
            activeTab === "json_editor" ? "border-teal-600 text-teal-800" : "border-transparent hover:text-slate-800"
          }`}
        >
          <Code className="w-4 h-4" />
          <span>{lang === "hi" ? "डायनेमिक फ़ॉर्म जेसन संपादक" : "Form JSON Schema Editor"}</span>
        </button>

        <button
          onClick={() => setActiveTab("risk_analytics")}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-all ${
            activeTab === "risk_analytics" ? "border-teal-600 text-teal-800" : "border-transparent hover:text-slate-800"
          }`}
        >
          <AlertTriangle className="w-4 h-4" />
          <span>{t("adminRiskAnalyticsTab")}</span>
        </button>
      </div>

      {/* TAB 1: Schemes Catalog */}
      {activeTab === "schemes" && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-bold text-slate-800">
              {lang === "hi" ? "कॉन्फ़िगर की गई सरकारी योजनाएं" : "Configured Government Schemes"}
            </h3>
            <button
              onClick={() => alert("Add Scheme Form: Use JSON Editor or API to inject custom rules.")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 shadow-2xs"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>{t("addSchemeBtn")}</span>
            </button>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase">
                  <tr>
                    <th className="p-3.5">Code</th>
                    <th className="p-3.5">Scheme Name</th>
                    <th className="p-3.5">Department</th>
                    <th className="p-3.5">Category</th>
                    <th className="p-3.5">Rules Weight</th>
                    <th className="p-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-700">
                  {schemes.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3.5 font-mono font-bold text-teal-800">{s.code}</td>
                      <td className="p-3.5 font-semibold text-slate-900">{lang === "hi" ? s.name_hi : s.name_en}</td>
                      <td className="p-3.5 text-slate-500">{lang === "hi" ? s.department_hi : s.department_en}</td>
                      <td className="p-3.5">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border">
                          {s.category}
                        </span>
                      </td>
                      <td className="p-3.5 text-slate-600">
                        {s.rules?.conditions?.length || 0} conditions
                      </td>
                      <td className="p-3.5">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-medium">
                          Active
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Submitted Applications */}
      {activeTab === "applications" && (
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-800">
            {lang === "hi" ? "नागरिकों द्वारा प्राप्त आवेदन (मॉक पोर्टल डेटाबेस)" : "Received Citizen Applications (Simulated DB)"}
          </h3>

          {applications.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-xl border border-slate-200 text-slate-500 text-xs">
              {lang === "hi" ? "कोई आवेदन प्राप्त नहीं हुआ है। नागरिक पोर्टल से आवेदन जमा करें।" : "No applications submitted yet. Complete an application from citizen view."}
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase">
                    <tr>
                      <th className="p-3.5">Tracking ID</th>
                      <th className="p-3.5">Applicant Name</th>
                      <th className="p-3.5">Scheme</th>
                      <th className="p-3.5">Date</th>
                      <th className="p-3.5">Attached Docs</th>
                      <th className="p-3.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-slate-700">
                    {applications.map((app) => (
                      <tr key={app.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-3.5 font-mono font-bold text-teal-800">{app.tracking_id}</td>
                        <td className="p-3.5 font-semibold text-slate-900">{app.applicant_name}</td>
                        <td className="p-3.5 text-slate-600 font-medium">{app.scheme_code}</td>
                        <td className="p-3.5 text-slate-500 font-mono text-[11px]">{app.submission_date}</td>
                        <td className="p-3.5">{app.attached_docs?.length || 0} items</td>
                        <td className="p-3.5">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold uppercase text-[10px]">
                            {app.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Dynamic JSON Form Schema Editor */}
      {activeTab === "json_editor" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                {lang === "hi" ? "डायनेमिक जेसन फ़ॉर्म स्कीमा संपादक (Module E)" : "Dynamic Form JSON Schema Editor (Module E)"}
              </h3>
              <p className="text-xs text-slate-500">
                {lang === "hi"
                  ? "फ्रंटएंड कोड को बदले बिना किसी भी योजना का फ़ॉर्म कॉन्फ़िगर करें।"
                  : "Modify fields, sections, validation patterns, and mapping rules on the fly."}
              </p>
            </div>

            {/* Scheme Picker for JSON */}
            <div className="flex items-center gap-2">
              <select
                value={selectedSchemeForJson?.code || ""}
                onChange={(e) => {
                  const sc = schemes.find((s) => s.code === e.target.value);
                  if (sc) handleSelectSchemeForJson(sc);
                }}
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-semibold text-slate-800"
              >
                {schemes.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} - {s.name_en}
                  </option>
                ))}
              </select>

              <button
                onClick={handleSaveJsonSchema}
                className="px-4 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-semibold text-xs shadow-2xs transition-colors"
              >
                {lang === "hi" ? "स्कीमा सेव करें" : "Save Schema"}
              </button>
            </div>
          </div>

          {saveStatus && (
            <div className="p-3 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-semibold border border-emerald-300">
              ✓ {saveStatus}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Left: JSON Editor */}
            <div className="p-3 bg-slate-900 rounded-xl border border-slate-800">
              <span className="text-[10px] text-teal-400 font-bold uppercase tracking-wider block mb-2 font-mono">
                form_schema.json (Live Editable)
              </span>
              <textarea
                value={jsonContent}
                onChange={(e) => setJsonContent(e.target.value)}
                rows={18}
                className="w-full bg-slate-950 text-emerald-300 font-mono text-xs p-3 rounded-lg border border-slate-800 focus:outline-hidden focus:ring-1 focus:ring-teal-500"
              />
            </div>

            {/* Right: Live Preview of JSON schema */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-3 max-h-[460px] overflow-y-auto">
              <span className="font-bold text-slate-700 block uppercase tracking-wider text-[11px]">
                Live Dynamic Form Representation
              </span>
              {selectedSchemeForJson?.form_schema?.sections?.map((sec, idx) => (
                <div key={idx} className="p-3 bg-white rounded-lg border border-slate-200 space-y-2">
                  <strong className="text-teal-900 text-xs block">{sec.title}</strong>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    {sec.fields?.map((f) => (
                      <div key={f.name} className="p-1.5 rounded bg-slate-50 border border-slate-200">
                        <span className="text-slate-500">{f.label}</span>
                        <div className="font-mono text-slate-800 text-[10px]">
                          type: {f.type} {f.required && "• required"}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Rejection Risk Analytics */}
      {activeTab === "risk_analytics" && (
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-800">
            {lang === "hi" ? "निरस्तीकरण जोखिम विश्लेषण (Module F Analytics)" : "Pre-Submission Rejection-Risk Analytics"}
          </h3>
          <p className="text-xs text-slate-500">
            {lang === "hi"
              ? "दस्तावेज़ों और आवेदनों में सबसे सामान्य त्रुटियां जिनका पता योजनामित्रा इंजन ने लगाया।"
              : "Common rejection triggers identified before government submission."}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-2">
              <span className="text-xs text-slate-500 font-medium">Blurry Document Scans</span>
              <div className="text-2xl font-black text-rose-600">38%</div>
              <p className="text-[11px] text-slate-500">Laplacian sharpness score &lt; 75 variance threshold.</p>
            </div>
            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-2">
              <span className="text-xs text-slate-500 font-medium">Applicant Name Spelling Mismatch</span>
              <div className="text-2xl font-black text-amber-600">27%</div>
              <p className="text-[11px] text-slate-500">Fuzzy string similarity below 70% between profile & certificate.</p>
            </div>
            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-2">
              <span className="text-xs text-slate-500 font-medium">Missing Land Record / RoR</span>
              <div className="text-2xl font-black text-teal-700">22%</div>
              <p className="text-[11px] text-slate-500">Khasra/Khatauni mandatory attachment omitted.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
