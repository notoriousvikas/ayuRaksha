import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  Heart,
  Phone,
  RefreshCw,
  Printer,
  ExternalLink,
  AlertTriangle,
  QrCode,
  UserPen,
} from 'lucide-react';
import VaultLayout from '../components/layout/VaultLayout';
import { emergencyApi } from '../api/emergency';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useVault } from '../context/VaultContext';

/**
 * Dedicated full page for PranaSetu Emergency QR Pass.
 * Route: /pranaSetu, /pranasetu, /prana-setu
 */
export default function PranaSetuPage() {
  const { user, updateUserData } = useAuth();
  const { setEditProfileOpen, setSosModalOpen } = useVault();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [emergencyToken, setEmergencyToken] = useState(user?.emergencyToken || '');
  const [regenerating, setRegenerating] = useState(false);

  useEffect(() => {
    let mounted = true;
    const fetchQR = async () => {
      setLoading(true);
      try {
        const res = await emergencyApi.getQRCode();
        if (mounted && res.data) {
          setQrDataUrl(res.data.qrCodeDataUrl || '');
          setEmergencyToken(res.data.emergencyToken || '');
        }
      } catch (err: any) {
        console.warn('Could not load emergency QR:', err?.message);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    fetchQR();
    return () => {
      mounted = false;
    };
  }, []);

  const handleRegenerateToken = async () => {
    if (
      !window.confirm(
        'Regenerating will revoke and invalidate previous QR codes printed or shared. Proceed?'
      )
    ) {
      return;
    }
    setRegenerating(true);
    try {
      const res = await emergencyApi.regenerateToken();
      if (res.data) {
        setQrDataUrl(res.data.qrCodeDataUrl || '');
        setEmergencyToken(res.data.emergencyToken || '');
        toast.success(
          'Token Regenerated',
          'A fresh cryptographic PranaSetu pass has been generated.'
        );
        updateUserData({ emergencyToken: res.data.emergencyToken });
      }
    } catch (err: any) {
      toast.error(
        'Regeneration Failed',
        err?.message || 'Could not update emergency token.'
      );
    } finally {
      setRegenerating(false);
    }
  };

  const bloodGroup =
    typeof user?.bloodGroup === 'string' && user.bloodGroup.trim()
      ? user.bloodGroup
      : 'O+';

  const rawAllergies = user?.allergies;
  const allergies: string[] = Array.isArray(rawAllergies)
    ? rawAllergies
        .map((a: any) => (typeof a === 'string' ? a : a?.name || a?.label || ''))
        .filter(Boolean)
    : typeof rawAllergies === 'string' && rawAllergies.trim()
    ? rawAllergies.split(',').map((s) => s.trim()).filter(Boolean)
    : [];
  const displayAllergies = allergies.length ? allergies : ['None reported'];

  const rawConditions =
    user?.emergencyInfo?.criticalConditions || user?.chronicConditions;
  const criticalConditions: string[] = Array.isArray(rawConditions)
    ? rawConditions
        .map((c: any) => (typeof c === 'string' ? c : c?.name || c?.label || ''))
        .filter(Boolean)
    : typeof rawConditions === 'string' && rawConditions.trim()
    ? rawConditions.split(',').map((s) => s.trim()).filter(Boolean)
    : [];
  const displayConditions = criticalConditions.length
    ? criticalConditions
    : ['No critical conditions listed'];

  const notes =
    typeof user?.emergencyInfo?.notes === 'string' && user.emergencyInfo.notes.trim()
      ? user.emergencyInfo.notes
      : 'Keep emergency medical profile updated for first-responder triage.';

  const firstContact = Array.isArray((user as any)?.emergencyContacts)
    ? (user as any).emergencyContacts[0]
    : user?.emergencyContact;
  const physician = user?.emergencyInfo?.primaryPhysician || {};
  const contactName =
    (typeof firstContact?.name === 'string' && firstContact.name.trim()) ||
    (typeof physician?.name === 'string' && physician.name.trim()) ||
    'Not specified';
  const contactPhone =
    (typeof firstContact?.phone === 'string' && firstContact.phone.trim()) ||
    (typeof physician?.phone === 'string' && physician.phone.trim()) ||
    'N/A';

  return (
    <VaultLayout
      title="PranaSetu Emergency Pass"
      subtitle="Live cryptographic QR pass for paramedics & first-responder triage"
      headerExtra={
        <button
          type="button"
          onClick={() => setSosModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-extrabold shadow-sm transition"
        >
          <ShieldAlert className="w-4 h-4" />
          <span>Trigger SOS</span>
        </button>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Live QR Card */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 flex flex-col items-center text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 text-rose-600 border border-rose-200 text-xs font-extrabold uppercase tracking-wider mb-4">
            <QrCode className="w-3.5 h-3.5" />
            <span>PranaSetu Live Pass</span>
          </div>

          <div className="bg-gradient-to-b from-slate-50 to-slate-100/70 p-6 rounded-2xl border border-slate-200 w-full flex flex-col items-center">
            {loading ? (
              <div className="w-52 h-52 flex items-center justify-center">
                <RefreshCw className="w-7 h-7 animate-spin text-trust-600" />
              </div>
            ) : qrDataUrl ? (
              <div className="p-3.5 bg-white rounded-2xl shadow-md border border-slate-200/80 inline-block">
                <img
                  src={qrDataUrl}
                  alt="PranaSetu Emergency QR Code"
                  className="w-48 h-48 object-contain rounded-xl"
                />
              </div>
            ) : (
              <div className="w-48 h-48 bg-white rounded-2xl border border-dashed border-slate-300 flex items-center justify-center text-slate-400 text-xs p-4">
                QR Code unavailable right now
              </div>
            )}

            <p className="mt-4 text-xs text-slate-600 max-w-xs leading-relaxed">
              First responders can scan this QR code without logging in to view your life-saving medical summary.
            </p>
          </div>

          <div className="w-full mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
            >
              <Printer className="w-4 h-4" />
              <span>Print Card</span>
            </button>
            <button
              type="button"
              onClick={handleRegenerateToken}
              disabled={regenerating}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${regenerating ? 'animate-spin' : ''}`} />
              <span>{regenerating ? 'Updating...' : 'Regenerate QR'}</span>
            </button>
          </div>

          {emergencyToken && (
            <a
              href={`/emergency/${emergencyToken}`}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-trust-600 hover:underline"
            >
              <span>Preview Public Emergency Page</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        {/* Right: Critical Triage Details */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-5">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100">
                <Heart className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-navy-900">
                  Critical First-Responder Profile
                </h2>
                <p className="text-xs text-slate-500">
                  Displayed immediately when paramedics scan your PranaSetu QR
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEditProfileOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
            >
              <UserPen className="w-3.5 h-3.5 text-trust-600" />
              <span>Edit Info</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-100">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-500 block">
                Blood Group
              </span>
              <span className="text-2xl font-black text-rose-700 mt-1 block">
                {bloodGroup}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-100">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-600 block">
                Known Allergies
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {displayAllergies.map((item, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-0.5 rounded-full bg-white text-amber-800 border border-amber-200 text-xs font-bold"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
              <span>Critical Conditions</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {displayConditions.map((cond, idx) => (
                <span
                  key={idx}
                  className="px-3 py-1 rounded-xl bg-white border border-slate-200 text-xs font-bold text-navy-900"
                >
                  {cond}
                </span>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1">
              Emergency Triage Notes
            </span>
            <p className="text-sm text-slate-700 leading-relaxed">{notes}</p>
          </div>

          <div className="p-4 rounded-2xl bg-sky-50/60 border border-sky-100 flex items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-sky-600 block">
                Primary Physician / Emergency Contact
              </span>
              <p className="text-sm font-bold text-navy-900 mt-0.5">
                {contactName}
              </p>
              <p className="text-xs text-slate-600">
                {contactPhone}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-white text-sky-600 border border-sky-200 flex items-center justify-center shrink-0">
              <Phone className="w-4 h-4" />
            </div>
          </div>
        </div>
      </div>
    </VaultLayout>
  );
}
