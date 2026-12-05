import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  QrCode,
  ShieldCheck,
  Ambulance,
  Stethoscope,
} from 'lucide-react';
import EcosystemHeroVisual from './EcosystemHeroVisual';

export default function HeroSection() {
  return (
    <section id="hero" className="relative pt-3 sm:pt-4 pb-6 sm:pb-8 lg:min-h-[calc(100vh-4rem)] lg:flex lg:items-center overflow-hidden">
      {/* Subtle clinical ambient backdrop */}
      <div
        aria-hidden="true"
        className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-80 bg-gradient-to-b from-trust-100/45 via-mint-50/20 to-transparent pointer-events-none rounded-b-[4rem]"
      />

      <div className="max-w-7xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 relative">
        <div className="bg-white/95 border border-slate-200/90 rounded-2xl sm:rounded-3xl shadow-soft-xl p-4 sm:p-6 md:p-8 lg:p-9 backdrop-blur-xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            {/* Left Content */}
            <div className="lg:col-span-6 space-y-3.5 sm:space-y-4 text-left">
              {/* Ecosystem Identity Pill */}
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100/90 border border-slate-200 text-slate-700 max-w-full">
                <span className="w-2 h-2 rounded-full bg-mint-500 animate-pulse shrink-0" />
                <span className="uppercase text-[10px] sm:text-[11px] font-bold tracking-wider text-slate-700 truncate">
                  MediVault + AyuRaksha &bull; Connected Healthcare Ecosystem
                </span>
              </div>

              {/* Main Headline */}
              <h1 className="text-3xl sm:text-4xl md:text-5xl xl:text-[3.25rem] font-extrabold tracking-tight text-navy-900 leading-[1.12]">
                Healthcare, Connected.{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-trust-600 via-trust-700 to-mint-600">
                  Emergency Response, Reimagined.
                </span>
              </h1>

              {/* Supporting Copy */}
              <p className="text-sm sm:text-base md:text-lg text-slate-600 font-normal leading-relaxed max-w-xl">
                One intelligent healthcare ecosystem connecting patients, doctors, medical records, and emergency responders — making healthcare more accessible, connected, and responsive.
              </p>

              {/* Primary & Secondary CTAs */}
              <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-3.5">
                <Link
                  to="/auth?tab=register"
                  className="inline-flex items-center justify-center gap-2.5 px-6 sm:px-7 py-3.5 rounded-xl sm:rounded-2xl bg-trust-600 text-white font-bold text-sm sm:text-base hover:bg-trust-700 active:scale-[0.99] transition-all shadow-lg shadow-trust-600/25 group"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </Link>

                <a
                  href="#ecosystem"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl sm:rounded-2xl bg-white border border-slate-200 text-navy-900 font-bold text-sm sm:text-base hover:bg-slate-50 hover:border-slate-300 active:scale-[0.99] transition-all shadow-soft-sm"
                >
                  <span>Explore the Ecosystem</span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </a>
              </div>

              {/* Existing Auth & Quick Portal Access */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs sm:text-sm">
                <Link
                  to="/auth"
                  className="font-semibold text-trust-700 hover:text-trust-800 underline underline-offset-4 decoration-trust-200 hover:decoration-trust-600 transition-colors"
                >
                  Already have an account? Login
                </Link>
                <span className="text-slate-300 hidden sm:inline">|</span>
                <Link
                  to="/shared-portal"
                  className="inline-flex items-center gap-1.5 font-semibold text-slate-600 hover:text-navy-900 transition-colors"
                >
                  <QrCode className="w-3.5 h-3.5 text-rose-600" />
                  <span>PranSetu / Doctor QR Access</span>
                </Link>
              </div>

              {/* Verified Core Pillars */}
              <div className="pt-3 sm:pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-semibold text-slate-600">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-trust-600 shrink-0 mt-0.5" />
                  <span>MediVault Digital Records &amp; AI Scan Insights</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>PranSetu Emergency QR Identification</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>AyuRaksha SOS &amp; Community Alerts</span>
                </div>
              </div>
            </div>

            {/* Right Interactive Ecosystem Graphic */}
            <div className="lg:col-span-6 w-full">
              <EcosystemHeroVisual />
            </div>
          </div>

          {/* Ecosystem Role Strip */}
          <div className="mt-5 sm:mt-6 pt-4 border-t border-slate-100 flex flex-col md:flex-row items-center justify-between gap-3 text-center md:text-left">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400">
              Built as one coordinated care &amp; response platform
            </span>
            <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-slate-600 font-semibold text-xs">
              <Link
                to="/auth?tab=register"
                className="inline-flex items-center gap-1.5 hover:text-trust-600 transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-trust-600" />
                <span>Patient Health Vault</span>
              </Link>
              <Link
                to="/auth?role=doctor"
                className="inline-flex items-center gap-1.5 hover:text-mint-700 transition-colors"
              >
                <Stethoscope className="w-3.5 h-3.5 text-mint-600" />
                <span>Verified Doctor Portal</span>
              </Link>
              <Link
                to="/auth?role=provider"
                className="inline-flex items-center gap-1.5 hover:text-rose-600 transition-colors"
              >
                <Ambulance className="w-3.5 h-3.5 text-rose-600" />
                <span>Ambulance Provider Fleet</span>
              </Link>
              <Link
                to="/driver-login"
                className="inline-flex items-center gap-1.5 hover:text-navy-900 transition-colors"
              >
                <span>Driver Dispatch Login</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
