import React from 'react';
import { Link } from 'react-router-dom';
import {
  FileHeart,
  ScanLine,
  QrCode,
  Ambulance,
  Radio,
  Stethoscope,
  ShieldCheck,
  BellRing,
  Calendar,
  Pill,
  MapPin,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  FileText,
} from 'lucide-react';

export default function EcosystemSection() {
  return (
    <section
      id="ecosystem"
      className="scroll-mt-16 py-12 sm:py-16 bg-[#F8FAFC] border-t border-slate-200/70"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-14">
        {/* Section Header */}
        <div className="max-w-3xl space-y-3">
          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-trust-700 bg-trust-50 px-3 py-1 rounded-full border border-trust-200/70">
            Connected Healthcare Ecosystem
          </span>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-navy-900 tracking-tight leading-tight">
            Six integrated pillars working together — from everyday care to emergency response.
          </h2>
          <p className="text-sm sm:text-base md:text-lg text-slate-600 leading-relaxed">
            MediVault, PranSetu, and AyuRaksha share a single clinical foundation so medical records, physician consultations, emergency identification, ambulance dispatch, and community health awareness stay connected.
          </p>
        </div>

        {/* Row 1: A. MediVault + B. AI Medical Intelligence */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* A. MediVault – Digital Health Records */}
          <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-soft-md hover:shadow-soft-lg transition-shadow flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-trust-50 text-trust-600 border border-trust-100 flex items-center justify-center shrink-0">
                    <FileHeart className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-trust-600">
                      Core Health Vault
                    </span>
                    <h3 className="text-xl font-extrabold text-navy-900">
                      MediVault — Digital Health Records
                    </h3>
                  </div>
                </div>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">
                Maintain a structured, patient-controlled medical vault where lab reports, prescriptions, and clinical documents stay organized and ready whenever care is needed.
              </p>

              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm text-slate-700 font-medium">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-trust-600 shrink-0" />
                  <span>Secure digital medical records</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-trust-600 shrink-0" />
                  <span>Chronological medical timeline</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-trust-600 shrink-0" />
                  <span>Prescriptions &amp; diagnostic reports</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-trust-600 shrink-0" />
                  <span>Patient-controlled record sharing</span>
                </li>
              </ul>
            </div>

            {/* Clean Record Stack Visual */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <span>Vault Record Organization</span>
                <span className="text-trust-600">Patient Controlled</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="bg-white p-3 rounded-xl border border-slate-200/80">
                  <FileText className="w-4 h-4 text-trust-600 mb-1.5" />
                  <p className="text-xs font-bold text-navy-900">Lab Reports</p>
                  <p className="text-[11px] text-slate-500">Categorized PDFs &amp; summaries</p>
                </div>
                <div className="bg-white p-3 rounded-xl border border-slate-200/80">
                  <Pill className="w-4 h-4 text-mint-600 mb-1.5" />
                  <p className="text-xs font-bold text-navy-900">Prescriptions</p>
                  <p className="text-[11px] text-slate-500">Dosage &amp; active schedules</p>
                </div>
                <div className="bg-white p-3 rounded-xl border border-slate-200/80">
                  <ShieldCheck className="w-4 h-4 text-navy-700 mb-1.5" />
                  <p className="text-xs font-bold text-navy-900">Access Control</p>
                  <p className="text-[11px] text-slate-500">Share on your terms</p>
                </div>
              </div>
            </div>
          </div>

          {/* B. AI-Powered Medical Intelligence */}
          <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-soft-md hover:shadow-soft-lg transition-shadow flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-sky-50 text-sky-700 border border-sky-100 flex items-center justify-center shrink-0">
                  <ScanLine className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
                    Clinical Decision Support
                  </span>
                  <h3 className="text-xl font-extrabold text-navy-900">
                    AI-Powered Medical Intelligence
                  </h3>
                </div>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">
                Upload medical scans and reports for AI-assisted X-ray analysis, structured report synthesis, and automated doctor notification when critical findings are flagged.
              </p>

              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm text-slate-700 font-medium">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>Medical scan &amp; X-ray uploads</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>Automated clinical report drafts</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>Critical finding triage alerts</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>Doctor notification &amp; guidance</span>
                </li>
              </ul>
            </div>

            {/* AI Scan Triage Preview + Disclaimer */}
            <div className="space-y-3">
              <div className="rounded-2xl bg-navy-900 text-white p-4 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-slate-300 uppercase tracking-wider">
                    Scan Triage Workflow (Illustrative)
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-semibold border border-amber-500/30">
                    Physician Review Linked
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 text-xs bg-slate-800/70 rounded-xl p-2.5 border border-slate-700/70">
                  <div className="flex items-center gap-2">
                    <ScanLine className="w-4 h-4 text-sky-400 shrink-0" />
                    <span className="font-semibold text-slate-100">
                      Radiograph Upload &rarr; AI Screening Summary
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-mint-400 flex items-center gap-1 shrink-0">
                    <BellRing className="w-3.5 h-3.5" /> Doctor Notified
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-xl bg-amber-50/80 border border-amber-200/80 px-3.5 py-2.5 text-[11px] text-amber-900">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Clinical Notice:</strong> AI-assisted scan analysis and preliminary health guidance support healthcare professionals and do not replace formal medical diagnosis.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Row 2: C. PranSetu + F. Doctor-Patient Connectivity */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* C. PranSetu – Emergency Identity Network */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-soft-md hover:shadow-soft-lg transition-shadow grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-7 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 border border-rose-100 flex items-center justify-center shrink-0">
                  <QrCode className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600">
                    Emergency Identity Network
                  </span>
                  <h3 className="text-xl font-extrabold text-navy-900">
                    PranSetu — Emergency QR Pass
                  </h3>
                </div>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">
                When a patient is unconscious or unable to communicate during a medical emergency, responders can scan their PranSetu QR code to immediately view authorized, life-critical health details.
              </p>

              <ul className="space-y-2 text-xs sm:text-sm text-slate-700 font-medium">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>Unique, regeneratable emergency QR token</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>Blood group, allergies, active medications &amp; conditions</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>One-tap emergency contact calling &amp; document support</span>
                </li>
              </ul>

              <div className="pt-1">
                <Link
                  to="/shared-portal"
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-rose-600 hover:text-rose-700 transition-colors"
                >
                  <span>Open Emergency QR Scanner Portal</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* Illustrative PranSetu Card Preview */}
            <div className="md:col-span-5">
              <div className="rounded-2xl border-2 border-rose-200 bg-gradient-to-b from-rose-50/70 to-white p-4 space-y-3 shadow-soft-sm">
                <div className="flex items-center justify-between border-b border-rose-100 pb-2.5">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-rose-600">
                      PranSetu Emergency ID
                    </p>
                    <p className="text-xs font-bold text-navy-900">Sample Responder View</p>
                  </div>
                  <div className="w-9 h-9 rounded-lg bg-white border border-rose-200 flex items-center justify-center">
                    <QrCode className="w-5 h-5 text-navy-900" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="bg-white rounded-lg p-2 border border-slate-200/80">
                    <span className="text-slate-400 block text-[10px]">Blood Group</span>
                    <span className="font-extrabold text-rose-700">O+ (Sample)</span>
                  </div>
                  <div className="bg-white rounded-lg p-2 border border-slate-200/80">
                    <span className="text-slate-400 block text-[10px]">Allergies</span>
                    <span className="font-bold text-navy-900">Penicillin</span>
                  </div>
                </div>
                <div className="bg-white rounded-lg p-2 border border-slate-200/80 text-[11px]">
                  <span className="text-slate-400 block text-[10px]">Controlled Access</span>
                  <span className="font-semibold text-slate-700">
                    Revocable anytime from patient vault
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* F. Doctor–Patient Connectivity */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-soft-md hover:shadow-soft-lg transition-shadow flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-mint-50 text-mint-700 border border-mint-100 flex items-center justify-center shrink-0">
                  <Stethoscope className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-mint-700">
                    Connected Clinical Care
                  </span>
                  <h3 className="text-xl font-extrabold text-navy-900">
                    Doctor–Patient Connectivity
                  </h3>
                </div>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">
                Bridge consultations and ongoing follow-ups with verified doctors — complete with appointment scheduling, permissioned medical history access, and digital prescriptions.
              </p>

              <div className="grid grid-cols-2 gap-2.5 text-xs text-slate-700 font-medium">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-mint-600 shrink-0" />
                  <span>Appointment scheduling</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center gap-2">
                  <Stethoscope className="w-4 h-4 text-trust-600 shrink-0" />
                  <span>Doctor discovery</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center gap-2">
                  <Pill className="w-4 h-4 text-mint-600 shrink-0" />
                  <span>Digital prescriptions</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-trust-600 shrink-0" />
                  <span>Permissioned history</span>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500 font-medium">
                Verified physician onboarding &amp; follow-up chat
              </span>
              <Link
                to="/auth?role=doctor"
                className="font-bold text-mint-700 hover:text-mint-800 inline-flex items-center gap-1"
              >
                <span>Doctor Sign In</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Row 3: D. AyuRaksha Emergency Ambulance Network + E. AyuRaksha Jagruti */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* D. AyuRaksha – Emergency Ambulance Network */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-soft-md hover:shadow-soft-lg transition-shadow space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-red-50 text-red-600 border border-red-100 flex items-center justify-center shrink-0">
                  <Ambulance className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-red-600">
                    Emergency Dispatch Network
                  </span>
                  <h3 className="text-xl font-extrabold text-navy-900">
                    AyuRaksha — Emergency Ambulance Network
                  </h3>
                </div>
              </div>
              <a
                href="#ayuraksha"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-red-600 hover:text-red-700 bg-red-50 px-3 py-1.5 rounded-xl border border-red-100 self-start sm:self-auto"
              >
                <span>View SOS Experience</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">
              Coordinates emergency SOS requests across nearby ambulance providers and assigned drivers — unifying dispatch acceptance, live vehicle location sharing, and patient-to-hospital status updates.
            </p>

            {/* Map-inspired illustrative network card */}
            <div className="rounded-2xl bg-navy-900 text-white p-4 sm:p-5 border border-slate-800 relative overflow-hidden">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Dispatch Coordination Topology
                </span>
                <span className="text-[10px] font-semibold text-slate-400 bg-slate-800 px-2 py-0.5 rounded-full">
                  Illustrative Map Diagram
                </span>
              </div>

              <svg
                viewBox="0 0 520 140"
                className="w-full h-auto"
                role="img"
                aria-label="Illustrative diagram showing SOS request connecting patient, ambulance provider, driver, and hospital"
              >
                {/* Grid backdrop */}
                <path
                  d="M 0 35 H 520 M 0 70 H 520 M 0 105 H 520 M 130 0 V 140 M 260 0 V 140 M 390 0 V 140"
                  stroke="#1E293B"
                  strokeWidth="1"
                />
                {/* Route curve */}
                <path
                  d="M 65 95 C 140 95, 175 40, 260 45 C 345 50, 385 92, 455 85"
                  fill="none"
                  stroke="#EF4444"
                  strokeWidth="3"
                  strokeDasharray="6 5"
                  className="animate-dash-flow"
                />
                {/* Nodes */}
                <g transform="translate(65, 95)">
                  <circle r="11" fill="#DC2626" opacity="0.25" />
                  <circle r="6" fill="#EF4444" />
                  <text x="-28" y="-14" fontSize="10" fontWeight="700" fill="#FCA5A5">
                    SOS Request
                  </text>
                </g>
                <g transform="translate(260, 45)">
                  <rect x="-46" y="-16" width="92" height="30" rx="8" fill="#1E293B" stroke="#38BDF8" strokeWidth="1.2" />
                  <text x="-35" y="3" fontSize="10" fontWeight="700" fill="#E0F2FE">
                    Driver Assigned
                  </text>
                </g>
                <g transform="translate(455, 85)">
                  <circle r="10" fill="#10B981" opacity="0.22" />
                  <circle r="6" fill="#10B981" />
                  <text x="-38" y="-14" fontSize="10" fontWeight="700" fill="#6EE7B7">
                    Hospital Care
                  </text>
                </g>
              </svg>

              <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-slate-300">
                <div className="bg-slate-800/70 rounded-lg px-2.5 py-1.5 border border-slate-700/60">
                  SOS Discovery
                </div>
                <div className="bg-slate-800/70 rounded-lg px-2.5 py-1.5 border border-slate-700/60">
                  Provider Fleet
                </div>
                <div className="bg-slate-800/70 rounded-lg px-2.5 py-1.5 border border-slate-700/60">
                  Driver Live GPS
                </div>
                <div className="bg-slate-800/70 rounded-lg px-2.5 py-1.5 border border-slate-700/60">
                  Trip Status Sync
                </div>
              </div>
            </div>
          </div>

          {/* E. AyuRaksha Jagruti – Community Health Awareness */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-soft-md hover:shadow-soft-lg transition-shadow flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-700 border border-amber-100 flex items-center justify-center shrink-0">
                  <Radio className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                    Community Health Intelligence
                  </span>
                  <h3 className="text-xl font-extrabold text-navy-900">
                    AyuRaksha Jagruti
                  </h3>
                </div>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">
                Monitors recurring symptom patterns at an aggregated regional zone level to issue area-level health alerts and preventive guidance without exposing individual identities.
              </p>
            </div>

            {/* Illustrative H3 Area Map */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200/90 p-4 space-y-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-navy-900 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-amber-600" />
                  <span>Approximate Area Zones</span>
                </span>
                <span className="text-[10px] font-semibold text-slate-500 bg-white px-2 py-0.5 rounded-full border border-slate-200">
                  Illustrative Preview
                </span>
              </div>

              <svg
                viewBox="0 0 320 115"
                className="w-full h-auto rounded-xl bg-white border border-slate-200/70"
                role="img"
                aria-label="Illustrative community health area zones map showing approximate regional clusters without individual locations"
              >
                {/* Coarsened Hexagonal Region Zones */}
                <polygon
                  points="75,20 105,20 120,45 105,70 75,70 60,45"
                  fill="#FEF3C7"
                  stroke="#F59E0B"
                  strokeWidth="1.5"
                />
                <polygon
                  points="125,48 155,48 170,73 155,98 125,98 110,73"
                  fill="#FEE2E2"
                  stroke="#EF4444"
                  strokeWidth="1.5"
                />
                <polygon
                  points="175,20 205,20 220,45 205,70 175,70 160,45"
                  fill="#DCFCE7"
                  stroke="#10B981"
                  strokeWidth="1.5"
                />
                <polygon
                  points="225,48 255,48 270,73 255,98 225,98 210,73"
                  fill="#E0F2FE"
                  stroke="#0284C7"
                  strokeWidth="1.2"
                />
                <text x="72" y="49" fontSize="9" fontWeight="700" fill="#92400E">
                  Zone A
                </text>
                <text x="122" y="76" fontSize="9" fontWeight="700" fill="#991B1B">
                  Advisory
                </text>
                <text x="173" y="49" fontSize="9" fontWeight="700" fill="#065F46">
                  Normal
                </text>
              </svg>

              <p className="text-[11px] text-slate-500 leading-snug">
                Aggregated area-level zones with minimum reporting thresholds and delayed publication — individual patient locations are never displayed.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
