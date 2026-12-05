import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  UserPlus,
  FolderLock,
  ScanLine,
  Stethoscope,
  QrCode,
  Siren,
  Ambulance,
  Navigation,
  ShieldCheck,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

interface JourneyStep {
  step: number;
  phase: 'vault' | 'clinical' | 'emergency';
  phaseLabel: string;
  title: string;
  shortTitle: string;
  description: string;
  actors: string;
  outcome: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
  badgeClass: string;
}

const JOURNEY_STEPS: JourneyStep[] = [
  {
    step: 1,
    phase: 'vault',
    phaseLabel: 'Vault Setup',
    title: 'Patient registers on MediVault',
    shortTitle: 'Register',
    description:
      'Create a role-authenticated MediVault account with essential profile details including blood group, known allergies, and emergency contacts.',
    actors: 'Patient',
    outcome: 'Authenticated personal health workspace ready',
    icon: UserPlus,
    accentClass: 'text-trust-600 bg-trust-50 border-trust-200',
    badgeClass: 'bg-trust-600 text-white',
  },
  {
    step: 2,
    phase: 'vault',
    phaseLabel: 'Vault Setup',
    title: 'Patient securely maintains medical records',
    shortTitle: 'Maintain Records',
    description:
      'Upload lab reports, discharge summaries, and prescriptions into a structured timeline under patient-controlled sharing permissions.',
    actors: 'Patient',
    outcome: 'Unified longitudinal medical history',
    icon: FolderLock,
    accentClass: 'text-trust-600 bg-trust-50 border-trust-200',
    badgeClass: 'bg-trust-600 text-white',
  },
  {
    step: 3,
    phase: 'clinical',
    phaseLabel: 'Clinical AI & Care',
    title: 'Patient uploads medical scans for AI-assisted analysis',
    shortTitle: 'AI Scan Review',
    description:
      'Upload chest X-rays or clinical documents to receive preliminary AI screening insights and automated triage prioritization.',
    actors: 'Patient + Clinical AI',
    outcome: 'Critical findings flagged for physician attention',
    icon: ScanLine,
    accentClass: 'text-sky-700 bg-sky-50 border-sky-200',
    badgeClass: 'bg-sky-600 text-white',
  },
  {
    step: 4,
    phase: 'clinical',
    phaseLabel: 'Clinical AI & Care',
    title: 'Doctor reviews reports and provides medical guidance',
    shortTitle: 'Doctor Guidance',
    description:
      'Verified doctors review shared reports, consult with the patient, issue digital prescriptions, and schedule follow-ups.',
    actors: 'Verified Doctor + Patient',
    outcome: 'Doctor-verified clinical care & prescriptions',
    icon: Stethoscope,
    accentClass: 'text-mint-700 bg-mint-50 border-mint-200',
    badgeClass: 'bg-mint-600 text-white',
  },
  {
    step: 5,
    phase: 'clinical',
    phaseLabel: 'Emergency Readiness',
    title: 'Patient generates a PranSetu emergency QR',
    shortTitle: 'PranSetu QR',
    description:
      'Generate or regenerate a personal PranSetu emergency token QR pass linked to blood group, allergies, critical conditions, and contacts.',
    actors: 'Patient',
    outcome: 'Printable & digital emergency identity pass',
    icon: QrCode,
    accentClass: 'text-amber-700 bg-amber-50 border-amber-200',
    badgeClass: 'bg-amber-600 text-white',
  },
  {
    step: 6,
    phase: 'emergency',
    phaseLabel: 'Emergency Response',
    title: 'Patient or authorised responder initiates an SOS',
    shortTitle: 'Trigger SOS',
    description:
      'During an urgent medical event, trigger an AyuRaksha SOS request with pickup location and emergency context.',
    actors: 'Patient / Responder',
    outcome: 'SOS alert broadcast to nearby providers',
    icon: Siren,
    accentClass: 'text-rose-700 bg-rose-50 border-rose-200',
    badgeClass: 'bg-rose-600 text-white',
  },
  {
    step: 7,
    phase: 'emergency',
    phaseLabel: 'Emergency Response',
    title: 'AyuRaksha coordinates ambulance availability and assignment',
    shortTitle: 'Fleet Dispatch',
    description:
      'Ambulance providers review the active SOS alert, verify available fleet units, and assign an on-duty ambulance driver.',
    actors: 'Ambulance Provider',
    outcome: 'Confirmed ambulance & driver assignment',
    icon: Ambulance,
    accentClass: 'text-rose-700 bg-rose-50 border-rose-200',
    badgeClass: 'bg-rose-600 text-white',
  },
  {
    step: 8,
    phase: 'emergency',
    phaseLabel: 'Emergency Response',
    title: 'Ambulance driver receives request and shares live location',
    shortTitle: 'Live Tracking',
    description:
      'The assigned driver accepts the trip, updates status milestones (En Route, Arrived, Picked Up), and streams live GPS coordinates.',
    actors: 'Ambulance Driver + Patient/Family',
    outcome: 'Real-time dispatch visibility & route progress',
    icon: Navigation,
    accentClass: 'text-rose-700 bg-rose-50 border-rose-200',
    badgeClass: 'bg-rose-600 text-white',
  },
  {
    step: 9,
    phase: 'emergency',
    phaseLabel: 'Emergency Response',
    title: 'Emergency responders access relevant info through authorised mechanisms',
    shortTitle: 'Authorised Access',
    description:
      'First responders and ER teams scan the PranSetu QR or verify an authorised token in the Emergency Portal to act rapidly and safely.',
    actors: 'First Responders + ER Clinicians',
    outcome: 'Informed, rapid emergency handoff',
    icon: ShieldCheck,
    accentClass: 'text-navy-800 bg-slate-100 border-slate-300',
    badgeClass: 'bg-navy-900 text-white',
  },
];

export default function WorkflowSection() {
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const current = JOURNEY_STEPS[activeStepIndex];
  const CurrentIcon = current.icon;

  return (
    <section
      id="workflow"
      className="scroll-mt-16 py-8 sm:py-10 lg:py-8 lg:min-h-[calc(100vh-4rem)] lg:flex lg:items-center bg-white border-t border-slate-200/70"
    >
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 space-y-5 sm:space-y-6">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-trust-700 bg-trust-50 px-3 py-1 rounded-full border border-trust-200/70">
              How the Ecosystem Works
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-navy-900 tracking-tight leading-tight">
              From preventive medical vault to coordinated emergency handoff.
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Follow the connected nine-stage journey across MediVault, Clinical AI, PranSetu, and AyuRaksha. Select any node below to inspect how each stage hands off to the next.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start lg:self-auto">
            <button
              type="button"
              onClick={() =>
                setActiveStepIndex((prev) => (prev > 0 ? prev - 1 : JOURNEY_STEPS.length - 1))
              }
              aria-label="Previous journey step"
              className="p-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition shadow-soft-sm"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-bold text-slate-600 px-2 tabular-nums">
              Step {current.step} of {JOURNEY_STEPS.length}
            </span>
            <button
              type="button"
              onClick={() =>
                setActiveStepIndex((prev) => (prev < JOURNEY_STEPS.length - 1 ? prev + 1 : 0))
              }
              aria-label="Next journey step"
              className="p-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition shadow-soft-sm"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Interactive Connected Pipeline */}
        <div className="bg-slate-50/80 border border-slate-200/90 rounded-3xl p-4 sm:p-6 shadow-soft-lg space-y-5">
          {/* Phase Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/80">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-trust-50 text-trust-700 border border-trust-200">
                <span className="w-2 h-2 rounded-full bg-trust-600" />
                Steps 1–2: MediVault Setup
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-mint-50 text-mint-700 border border-mint-200">
                <span className="w-2 h-2 rounded-full bg-mint-600" />
                Steps 3–5: AI, Doctor Care &amp; PranSetu QR
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                <span className="w-2 h-2 rounded-full bg-rose-600" />
                Steps 6–9: AyuRaksha SOS &amp; Response
              </span>
            </div>
          </div>

          {/* Connected Step Nodes Track (Desktop horizontal grid + animated connector lines) */}
          <div className="relative">
            {/* Animated horizontal flow line on large screens */}
            <div
              aria-hidden="true"
              className="hidden lg:block absolute top-7 left-6 right-6 h-0.5 bg-slate-200 overflow-hidden"
            >
              <div
                className="h-full bg-gradient-to-r from-trust-600 via-mint-500 to-rose-600 transition-all duration-500"
                style={{ width: `${(activeStepIndex / (JOURNEY_STEPS.length - 1)) * 100}%` }}
              />
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-3 relative z-10">
              {JOURNEY_STEPS.map((item, idx) => {
                const Icon = item.icon;
                const isActive = idx === activeStepIndex;
                const isPassed = idx < activeStepIndex;
                return (
                  <button
                    key={item.step}
                    type="button"
                    onClick={() => setActiveStepIndex(idx)}
                    className={`group flex flex-col items-center text-center p-2.5 rounded-2xl transition-all border ${
                      isActive
                        ? 'bg-white border-trust-500 shadow-soft-md -translate-y-0.5'
                        : isPassed
                        ? 'bg-white/90 border-slate-200 hover:border-slate-300'
                        : 'bg-white/60 border-transparent hover:bg-white hover:border-slate-200'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center border transition-all mb-2 ${
                        isActive
                          ? `${item.badgeClass} border-transparent shadow-sm scale-105`
                          : item.accentClass
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      0{item.step}
                    </span>
                    <span
                      className={`text-[11px] font-bold leading-tight mt-0.5 ${
                        isActive ? 'text-navy-900' : 'text-slate-600'
                      }`}
                    >
                      {item.shortTitle}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Stage Detail Card */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-7 shadow-soft-sm grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-8 space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold ${current.badgeClass}`}
                >
                  Stage 0{current.step}
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {current.phaseLabel}
                </span>
              </div>

              <div className="flex items-start gap-3.5">
                <div
                  className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 mt-0.5 ${current.accentClass}`}
                >
                  <CurrentIcon className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-lg sm:text-xl font-extrabold text-navy-900">
                    {current.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{current.description}</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 bg-slate-50 rounded-2xl border border-slate-200/80 p-4 space-y-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Participants
                </span>
                <span className="text-xs sm:text-sm font-bold text-navy-900">{current.actors}</span>
              </div>
              <div className="pt-2 border-t border-slate-200/80">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Connected Outcome
                </span>
                <span className="text-xs sm:text-sm font-semibold text-mint-700">
                  {current.outcome}
                </span>
              </div>
              <div className="pt-1">
                <Link
                  to="/auth?tab=register"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-trust-600 hover:text-trust-700"
                >
                  <span>Start Your MediVault Journey</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
