import React, { useState, useEffect } from 'react';
import {
  QrCode,
  Copy,
  Check,
  Stethoscope,
  RefreshCw,
  Download,
  ShieldCheck,
} from 'lucide-react';
import VaultLayout from '../components/layout/VaultLayout';
import { consultationsApi } from '../api/consultations';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { User } from '../types';

/**
 * Dedicated full page for Doctor Registration QR (Patient Consultation QR).
 * Route: /doctor-qr, /doctorQr, /doctor-registration-qr
 */
export default function DoctorRegistrationQRPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [patientId, setPatientId] = useState('');
  const [patientCode, setPatientCode] = useState('');
  const [patientInfo, setPatientInfo] = useState<User | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    const loadQR = async () => {
      try {
        const res = await consultationsApi.getPatientQR();
        if (isMounted && res.data) {
          setQrDataUrl(res.data.qrCodeDataUrl || '');
          setPatientId(res.data.patientId || user?._id || '');
          setPatientCode(
            res.data.patientCode ||
              (user?._id ? user._id.slice(-8).toUpperCase() : 'PATIENT')
          );
          setPatientInfo(res.data.patient || user);
        }
      } catch (err) {
        console.warn('Could not fetch patient registration QR code:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadQR();
    return () => {
      isMounted = false;
    };
  }, [user]);

  const handleCopyCode = () => {
    const textToCopy = patientId || patientCode;
    if (!textToCopy) return;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    toast.success('Code Copied', 'Patient registration ID copied to clipboard.');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadQR = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `${patientInfo?.name || user?.name || 'patient'}-registration-qr.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('QR Downloaded', 'Registration QR image saved to your device.');
  };

  return (
    <VaultLayout
      title="Doctor Registration QR"
      subtitle="Present this QR to your doctor to instantly register under their consultation roster"
    >
      <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          {/* Left: QR Code Box */}
          <div className="bg-gradient-to-b from-slate-50 to-slate-100/70 p-6 rounded-2xl border border-slate-200 flex flex-col items-center text-center">
            {loading ? (
              <div className="w-52 h-52 flex items-center justify-center">
                <RefreshCw className="w-7 h-7 animate-spin text-trust-600" />
              </div>
            ) : qrDataUrl ? (
              <div className="p-3.5 bg-white rounded-2xl shadow-md border border-slate-200/80 inline-block">
                <img
                  src={qrDataUrl}
                  alt="Patient Registration QR Code"
                  className="w-48 h-48 object-contain rounded-xl"
                />
              </div>
            ) : (
              <div className="w-48 h-48 bg-white rounded-2xl border border-dashed border-slate-300 flex items-center justify-center text-slate-400 text-xs p-4">
                QR Code could not be loaded
              </div>
            )}

            <div className="mt-4 inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-800 rounded-full border border-emerald-200 text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Ready for Doctor Scan</span>
            </div>
          </div>

          {/* Right: Patient Details & Actions */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-trust-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-trust-600/20">
                <QrCode className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-navy-900">
                  Patient Registration Pass
                </h2>
                <p className="text-xs text-slate-500">
                  One-scan onboarding for clinics & hospitals
                </p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-trust-700 bg-trust-100/70 px-2 py-0.5 rounded">
                  Patient Profile
                </span>
                <h3 className="text-base font-black text-navy-900 mt-1">
                  {patientInfo?.name || user?.name || 'Patient'}
                </h3>
                <p className="text-xs text-slate-500">
                  Blood Group:{' '}
                  <strong className="text-slate-700">
                    {patientInfo?.bloodGroup || user?.bloodGroup || 'O+'}
                  </strong>{' '}
                  &bull; Age: {patientInfo?.age || user?.age || 'Adult'}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-trust-50 text-trust-600 flex items-center justify-center border border-trust-200/70">
                <Stethoscope className="w-5 h-5" />
              </div>
            </div>

            {(patientCode || patientId) && (
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                    Patient Registration ID
                  </span>
                  <span className="text-xs font-mono font-bold text-navy-900 truncate block">
                    {patientId || patientCode}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold transition flex items-center gap-1 shrink-0"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            )}

            <p className="text-xs text-slate-600 leading-relaxed flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                Your doctor scans this QR with their AyuRaksha scanner to link your profile for secure consultations and encrypted record sharing.
              </span>
            </p>

            {qrDataUrl && (
              <button
                type="button"
                onClick={handleDownloadQR}
                className="w-full py-2.5 px-4 rounded-xl bg-trust-600 hover:bg-trust-700 text-white text-sm font-bold transition flex items-center justify-center gap-2 shadow-sm"
              >
                <Download className="w-4 h-4" />
                <span>Save QR Image</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </VaultLayout>
  );
}
