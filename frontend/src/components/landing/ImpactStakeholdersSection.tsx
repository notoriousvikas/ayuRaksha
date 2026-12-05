import React from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Stethoscope,
  Building2,
  Navigation,
  Radio,
  FileHeart,
  Siren,
  Activity,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';

const IMPACT_AREAS = [
  {
    label: 'Connected Healthcare Services',
    headline: 'Unified Care Portals',
    detail:
      'Patients, doctors, ambulance providers, drivers, and administrators operate on one shared platform instead of disconnected silos.',
    icon: Activity,
    accent: 'text-trust-600 bg-trust-50 border-trust-100',
  },
  {
    label: 'Digital Medical Records',
    headline: 'Continuity Across Visits',
    detail:
      'Diagnostic reports, scans, and prescriptions remain accessible in a structured timeline whenever a patient consults a new specialist.',
    icon: FileHeart,
    accent: 'text-mint-700 bg-mint-50 border-mint-100',
  },
  {
    label: 'Emergency Response Coordination',
    headline: 'Faster Responder Context',
    detail:
      'Combining AyuRaksha SOS dispatch with PranSetu emergency QR cards equips ambulances and ER teams with critical patient context.',
    icon: Siren,
    accent: 'text-rose-600 bg-rose-50 border-rose-100',
  },
  {
    label: 'Community Health Awareness',
    headline: 'Proactive Area Insights',
    detail:
      'Aggregated Jagruti zone alerts help neighborhoods stay informed about recurring local health concerns and preventive measures.',
    icon: Radio,
    accent: 'text-amber-700 bg-amber-50 border-amber-100',
  },
];

const STAKEHOLDER_VALUE = [
  {
    role: 'Patients',
    summary: 'Better access to their healthcare information and emergency readiness.',
    points: [
      'Maintain records, scans, and prescriptions in one place',
      'Share medical history with doctors on your terms',
      'Carry a scannable PranSetu emergency ID & SOS support',
    ],
    ctaLabel: 'Create Patient Account',
    ctaTo: '/auth?tab=register',
    icon: Users,
    badgeClass: 'bg-trust-50 text-trust-700 border-trust-200',
  },
  {
    role: 'Doctors',
    summary: 'More organised patient information, triage alerts, and follow-ups.',
    points: [
      'Review structured records & AI-highlighted scan findings',
      'Manage consultation schedules and follow-up chats',
      'Issue clear digital prescriptions linked to patient timelines',
    ],
    ctaLabel: 'Doctor Sign In',
    ctaTo: '/auth?role=doctor',
    icon: Stethoscope,
    badgeClass: 'bg-mint-50 text-mint-700 border-mint-200',
  },
  {
    role: 'Ambulance Providers',
    summary: 'Better emergency request coordination and fleet visibility.',
    points: [
      'Receive incoming SOS alerts in a central dispatch portal',
      'Manage vehicles, active trips, and driver assignments',
      'Monitor live trip progression from pickup to hospital',
    ],
    ctaLabel: 'Provider Portal',
    ctaTo: '/auth?role=provider',
    icon: Building2,
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  {
    role: 'Drivers',
    summary: 'Clear emergency assignments, duty toggles, and route milestones.',
    points: [
      'Accept assigned SOS dispatches with pickup details',
      'Stream live GPS location to patients and dispatchers',
      'Update structured trip stages through completion',
    ],
    ctaLabel: 'Driver Login',
    ctaTo: '/driver-login',
    icon: Navigation,
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  {
    role: 'Communities',
    summary: 'Better awareness of local health concerns without losing privacy.',
    points: [
      'View approximate area-level health advisories via Jagruti',
      'Identify recurring seasonal or regional symptom patterns',
      'Access clear preventive guidance tailored to local alerts',
    ],
    ctaLabel: 'Explore Jagruti',
    ctaTo: '/jagrutiAlerts',
    icon: Radio,
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
];

export default function ImpactStakeholdersSection() {
  return (
    <section className="py-16 sm:py-24 bg-[#F8FAFC] border-t border-slate-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Part 1: Descriptive Ecosystem Impact */}
        <div className="space-y-8">
          <div className="max-w-3xl space-y-3">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-trust-700 bg-trust-50 px-3 py-1 rounded-full border border-trust-200/70">
              Platform Impact &amp; Purpose
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-navy-900 tracking-tight leading-tight">
              Designed to improve healthcare access, clinical coordination, and emergency readiness.
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Rather than isolating medical records from emergency care, MediVault + AyuRaksha connects four essential pillars across the care continuum.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {IMPACT_AREAS.map((area) => {
              const Icon = area.icon;
              return (
                <div
                  key={area.label}
                  className="bg-white rounded-2xl border border-slate-200/85 p-5 sm:p-6 shadow-soft-sm space-y-3"
                >
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center ${area.accent}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {area.label}
                    </span>
                    <h3 className="text-lg font-extrabold text-navy-900 mt-0.5">
                      {area.headline}
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {area.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Part 2: Stakeholder Value */}
        <div className="space-y-8">
          <div className="max-w-3xl space-y-3">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-mint-700 bg-mint-50 px-3 py-1 rounded-full border border-mint-200">
              Built For Every Participant
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900 tracking-tight">
              Clear value across patients, clinicians, responders, and communities.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {STAKEHOLDER_VALUE.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.role}
                  className="bg-white rounded-2xl border border-slate-200/85 p-6 shadow-soft-sm hover:shadow-soft-md transition-all flex flex-col justify-between gap-5"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${item.badgeClass}`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {item.role}
                      </span>
                    </div>

                    <h3 className="text-base font-extrabold text-navy-900 leading-snug">
                      {item.summary}
                    </h3>

                    <ul className="space-y-2 text-xs sm:text-[13px] text-slate-600">
                      {item.points.map((pt) => (
                        <li key={pt} className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-mint-600 shrink-0 mt-0.5" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-3 border-t border-slate-100">
                    <Link
                      to={item.ctaTo}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-trust-600 hover:text-trust-700 transition-colors"
                    >
                      <span>{item.ctaLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}

            {/* Final CTA Card balancing the 3x2 grid on desktop */}
            <div className="bg-gradient-to-br from-navy-900 via-navy-800 to-slate-900 text-white rounded-2xl border border-slate-800 p-6 shadow-soft-lg flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-mint-400">
                  Get Started Today
                </span>
                <h3 className="text-xl font-extrabold leading-snug">
                  Experience one connected healthcare &amp; emergency ecosystem.
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Create your MediVault account, generate your PranSetu QR pass, or sign in to your clinical or ambulance provider portal.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <Link
                  to="/auth?tab=register"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-trust-600 hover:bg-trust-700 text-white font-bold text-xs transition"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  to="/auth"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs border border-slate-700 transition"
                >
                  <span>Login</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
