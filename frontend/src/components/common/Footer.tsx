import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShieldCheck, Heart, Lock, X } from 'lucide-react';

type PolicyModalType = 'privacy' | 'terms' | null;

export default function Footer() {
  const [policyModal, setPolicyModal] = useState<PolicyModalType>(null);
  const location = useLocation();

  useEffect(() => {
    if (!policyModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPolicyModal(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [policyModal]);

  const handleAnchor = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    if (location.pathname === '/') {
      e.preventDefault();
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <>
      <footer className="bg-navy-900 text-white border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10">
            {/* Brand Identity */}
            <div className="space-y-4 md:col-span-5">
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="w-9 h-9 rounded-xl bg-trust-600 flex items-center justify-center text-white">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <span className="font-extrabold text-xl tracking-tight text-white">
                  MediVault + AyuRaksha
                </span>
                <span className="text-[10px] uppercase font-bold tracking-widest px-2 py-0.5 rounded-full bg-mint-500/20 text-mint-300 border border-mint-500/30">
                  PranSetu Connected
                </span>
              </div>
              <p className="text-slate-400 text-sm leading-relaxed max-w-md">
                An integrated healthcare ecosystem uniting MediVault digital medical records, AI-assisted scan insights, PranSetu emergency QR identification, AyuRaksha ambulance dispatch, and Jagruti community health awareness.
              </p>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Lock className="w-3.5 h-3.5 text-mint-400 shrink-0" />
                <span>
                  Authenticated Sessions &bull; Role-Based Access &bull; Patient-Controlled Sharing
                </span>
              </div>
            </div>

            {/* Quick Navigation */}
            <div className="md:col-span-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">
                Ecosystem
              </h4>
              <ul className="space-y-2 text-sm text-slate-400">
                <li>
                  <Link
                    to="/"
                    onClick={() => {
                      if (location.pathname === '/') {
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }
                    }}
                    className="hover:text-white transition"
                  >
                    Home
                  </Link>
                </li>
                <li>
                  <a
                    href="/#ecosystem"
                    onClick={(e) => handleAnchor(e, 'ecosystem')}
                    className="hover:text-white transition"
                  >
                    Healthcare Ecosystem
                  </a>
                </li>
                <li>
                  <a
                    href="/#workflow"
                    onClick={(e) => handleAnchor(e, 'workflow')}
                    className="hover:text-white transition"
                  >
                    How It Works
                  </a>
                </li>
                <li>
                  <a
                    href="/#ayuraksha"
                    onClick={(e) => handleAnchor(e, 'ayuraksha')}
                    className="hover:text-white transition"
                  >
                    AyuRaksha Emergency Network
                  </a>
                </li>
                <li>
                  <a
                    href="/#features"
                    onClick={(e) => handleAnchor(e, 'features')}
                    className="hover:text-white transition"
                  >
                    Platform Features
                  </a>
                </li>
                <li>
                  <a
                    href="/#about"
                    onClick={(e) => handleAnchor(e, 'about')}
                    className="hover:text-white transition"
                  >
                    Trust &amp; Security
                  </a>
                </li>
              </ul>
            </div>

            {/* Portals & Legal */}
            <div className="md:col-span-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">
                Portals &amp; Governance
              </h4>
              <ul className="space-y-2 text-sm text-slate-400">
                <li>
                  <Link to="/auth?tab=register" className="hover:text-white transition">
                    Patient Vault Registration
                  </Link>
                </li>
                <li>
                  <Link to="/shared-portal" className="hover:text-white transition">
                    Doctor &amp; PranSetu Emergency Portal
                  </Link>
                </li>
                <li>
                  <Link to="/auth?role=provider" className="hover:text-white transition">
                    Ambulance Provider Portal
                  </Link>
                </li>
                <li>
                  <Link to="/driver-login" className="hover:text-white transition">
                    Ambulance Driver Login
                  </Link>
                </li>
                <li className="pt-2 flex items-center gap-4 text-xs">
                  <button
                    type="button"
                    onClick={() => setPolicyModal('privacy')}
                    className="text-slate-300 hover:text-white underline underline-offset-4 transition"
                  >
                    Privacy Policy
                  </button>
                  <button
                    type="button"
                    onClick={() => setPolicyModal('terms')}
                    className="text-slate-300 hover:text-white underline underline-offset-4 transition"
                  >
                    Terms &amp; Conditions
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-8 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
            <p>
              &copy; {new Date().getFullYear()} MediVault + AyuRaksha. Integrated Healthcare &amp; PranSetu Emergency Ecosystem.
            </p>
            <p className="flex items-center gap-1">
              Built for accessible care &amp; rapid response <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
            </p>
          </div>
        </div>
      </footer>

      {/* Privacy Policy / Terms Modal */}
      {policyModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/70 backdrop-blur-sm p-4"
          onClick={() => setPolicyModal(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="policy-modal-title"
        >
          <div
            className="bg-white text-navy-900 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 id="policy-modal-title" className="text-lg font-extrabold text-navy-900">
                {policyModal === 'privacy' ? 'Privacy Policy Overview' : 'Terms & Conditions'}
              </h3>
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                aria-label="Close dialog"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-navy-900 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {policyModal === 'privacy' ? (
              <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
                <p>
                  <strong className="text-navy-900">Account &amp; Record Ownership:</strong> Your MediVault medical records, prescriptions, and imaging uploads are scoped to your authenticated account and shared with clinicians only through explicit sharing flows.
                </p>
                <p>
                  <strong className="text-navy-900">PranSetu Emergency Access:</strong> Emergency QR passes expose only emergency-critical profile details (such as blood group, allergies, medications, and contacts) and can be regenerated at any time to revoke prior tokens.
                </p>
                <p>
                  <strong className="text-navy-900">Jagruti Community Monitoring:</strong> Area-level health alerts use spatially coarsened regional zones, minimum unique-reporter thresholds, and reporting delays so individual patient locations are never displayed.
                </p>
              </div>
            ) : (
              <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
                <p>
                  <strong className="text-navy-900">Clinical AI Disclaimer:</strong> AI-assisted scan analysis, report summaries, and preliminary health guidance are informational support tools for patients and healthcare professionals and do not constitute a medical diagnosis.
                </p>
                <p>
                  <strong className="text-navy-900">Emergency Dispatch:</strong> AyuRaksha SOS coordinates requests with participating ambulance providers and drivers. Always contact local emergency services if immediate life-saving intervention is required and dispatch coverage is unavailable.
                </p>
                <p>
                  <strong className="text-navy-900">Role Responsibilities:</strong> Users must provide accurate medical and emergency contact details, and healthcare providers must maintain valid verification credentials.
                </p>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                className="px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-bold hover:bg-navy-800 transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
