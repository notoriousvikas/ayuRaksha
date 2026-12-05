import React from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  KeyRound,
  UserCheck,
  Share2,
  QrCode,
  MapPinOff,
  Lock,
  ArrowRight,
  Stethoscope,
} from 'lucide-react';

const SECURITY_PILLARS = [
  {
    title: 'Authenticated Sessions',
    description:
      'Every clinical vault, consultation, and emergency dispatch endpoint verifies signed JWT session tokens before returning user data.',
    icon: KeyRound,
    iconBg: 'bg-trust-50 text-trust-600 border-trust-100',
  },
  {
    title: 'Role-Based Access Control',
    description:
      'Separate permission boundaries enforce strict isolation between Patient, Verified Doctor, Ambulance Provider, Driver, and Admin portals.',
    icon: UserCheck,
    iconBg: 'bg-mint-50 text-mint-700 border-mint-100',
  },
  {
    title: 'Patient-Controlled Sharing',
    description:
      'Medical records remain scoped to your account and are shared with clinicians only through explicit patient-authorized access flows.',
    icon: Share2,
    iconBg: 'bg-sky-50 text-sky-700 border-sky-100',
  },
  {
    title: 'Scoped Medical Records',
    description:
      'Lab reports, prescriptions, and imaging records are organized under authenticated record ownership with controlled retrieval paths.',
    icon: Lock,
    iconBg: 'bg-slate-100 text-navy-800 border-slate-200',
  },
  {
    title: 'Revocable Emergency QR Access',
    description:
      'PranSetu exposes only life-critical emergency fields via a dedicated token that you can regenerate at any time to revoke older QR passes.',
    icon: QrCode,
    iconBg: 'bg-rose-50 text-rose-600 border-rose-100',
  },
  {
    title: 'Privacy-Conscious Health Monitoring',
    description:
      'Jagruti aggregates community reports into coarse regional zones with minimum threshold and delay safeguards—never showing individual locations.',
    icon: MapPinOff,
    iconBg: 'bg-amber-50 text-amber-700 border-amber-100',
  },
];

export default function SecurityTrustSection() {
  return (
    <section
      id="about"
      className="scroll-mt-16 py-12 sm:py-16 bg-white border-t border-slate-200/70"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Top Layout: Security Philosophy + Architecture Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-4">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-mint-700 bg-mint-50 px-3 py-1 rounded-full border border-mint-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              Trust, Privacy &amp; Security
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-navy-900 tracking-tight leading-tight">
              Built around role boundaries, patient consent, and responsible clinical data access.
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Healthcare software earns trust through clear boundaries—not vague promises. MediVault + AyuRaksha enforces authenticated sessions, role verification, revocable emergency tokens, and aggregated community reporting across every layer of the platform.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <Link
                to="/auth?tab=register"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-navy-900 text-white font-bold text-xs sm:text-sm hover:bg-navy-800 transition shadow-soft-sm"
              >
                <span>Set Up Your Protected Vault</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/shared-portal"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white border border-slate-200 text-navy-900 font-bold text-xs sm:text-sm hover:bg-slate-50 transition"
              >
                <span>Inspect Emergency Portal</span>
              </Link>
            </div>
          </div>

          {/* Governance & AI Responsibility Card */}
          <div className="lg:col-span-6 bg-slate-50 border border-slate-200/90 rounded-3xl p-6 sm:p-8 space-y-5 shadow-soft-md">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200/80">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-trust-600 text-white flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-navy-900">
                    Platform Governance &amp; Clinical Boundaries
                  </h3>
                  <p className="text-xs text-slate-500">
                    Verified access controls implemented across API &amp; UI portals
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3 text-xs sm:text-sm text-slate-700">
              <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 flex items-start gap-3">
                <Stethoscope className="w-4 h-4 text-mint-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-navy-900">Verified Doctor Onboarding</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Doctor accounts undergo administrator verification before clinical portal privileges are activated.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 flex items-start gap-3">
                <MapPinOff className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-navy-900">Spatial K-Anonymity in Jagruti</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Community hotspots apply minimum unique-reporter thresholds, spatial coarsening, and reporting delays before publication.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-trust-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-navy-900">Human-in-the-Loop Clinical AI</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    AI scan analysis and preliminary health insights are designed solely to assist healthcare professionals and never replace medical diagnosis.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 6 Security Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {SECURITY_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="p-5 sm:p-6 rounded-2xl bg-[#F8FAFC] border border-slate-200/85 hover:bg-white hover:shadow-soft-md transition-all space-y-3"
              >
                <div
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center ${item.iconBg}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-extrabold text-navy-900">{item.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
