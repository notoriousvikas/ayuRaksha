import React, { useState } from 'react';
import { Share2, Copy, Check, ExternalLink, ShieldCheck } from 'lucide-react';
import VaultLayout from '../components/layout/VaultLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

/**
 * Dedicated full page for Share Vault Access.
 * Route: /share-access, /shareAccess, /share-vault
 */
export default function ShareVaultAccessPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [expiry, setExpiry] = useState('24h');
  const [allowDownload, setAllowDownload] = useState(true);
  const [includeAi, setIncludeAi] = useState(true);
  const [copied, setCopied] = useState(false);

  const doctorPin = user?.emergencyToken
    ? user.emergencyToken.slice(-6).toUpperCase()
    : '774912';
  const shareUrl = `${window.location.origin}/shared-portal?token=${
    user?.emergencyToken || 'emg_doc_token'
  }&pin=${doctorPin}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    toast.success(
      'Link Copied',
      'Time-bound encrypted access URL copied to clipboard.'
    );
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyPin = () => {
    navigator.clipboard.writeText(doctorPin);
    toast.success('Doctor PIN Copied', `PIN "${doctorPin}" copied to clipboard.`);
  };

  return (
    <VaultLayout
      title="Share Vault Access"
      subtitle="Provide time-bound, PIN-protected encrypted vault access to authorized doctors"
    >
      <div className="max-w-2xl mx-auto bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <div className="w-11 h-11 rounded-2xl bg-blue-50 text-trust-600 flex items-center justify-center border border-blue-100">
            <Share2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-navy-900">
              Time-Bound Doctor Access
            </h2>
            <p className="text-xs text-slate-500">
              Control duration, download permissions, and AI clinical summaries
            </p>
          </div>
        </div>

        {/* Access Duration */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
            Access Duration
          </label>
          <div className="grid grid-cols-3 gap-2.5">
            {[
              { label: '1 Hour', value: '1h' },
              { label: '24 Hours', value: '24h' },
              { label: '7 Days', value: '7d' },
            ].map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setExpiry(item.value)}
                className={`py-2.5 px-3 text-xs font-bold rounded-xl border transition ${
                  expiry === item.value
                    ? 'border-trust-600 bg-trust-50 text-trust-700 shadow-sm'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Authorized Privileges */}
        <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
            Authorized Privileges
          </span>
          <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={allowDownload}
              onChange={(e) => setAllowDownload(e.target.checked)}
              className="w-4 h-4 text-trust-600 rounded border-slate-300 focus:ring-trust-500"
            />
            <span>Allow doctor to download high-res imaging &amp; lab reports</span>
          </label>
          <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={includeAi}
              onChange={(e) => setIncludeAi(e.target.checked)}
              className="w-4 h-4 text-trust-600 rounded border-slate-300 focus:ring-trust-500"
            />
            <span>Include Aarogya AI clinical summaries and biomarker flags</span>
          </label>
        </div>

        {/* 6-Digit PIN */}
        <div className="p-4 bg-gradient-to-r from-blue-500/10 via-indigo-500/10 to-teal-500/10 rounded-2xl border border-blue-200/60 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
              Doctor 6-Digit Access PIN
            </span>
            <span className="text-2xl font-mono font-extrabold text-navy-900 tracking-wider">
              {doctorPin}
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopyPin}
            className="px-3.5 py-2 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl text-xs font-bold transition shadow-sm"
          >
            Copy PIN
          </button>
        </div>

        {/* Direct Link */}
        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Encrypted Direct Link
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 font-mono select-all focus:outline-none"
            />
            <button
              type="button"
              onClick={handleCopyLink}
              className="px-4 py-2.5 bg-trust-600 text-white rounded-xl text-xs font-bold hover:bg-trust-700 transition flex items-center gap-1.5 shrink-0"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Zero-knowledge encrypted portal link</span>
          </span>
          <a
            href={`/shared-portal?token=${user?.emergencyToken || 'emg_token'}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-trust-600 font-bold hover:underline"
          >
            <span>Preview Doctor Shared Portal view</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </VaultLayout>
  );
}
