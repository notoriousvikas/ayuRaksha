import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Stethoscope,
  Building2,
  Navigation,
  ShieldCheck,
  FileText,
  Calendar,
  Pill,
  ScanLine,
  QrCode,
  Siren,
  Radio,
  ArrowUpRight,
} from 'lucide-react';

type FeatureCategory = 'all' | 'portals' | 'clinical' | 'emergency';

interface PlatformFeature {
  id: string;
  title: string;
  category: Exclude<FeatureCategory, 'all'>;
  categoryLabel: string;
  description: string;
  route: string;
  routeText: string;
  icon: React.ComponentType<{ className?: string }>;
  iconStyle: string;
}

const FEATURES: PlatformFeature[] = [
  {
    id: 'patient-dashboard',
    title: 'Patient Dashboard',
    category: 'portals',
    categoryLabel: 'Role Portal',
    description:
      'Unified patient workspace surfacing recent records, upcoming appointments, active prescriptions, and local health alerts.',
    route: '/dashboard',
    routeText: 'Open Dashboard',
    icon: LayoutDashboard,
    iconStyle: 'bg-trust-50 text-trust-600 border-trust-100',
  },
  {
    id: 'doctor-portal',
    title: 'Doctor Portal',
    category: 'portals',
    categoryLabel: 'Role Portal',
    description:
      'Verified physician interface for reviewing shared patient profiles, managing consultations, and issuing digital prescriptions.',
    route: '/shared-portal',
    routeText: 'Open Doctor Portal',
    icon: Stethoscope,
    iconStyle: 'bg-mint-50 text-mint-700 border-mint-100',
  },
  {
    id: 'provider-portal',
    title: 'Ambulance Provider Portal',
    category: 'portals',
    categoryLabel: 'Role Portal',
    description:
      'Fleet dispatch console for managing ambulances, drivers, incoming emergency SOS requests, and active trips.',
    route: '/auth?role=provider',
    routeText: 'Provider Login',
    icon: Building2,
    iconStyle: 'bg-rose-50 text-rose-600 border-rose-100',
  },
  {
    id: 'driver-portal',
    title: 'Ambulance Driver Portal',
    category: 'portals',
    categoryLabel: 'Role Portal',
    description:
      'Dedicated responder view for duty status, trip acceptance, live GPS location updates, and pickup-to-hospital milestones.',
    route: '/driver-login',
    routeText: 'Driver Sign In',
    icon: Navigation,
    iconStyle: 'bg-sky-50 text-sky-700 border-sky-100',
  },
  {
    id: 'admin-dashboard',
    title: 'Admin Dashboard',
    category: 'portals',
    categoryLabel: 'Role Portal',
    description:
      'Role-gated governance console for verifying physician credentials, overseeing emergency operations, and reviewing regional alerts.',
    route: '/auth',
    routeText: 'Admin Sign In',
    icon: ShieldCheck,
    iconStyle: 'bg-slate-100 text-navy-800 border-slate-200',
  },
  {
    id: 'medical-records',
    title: 'Medical Records',
    category: 'clinical',
    categoryLabel: 'MediVault',
    description:
      'Upload, organize, and inspect clinical documents, diagnostic reports, and visit histories under patient ownership.',
    route: '/medicalRecords',
    routeText: 'View Records',
    icon: FileText,
    iconStyle: 'bg-trust-50 text-trust-600 border-trust-100',
  },
  {
    id: 'appointment-calendar',
    title: 'Appointment Calendar',
    category: 'clinical',
    categoryLabel: 'Clinical Care',
    description:
      'Schedule consultations with verified doctors, track upcoming visit dates, and coordinate follow-up care.',
    route: '/dashboard',
    routeText: 'View Schedule',
    icon: Calendar,
    iconStyle: 'bg-mint-50 text-mint-700 border-mint-100',
  },
  {
    id: 'prescriptions',
    title: 'Prescriptions',
    category: 'clinical',
    categoryLabel: 'Clinical Care',
    description:
      'Access active medications, dosage instructions, and doctor-issued digital prescriptions in one structured view.',
    route: '/prescriptions',
    routeText: 'View Prescriptions',
    icon: Pill,
    iconStyle: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  },
  {
    id: 'ai-scan-analysis',
    title: 'AI Scan Analysis',
    category: 'clinical',
    categoryLabel: 'Clinical AI',
    description:
      'Upload radiographs and medical scans for AI-assisted preliminary triage and automated physician alert routing.',
    route: '/imagingScans',
    routeText: 'Explore Scans',
    icon: ScanLine,
    iconStyle: 'bg-sky-50 text-sky-700 border-sky-100',
  },
  {
    id: 'emergency-qr',
    title: 'Emergency QR',
    category: 'emergency',
    categoryLabel: 'PranSetu',
    description:
      'Generate and manage a scannable PranSetu emergency card displaying vital blood group, allergies, and contacts.',
    route: '/pranaSetu',
    routeText: 'Manage PranSetu QR',
    icon: QrCode,
    iconStyle: 'bg-amber-50 text-amber-700 border-amber-100',
  },
  {
    id: 'sos-network',
    title: 'SOS Emergency Network',
    category: 'emergency',
    categoryLabel: 'AyuRaksha',
    description:
      'Initiate urgent SOS dispatches, notify saved emergency contacts, and follow assigned ambulance movement.',
    route: '/emergency-sos',
    routeText: 'Emergency SOS',
    icon: Siren,
    iconStyle: 'bg-rose-50 text-rose-600 border-rose-100',
  },
  {
    id: 'community-health',
    title: 'Community Health Awareness',
    category: 'emergency',
    categoryLabel: 'Jagruti',
    description:
      'Monitor aggregated area-level symptom alerts and preventive public health advisories without exposing identities.',
    route: '/jagrutiAlerts',
    routeText: 'View Jagruti Alerts',
    icon: Radio,
    iconStyle: 'bg-amber-50 text-amber-700 border-amber-100',
  },
];

const FILTER_TABS: Array<{ id: FeatureCategory; label: string }> = [
  { id: 'all', label: 'All Capabilities (12)' },
  { id: 'portals', label: 'Role Portals (5)' },
  { id: 'clinical', label: 'MediVault & Clinical (4)' },
  { id: 'emergency', label: 'Emergency & Community (3)' },
];

export default function FeatureCards() {
  const [filter, setFilter] = useState<FeatureCategory>('all');

  const visibleFeatures =
    filter === 'all' ? FEATURES : FEATURES.filter((f) => f.category === filter);

  return (
    <section
      id="features"
      className="scroll-mt-16 py-12 sm:py-16 bg-[#F8FAFC] border-t border-slate-200/70"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Header & Filter Controls */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-trust-700 bg-trust-50 px-3 py-1 rounded-full border border-trust-200/70">
              Platform Features Overview
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-navy-900 tracking-tight leading-tight">
              Every portal and tool in the MediVault + AyuRaksha platform.
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Navigate directly to patient vaults, clinical workflows, emergency responder tools, and community health views built into the application.
            </p>
          </div>

          <div
            className="flex flex-wrap gap-2"
            role="tablist"
            aria-label="Filter platform capabilities"
          >
            {FILTER_TABS.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all border ${
                    active
                      ? 'bg-navy-900 text-white border-navy-900 shadow-soft-sm'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-navy-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
          {visibleFeatures.map((feature) => {
            const Icon = feature.icon;
            return (
              <Link
                key={feature.id}
                to={feature.route}
                className="group bg-white rounded-2xl border border-slate-200/85 p-5 shadow-soft-sm hover:shadow-soft-lg hover:border-trust-300 hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${feature.iconStyle}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50 px-2 py-0.5 rounded-md border border-slate-200/70">
                      {feature.categoryLabel}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-extrabold text-navy-900 group-hover:text-trust-700 transition-colors">
                      {feature.title}
                    </h3>
                    <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed mt-1.5">
                      {feature.description}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-trust-600 group-hover:text-trust-700">
                  <span>{feature.routeText}</span>
                  <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>

        <p className="text-xs text-slate-500 text-center">
          Protected patient, doctor, provider, driver, and admin portals prompt for role-appropriate sign-in if you are not yet logged in.
        </p>
      </div>
    </section>
  );
}
