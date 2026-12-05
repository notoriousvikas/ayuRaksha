import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Pill,
  ArrowRight,
  Eye,
  X,
  Sparkles,
  RefreshCw,
  CheckCircle2,
} from 'lucide-react';
import { Prescription } from '../../../types';
import { prescriptionsApi } from '../../../api/prescriptions';
import { useToast } from '../../../context/ToastContext';
import FormattedAiText from '../../common/FormattedAiText';

interface CurrentPrescriptionsCardProps {
  prescriptions: Prescription[];
  loading?: boolean;
  onPrescriptionUpdated?: (rx: Prescription) => void;
}

export default function CurrentPrescriptionsCard({
  prescriptions,
  loading = false,
  onPrescriptionUpdated,
}: CurrentPrescriptionsCardProps) {
  const navigate = useNavigate();
  const toast = useToast();

  const [selectedRx, setSelectedRx] = useState<Prescription | null>(null);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [aiReportText, setAiReportText] = useState<string | null>(null);

  // Flatten medications with their parent prescription context for quick scanning,
  // while keeping prescription reference for "View Details"
  const medicationRows = React.useMemo(() => {
    const rows: Array<{
      key: string;
      rx: Prescription;
      medName: string;
      dosage: string;
      frequency: string;
      doctorName: string;
      dateStr: string;
      status: 'active' | 'completed';
    }> = [];

    for (const rx of prescriptions) {
      const rxId = rx._id || rx.id || '';
      const status: 'active' | 'completed' =
        rx.status === 'completed' ? 'completed' : 'active';
      const rawDate = rx.date || rx.createdAt;
      const dateStr = rawDate
        ? new Date(rawDate).toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })
        : 'Recent';
      const doctorName = rx.doctorName || 'Attending Physician';

      const meds = Array.isArray(rx.medications) ? rx.medications : [];
      if (meds.length === 0) {
        rows.push({
          key: rxId,
          rx,
          medName: rx.title || rx.diagnosis || 'Prescription Regimen',
          dosage: 'As prescribed',
          frequency: 'See details',
          doctorName,
          dateStr,
          status,
        });
      } else {
        meds.forEach((med, idx) => {
          rows.push({
            key: `${rxId}-${idx}`,
            rx,
            medName: med.name || 'Medication',
            dosage: med.dosage || 'As directed',
            frequency: med.frequency || 'Daily',
            doctorName,
            dateStr,
            status,
          });
        });
      }
    }

    // Prioritize active medications first
    rows.sort((a, b) => {
      if (a.status === b.status) return 0;
      return a.status === 'active' ? -1 : 1;
    });

    return rows;
  }, [prescriptions]);

  const handleAnalyzeRx = async (rx: Prescription) => {
    const id = rx._id || rx.id;
    if (!id) return;
    setAnalyzingId(id);
    try {
      const res = await prescriptionsApi.analyzePrescription(id);
      const analysis = res?.data?.analysis || res?.data?.parsedData?.aiAnalysis;
      if (analysis) {
        setAiReportText(analysis);
      }
      toast.success(
        'AI Safety Check Complete',
        'Aarogya AI evaluated drug interactions and dosage guidance.'
      );
      if (onPrescriptionUpdated && res?.data?._id) {
        onPrescriptionUpdated(res.data);
      }
    } catch (err: any) {
      toast.error('AI Check Failed', err.message || 'Could not analyze prescription.');
    } finally {
      setAnalyzingId(null);
    }
  };

  return (
    <>
      <section className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-6 flex flex-col justify-between h-full">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shrink-0">
              <Pill className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-navy-900">
                Current Prescriptions &amp; Medications
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                Active dosage regimens &amp; prescribing physicians
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/aiPrescriptions')}
            className="text-xs font-extrabold text-trust-600 hover:text-trust-700 transition shrink-0"
          >
            + Manage
          </button>
        </div>

        {/* Body */}
        {loading ? (
          <div className="space-y-2.5 animate-pulse flex-1">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-2xl border border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-slate-200" />
                  <div className="space-y-1.5">
                    <div className="h-3.5 w-32 bg-slate-200 rounded" />
                    <div className="h-3 w-44 bg-slate-100 rounded" />
                  </div>
                </div>
                <div className="h-5 w-14 bg-slate-200 rounded-full" />
              </div>
            ))}
          </div>
        ) : medicationRows.length === 0 ? (
          <div className="flex-1 rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-7 text-center flex flex-col items-center justify-center gap-2.5">
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center">
              <Pill className="w-5 h-5" />
            </div>
            <p className="text-sm font-extrabold text-navy-900">
              No active prescriptions
            </p>
            <p className="text-xs text-slate-500 max-w-xs">
              Add your prescribed medications to track dosages and run Aarogya AI drug safety checks.
            </p>
            <button
              type="button"
              onClick={() => navigate('/aiPrescriptions')}
              className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-trust-600 hover:bg-trust-700 text-white text-xs font-bold transition"
            >
              <span>Add Prescription</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 flex-1">
            {medicationRows.slice(0, 4).map((row) => (
              <div
                key={row.key}
                className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                      row.status === 'active'
                        ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
                        : 'bg-slate-100 text-slate-500 border-slate-200'
                    }`}
                  >
                    <Pill className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-extrabold text-navy-900 truncate">
                      {row.medName}
                    </h4>
                    <p className="text-xs text-slate-500 truncate">
                      <span className="font-semibold text-slate-700">{row.dosage}</span>
                      {' • '}
                      {row.frequency}
                      {' • '}
                      <span>{row.doctorName}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
                      row.status === 'active'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {row.status}
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      setAiReportText(row.rx.parsedData?.aiAnalysis || null);
                      setSelectedRx(row.rx);
                    }}
                    title="View Prescription Details"
                    className="p-1.5 rounded-lg text-trust-600 hover:bg-trust-50 transition"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Footer */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
          <span className="text-slate-400 font-medium">
            {prescriptions.length} prescription{prescriptions.length === 1 ? '' : 's'} on file
          </span>
          <button
            type="button"
            onClick={() => navigate('/aiPrescriptions')}
            className="inline-flex items-center gap-1 font-extrabold text-trust-600 hover:text-trust-700 transition"
          >
            <span>View All Prescriptions</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* Prescription Details Modal */}
      {selectedRx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center">
                  <Pill className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-navy-900">
                    Prescription Details
                  </h3>
                  <p className="text-xs text-slate-500">
                    Prescribed by {selectedRx.doctorName || 'Physician'} &bull;{' '}
                    {selectedRx.date || selectedRx.createdAt
                      ? new Date(
                          selectedRx.date || selectedRx.createdAt || ''
                        ).toLocaleDateString()
                      : 'Recent'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedRx(null);
                  setAiReportText(null);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedRx.diagnosis && (
              <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3 text-xs">
                <span className="font-bold text-slate-500 uppercase text-[10px] tracking-wider block">
                  Clinical Indication
                </span>
                <p className="font-bold text-navy-900 mt-0.5">{selectedRx.diagnosis}</p>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                Medications
              </p>
              {(selectedRx.medications || []).map((med, i) => (
                <div
                  key={i}
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-navy-900">{med.name}</span>
                    <span className="px-2 py-0.5 rounded-md bg-sky-50 text-trust-700 font-bold text-[11px]">
                      {med.dosage}
                    </span>
                  </div>
                  <p className="text-slate-600">
                    Frequency: <strong className="text-navy-900">{med.frequency}</strong>
                    {med.duration ? ` • Duration: ${med.duration}` : ''}
                  </p>
                  {med.instructions && (
                    <p className="text-[11px] text-slate-500 italic">{med.instructions}</p>
                  )}
                </div>
              ))}
            </div>

            {aiReportText && (
              <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-indigo-800">
                  <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                  <span>Aarogya AI Safety Check</span>
                </div>
                <div className="text-xs text-indigo-950 leading-relaxed">
                  <FormattedAiText text={aiReportText} />
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={analyzingId === (selectedRx._id || selectedRx.id)}
                onClick={() => handleAnalyzeRx(selectedRx)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold transition disabled:opacity-50"
              >
                {analyzingId === (selectedRx._id || selectedRx.id) ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>Run Aarogya AI Safety Check</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedRx(null);
                  navigate('/aiPrescriptions');
                }}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-trust-600 hover:bg-trust-700 text-white text-xs font-bold transition"
              >
                <span>Open Prescriptions</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
