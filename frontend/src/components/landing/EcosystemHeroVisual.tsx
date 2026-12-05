import React, { useState, useEffect } from 'react';
import {
  FileHeart,
  Stethoscope,
  QrCode,
  Ambulance,
  Radio,
  ShieldCheck,
  ArrowUpRight,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';

interface EcosystemNode {
  id: string;
  label: string;
  shortLabel: string;
  role: string;
  description: string;
  connectsTo: string;
  route: string;
  routeLabel: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  dotColor: string;
  icon: React.ComponentType<{ className?: string }>;
  cx: number;
  cy: number;
}

const NODES: EcosystemNode[] = [
  {
    id: 'vault',
    label: 'MediVault Records',
    shortLabel: 'MediVault',
    role: 'Patient-Controlled Health Records',
    description:
      'Centralizes lab reports, prescriptions, imaging scans, and chronological medical timelines with permissioned sharing.',
    connectsTo: 'Syncs with Verified Doctors & PranSetu',
    route: '/auth?tab=register',
    routeLabel: 'Open Patient Vault',
    accentBg: 'bg-trust-500/15',
    accentText: 'text-trust-300',
    accentBorder: 'border-trust-400/40',
    dotColor: '#60A5FA',
    icon: FileHeart,
    cx: 96,
    cy: 68,
  },
  {
    id: 'clinical',
    label: 'Doctors & AI Insights',
    shortLabel: 'Clinical AI',
    role: 'Physician Care & Preliminary Triage',
    description:
      'AI-assisted scan and report summaries help surface critical findings for verified doctors during consultations.',
    connectsTo: 'Notifies Doctors & Updates Prescriptions',
    route: '/shared-portal',
    routeLabel: 'Doctor Portal',
    accentBg: 'bg-mint-500/15',
    accentText: 'text-mint-300',
    accentBorder: 'border-mint-400/40',
    dotColor: '#34D399',
    icon: Stethoscope,
    cx: 344,
    cy: 68,
  },
  {
    id: 'pranasetu',
    label: 'PranSetu QR ID',
    shortLabel: 'PranSetu QR',
    role: 'Emergency Medical Identification',
    description:
      'Generates a revocable QR pass giving first responders fast access to blood group, allergies, medications, and contacts.',
    connectsTo: 'Scannable by Paramedics & ER Teams',
    route: '/pranaSetu',
    routeLabel: 'Explore PranSetu',
    accentBg: 'bg-amber-500/15',
    accentText: 'text-amber-300',
    accentBorder: 'border-amber-400/40',
    dotColor: '#FBBF24',
    icon: QrCode,
    cx: 74,
    cy: 196,
  },
  {
    id: 'ayuraksha',
    label: 'AyuRaksha SOS',
    shortLabel: 'Ambulance SOS',
    role: 'Emergency Ambulance Coordination',
    description:
      'Connects SOS alerts to nearby ambulance providers and assigned drivers with real-time dispatch and route tracking.',
    connectsTo: 'Links Patients, Providers, Drivers & Hospitals',
    route: '/auth?role=provider',
    routeLabel: 'Provider Dispatch',
    accentBg: 'bg-rose-500/15',
    accentText: 'text-rose-300',
    accentBorder: 'border-rose-400/40',
    dotColor: '#FB7185',
    icon: Ambulance,
    cx: 366,
    cy: 196,
  },
  {
    id: 'jagruti',
    label: 'AyuRaksha Jagruti',
    shortLabel: 'Jagruti',
    role: 'Community Health Awareness',
    description:
      'Aggregates anonymized area-level symptom trends into coarse regional zones to surface preventive health alerts.',
    connectsTo: 'Protects Privacy via Spatial Aggregation',
    route: '/jagrutiAlerts',
    routeLabel: 'Community Alerts',
    accentBg: 'bg-sky-500/15',
    accentText: 'text-sky-300',
    accentBorder: 'border-sky-400/40',
    dotColor: '#38BDF8',
    icon: Radio,
    cx: 220,
    cy: 242,
  },
];

export default function EcosystemHeroVisual() {
  const [activeId, setActiveId] = useState<string>('vault');
  const [userInteracted, setUserInteracted] = useState(false);

  useEffect(() => {
    if (userInteracted) return;
    const timer = window.setInterval(() => {
      setActiveId((prev) => {
        const idx = NODES.findIndex((n) => n.id === prev);
        return NODES[(idx + 1) % NODES.length].id;
      });
    }, 4200);
    return () => window.clearInterval(timer);
  }, [userInteracted]);

  const activeNode = NODES.find((n) => n.id === activeId) || NODES[0];
  const ActiveIcon = activeNode.icon;

  return (
    <div className="relative w-full max-w-xl mx-auto select-none">
      {/* Subtle clinical halo */}
      <div
        aria-hidden="true"
        className="absolute -inset-3 bg-gradient-to-tr from-trust-500/15 via-mint-500/10 to-rose-500/10 rounded-[2rem] blur-2xl pointer-events-none"
      />

      <div className="relative rounded-2xl sm:rounded-3xl bg-gradient-to-br from-navy-900 via-navy-800 to-slate-900 border border-slate-700/80 shadow-2xl overflow-hidden text-white">
        {/* Top status header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-slate-800/90 bg-slate-950/40">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-mint-400 animate-pulse" />
            <span className="text-[11px] font-bold tracking-wider uppercase text-slate-300">
              Unified Care Architecture
            </span>
          </div>
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
            Interactive Preview
          </span>
        </div>

        {/* Network Topology SVG */}
        <div className="relative px-3 sm:px-5 pt-2 pb-1">
          <svg
            viewBox="0 0 440 264"
            className="w-full h-auto max-h-[215px] overflow-visible"
            role="img"
            aria-label="Interactive MediVault and AyuRaksha connected healthcare ecosystem diagram"
          >
            <defs>
              <radialGradient id="corePulseGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#2563EB" stopOpacity="0.45" />
                <stop offset="70%" stopColor="#10B981" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#0B1120" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="coreBadgeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#2563EB" />
                <stop offset="100%" stopColor="#059669" />
              </linearGradient>
            </defs>

            {/* Subtle architectural grid rings */}
            <circle
              cx="220"
              cy="132"
              r="95"
              fill="none"
              stroke="#1E293B"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            <circle
              cx="220"
              cy="132"
              r="142"
              fill="none"
              stroke="#1E293B"
              strokeWidth="1"
              opacity="0.7"
            />
            <circle cx="220" cy="132" r="78" fill="url(#corePulseGrad)" />

            {/* Connection lines from hub (220, 132) to each node */}
            {NODES.map((node) => {
              const isActive = node.id === activeNode.id;
              return (
                <g key={`line-${node.id}`}>
                  <line
                    x1="220"
                    y1="132"
                    x2={node.cx}
                    y2={node.cy}
                    stroke={isActive ? node.dotColor : '#334155'}
                    strokeWidth={isActive ? 2.5 : 1.25}
                    opacity={isActive ? 0.95 : 0.6}
                  />
                  {isActive && (
                    <line
                      x1="220"
                      y1="132"
                      x2={node.cx}
                      y2={node.cy}
                      stroke="#FFFFFF"
                      strokeWidth="1.75"
                      strokeDasharray="5 7"
                      className="animate-dash-flow"
                      opacity="0.85"
                    />
                  )}
                </g>
              );
            })}

            {/* Inter-node peer links (subtle) */}
            <line x1="96" y1="68" x2="344" y2="68" stroke="#1E293B" strokeWidth="1" strokeDasharray="3 4" />
            <line x1="74" y1="196" x2="366" y2="196" stroke="#1E293B" strokeWidth="1" strokeDasharray="3 4" />

            {/* Central Core Hub */}
            <g transform="translate(220, 132)">
              <circle
                cx="0"
                cy="0"
                r="42"
                fill="#0F172A"
                stroke="#3B82F6"
                strokeWidth="1.5"
                opacity="0.95"
              />
              <circle
                cx="0"
                cy="0"
                r="34"
                fill="none"
                stroke="#34D399"
                strokeWidth="1"
                strokeDasharray="4 4"
                className="animate-rotate-slow"
                opacity="0.7"
              />
              <circle cx="0" cy="0" r="24" fill="url(#coreBadgeGrad)" />
              {/* Shield + Plus mark */}
              <path
                d="M 0 -10 L 8 -6.5 L 8 1 C 8 6.5 0 10.5 0 10.5 C 0 10.5 -8 6.5 -8 1 L -8 -6.5 Z"
                fill="#FFFFFF"
                opacity="0.95"
              />
              <path d="M -3.5 0 H 3.5 M 0 -3.5 V 3.5" stroke="#2563EB" strokeWidth="1.8" strokeLinecap="round" />
            </g>

            {/* Interactive Nodes */}
            {NODES.map((node) => {
              const isActive = node.id === activeNode.id;
              return (
                <g
                  key={node.id}
                  transform={`translate(${node.cx}, ${node.cy})`}
                  onClick={() => {
                    setUserInteracted(true);
                    setActiveId(node.id);
                  }}
                  onMouseEnter={() => {
                    setUserInteracted(true);
                    setActiveId(node.id);
                  }}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`Inspect ${node.label}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setUserInteracted(true);
                      setActiveId(node.id);
                    }
                  }}
                >
                  {isActive && (
                    <circle
                      cx="0"
                      cy="0"
                      r="25"
                      fill={node.dotColor}
                      opacity="0.2"
                      className="animate-pulse"
                    />
                  )}
                  <rect
                    x="-54"
                    y="-19"
                    width="108"
                    height="38"
                    rx="12"
                    fill={isActive ? '#1E293B' : '#0F172A'}
                    stroke={isActive ? node.dotColor : '#334155'}
                    strokeWidth={isActive ? 1.8 : 1.1}
                  />
                  <circle cx="-36" cy="0" r="5" fill={node.dotColor} />
                  <text
                    x="-24"
                    y="4"
                    fontFamily="Plus Jakarta Sans, Inter, sans-serif"
                    fontSize="11.5"
                    fontWeight={isActive ? '800' : '600'}
                    fill={isActive ? '#FFFFFF' : '#CBD5E1'}
                  >
                    {node.shortLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Node quick selector pills for touch / mobile ease */}
        <div className="px-4 sm:px-5 pb-3 flex flex-wrap gap-1.5">
          {NODES.map((node) => {
            const isActive = node.id === activeNode.id;
            return (
              <button
                key={`pill-${node.id}`}
                type="button"
                onClick={() => {
                  setUserInteracted(true);
                  setActiveId(node.id);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all border ${
                  isActive
                    ? `${node.accentBg} ${node.accentText} ${node.accentBorder}`
                    : 'bg-slate-800/60 text-slate-400 border-slate-700/70 hover:text-slate-200'
                }`}
              >
                {node.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Active Node Context Card */}
        <div className="mx-3 sm:mx-4 mb-3 p-3 sm:p-3.5 rounded-2xl bg-slate-950/75 border border-slate-800 space-y-2 transition-all">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center border shrink-0 ${activeNode.accentBg} ${activeNode.accentText} ${activeNode.accentBorder}`}
              >
                <ActiveIcon className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white">{activeNode.label}</h3>
                </div>
                <p className="text-[11px] font-medium text-slate-400">{activeNode.role}</p>
              </div>
            </div>
            <Link
              to={activeNode.route}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-trust-300 hover:text-white bg-slate-800/90 hover:bg-slate-700 px-2.5 py-1.5 rounded-lg border border-slate-700 transition shrink-0"
            >
              <span>{activeNode.routeLabel}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">{activeNode.description}</p>

          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-mint-400 shrink-0" />
              <span>{activeNode.connectsTo}</span>
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 text-slate-500">
              <ShieldCheck className="w-3.5 h-3.5 text-trust-400" />
              <span>Role-Scoped</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
