import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Siren,
  Ambulance,
  Navigation,
  QrCode,
  Building2,
  ArrowRight,
  Info,
  ShieldAlert,
} from 'lucide-react';

interface SimulationStage {
  id: string;
  label: string;
  statusTag: string;
  summary: string;
  ambX: number;
  ambY: number;
}

const SIMULATION_STAGES: SimulationStage[] = [
  {
    id: 'sos',
    label: '1. SOS Requested',
    statusTag: 'SIMULATED: REQUESTED',
    summary:
      'Patient or responder initiates an SOS request; pickup coordinates are queued for nearby verified providers.',
    ambX: 105,
    ambY: 54,
  },
  {
    id: 'assigned',
    label: '2. Driver Assigned',
    statusTag: 'SIMULATED: DISPATCHED',
    summary:
      'Ambulance provider accepts the SOS in the Provider Portal and assigns an on-duty driver and vehicle unit.',
    ambX: 175,
    ambY: 104,
  },
  {
    id: 'enroute',
    label: '3. Driver En Route',
    statusTag: 'SIMULATED: ON_THE_WAY',
    summary:
      'Driver streams live location updates to the tracking view while navigating to the pickup point.',
    ambX: 262,
    ambY: 136,
  },
  {
    id: 'handoff',
    label: '4. PranSetu Handoff',
    statusTag: 'SIMULATED: HOSPITAL_HANDOFF',
    summary:
      'Responders scan the PranSetu QR to view blood group, allergies, active medications, and contacts on arrival.',
    ambX: 438,
    ambY: 66,
  },
];

export default function EmergencyExperienceSection() {
  const [stageIndex, setStageIndex] = useState(2);
  const currentStage = SIMULATION_STAGES[stageIndex];

  return (
    <section
      id="ayuraksha"
      className="scroll-mt-16 py-6 sm:py-8 lg:py-7 lg:min-h-[calc(100vh-4rem)] lg:flex lg:items-center bg-navy-900 text-white border-t border-slate-800 relative overflow-hidden"
    >
      {/* Subtle architectural dark grid glow */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(220,38,38,0.12),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(37,99,235,0.12),transparent_45%)] pointer-events-none"
      />

      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 relative space-y-4 sm:space-y-5">
        {/* Compact Single-Row Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 sm:gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-rose-300 bg-rose-500/15 px-2.5 py-0.5 rounded-full border border-rose-500/30">
              <Siren className="w-3 h-3 text-rose-400" />
              AyuRaksha Emergency Network &amp; PranSetu
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-[2.15rem] font-extrabold tracking-tight leading-tight text-white">
              When Every Second Matters,{' '}
              <span className="text-rose-400">Connectivity Matters.</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              AyuRaksha connects emergency SOS dispatch, ambulance providers, live driver routing, and PranSetu emergency identification in one coordinated flow.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to="/auth?role=provider"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition shadow-lg shadow-rose-600/25"
            >
              <Ambulance className="w-3.5 h-3.5" />
              <span>Provider Portal</span>
            </Link>
            <Link
              to="/shared-portal"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs border border-slate-700 transition"
            >
              <QrCode className="w-3.5 h-3.5 text-amber-400" />
              <span>Emergency QR Portal</span>
            </Link>
          </div>
        </div>

        {/* Main Interactive Emergency Experience Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch">
          {/* Left: Simulated Dispatch Map Visual (7 cols) */}
          <div className="lg:col-span-7 rounded-2xl sm:rounded-3xl bg-slate-950/90 border border-slate-800 p-3.5 sm:p-4 flex flex-col justify-between space-y-2.5 shadow-2xl">
            {/* Explicit Simulation Disclaimer Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-extrabold uppercase tracking-wider">
                  Illustrative Simulation
                </span>
                <span className="text-xs font-semibold text-slate-300">
                  Emergency Dispatch &amp; Route Preview
                </span>
              </div>
              <span className="text-[10px] font-mono text-slate-400">
                {currentStage.statusTag}
              </span>
            </div>

            {/* Compact Interactive Vector Map */}
            <div className="relative rounded-xl bg-navy-900 border border-slate-800 overflow-hidden px-3 py-2">
              <svg
                viewBox="0 0 540 182"
                className="w-full h-auto max-h-[195px]"
                role="img"
                aria-label="Illustrative emergency map showing simulated SOS request, ambulance route, and hospital destination"
              >
                {/* City Block Grid */}
                <g stroke="#1E293B" strokeWidth="1">
                  <line x1="0" y1="36" x2="540" y2="36" />
                  <line x1="0" y1="74" x2="540" y2="74" />
                  <line x1="0" y1="112" x2="540" y2="112" />
                  <line x1="0" y1="150" x2="540" y2="150" />
                  <line x1="90" y1="0" x2="90" y2="182" />
                  <line x1="180" y1="0" x2="180" y2="182" />
                  <line x1="270" y1="0" x2="270" y2="182" />
                  <line x1="360" y1="0" x2="360" y2="182" />
                  <line x1="450" y1="0" x2="450" y2="182" />
                </g>

                {/* Subtle City Blocks */}
                <rect x="24" y="10" width="48" height="18" rx="4" fill="#0F172A" stroke="#1E293B" />
                <rect x="115" y="10" width="48" height="18" rx="4" fill="#0F172A" stroke="#1E293B" />
                <rect x="200" y="45" width="52" height="20" rx="4" fill="#0F172A" stroke="#1E293B" />
                <rect x="295" y="84" width="48" height="20" rx="4" fill="#0F172A" stroke="#1E293B" />
                <rect x="380" y="122" width="52" height="20" rx="4" fill="#0F172A" stroke="#1E293B" />

                {/* Ambulance Dispatch Base -> Patient SOS -> Hospital Route */}
                <path
                  d="M 105 54 L 175 104 L 262 136 L 356 102 L 438 66"
                  fill="none"
                  stroke="#334155"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M 105 54 L 175 104 L 262 136 L 356 102 L 438 66"
                  fill="none"
                  stroke="#F43F5E"
                  strokeWidth="2.2"
                  strokeDasharray="7 6"
                  className="animate-dash-flow"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Dispatch Base Marker */}
                <g transform="translate(105, 54)">
                  <circle r="8" fill="#1E293B" stroke="#64748B" strokeWidth="1.5" />
                  <text x="-34" y="-12" fontSize="9.5" fontWeight="700" fill="#94A3B8">
                    Dispatch Hub
                  </text>
                </g>

                {/* Simulated SOS Patient Pin */}
                <g transform="translate(262, 136)">
                  <circle r="18" fill="#EF4444" opacity="0.18" className="animate-pulse" />
                  <circle r="9" fill="#DC2626" stroke="#FECACA" strokeWidth="1.8" />
                  <text x="-46" y="23" fontSize="10" fontWeight="800" fill="#FCA5A5">
                    Simulated SOS Pickup
                  </text>
                </g>

                {/* Hospital Destination Pin */}
                <g transform="translate(438, 66)">
                  <circle r="14" fill="#10B981" opacity="0.2" />
                  <circle r="9" fill="#059669" stroke="#A7F3D0" strokeWidth="1.8" />
                  <path d="M -3 0 H 3 M 0 -3 V 3" stroke="#FFFFFF" strokeWidth="1.7" strokeLinecap="round" />
                  <text x="-42" y="-14" fontSize="10" fontWeight="800" fill="#6EE7B7">
                    Hospital Destination
                  </text>
                </g>

                {/* Animated Simulated Ambulance Position */}
                <g
                  transform={`translate(${currentStage.ambX}, ${currentStage.ambY})`}
                  style={{ transition: 'transform 450ms cubic-bezier(0.16, 1, 0.3, 1)' }}
                >
                  <circle r="15" fill="#38BDF8" opacity="0.22" />
                  <rect x="-11" y="-9" width="22" height="18" rx="6" fill="#0284C7" stroke="#BAE6FD" strokeWidth="1.6" />
                  <path d="M -4 0 H 4 M 0 -4 V 4" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
                </g>
              </svg>
            </div>

            {/* Simulation Stage Selector + Compact Readout */}
            <div className="space-y-2">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {SIMULATION_STAGES.map((stage, idx) => (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => setStageIndex(idx)}
                    className={`px-2.5 py-1.5 rounded-lg text-left text-[11px] font-bold transition border ${
                      idx === stageIndex
                        ? 'bg-rose-600/20 text-white border-rose-500/70'
                        : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    {stage.label}
                  </button>
                ))}
              </div>

              <div className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                <p className="text-[11px] sm:text-xs text-slate-300 leading-snug">
                  <strong className="text-white mr-1.5">{currentStage.label}:</strong>
                  {currentStage.summary}
                </p>
                <span className="text-[10px] font-semibold text-sky-400 shrink-0">
                  Step {stageIndex + 1}/4
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-slate-400">
                <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>
                  Illustrative dispatch workflow preview — live GPS tracking activates only during an authenticated SOS event.
                </span>
              </div>
            </div>
          </div>

          {/* Right: 4 Emergency Workflow Pillars + Compact CTA (5 cols) */}
          <div className="lg:col-span-5 rounded-2xl sm:rounded-3xl bg-slate-950/75 border border-slate-800 p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <h3 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2 pb-1.5 border-b border-slate-800">
                <ShieldAlert className="w-4 h-4 text-rose-400" />
                <span>Coordinated Emergency Stack</span>
              </h3>

              <div className="space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Siren className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-white">One-Tap SOS &amp; Family Alerts</h4>
                    <p className="text-[11px] text-slate-400 leading-snug">
                      Trigger emergency requests with pickup coordinates, alert contacts, and monitor live status milestones.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-white">Provider Fleet &amp; Driver Assignment</h4>
                    <p className="text-[11px] text-slate-400 leading-snug">
                      Ambulance providers manage vehicles and drivers in the fleet console and dispatch units to active requests.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-mint-500/15 border border-mint-500/30 text-mint-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Navigation className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-white">Live Driver Location &amp; Milestones</h4>
                    <p className="text-[11px] text-slate-400 leading-snug">
                      Drivers share live coordinates and update trip milestones from dispatch acceptance through hospital arrival.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                    <QrCode className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-white">PranSetu QR Responder Identification</h4>
                    <p className="text-[11px] text-slate-400 leading-snug">
                      Paramedics and ER staff inspect vital medical info (blood group, allergies, medications) via an authorized QR token.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Compact Action Strip */}
            <div className="rounded-xl bg-gradient-to-r from-rose-950/75 to-slate-900 border border-rose-500/30 p-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-rose-300">
                  Emergency Preparedness
                </p>
                <p className="text-xs font-semibold text-white">
                  Set up your PranSetu ID &amp; SOS contacts.
                </p>
              </div>
              <Link
                to="/auth?tab=register"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white text-navy-900 font-bold text-xs hover:bg-slate-100 transition shrink-0"
              >
                <span>Create Profile</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
