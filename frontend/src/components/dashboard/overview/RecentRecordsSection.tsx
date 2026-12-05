import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Activity,
  Pill,
  ScanLine,
  Lock,
  Sparkles,
  Eye,
  Download,
  ArrowRight,
  UploadCloud,
  RefreshCw,
} from 'lucide-react';
import { MedicalRecord } from '../../../types';
import { isImagingRecord } from '../../../context/VaultContext';
import { recordsApi } from '../../../api/records';
import { useToast } from '../../../context/ToastContext';

interface RecentRecordsSectionProps {
  records: MedicalRecord[];
  loading?: boolean;
  onUploadRecord: () => void;
  onOpenAiWithRecord: (record: MedicalRecord) => void;
  onRecordAnalyzed: (record: MedicalRecord) => void;
}

const CATEGORY_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'lab', label: 'Lab Reports' },
  { key: 'imaging', label: 'Imaging & Scans' },
  { key: 'prescription', label: 'Prescriptions' },
  { key: 'discharge', label: 'Discharge Summaries' },
] as const;

type FilterKey = (typeof CATEGORY_FILTERS)[number]['key'];

function matchesFilter(record: MedicalRecord, filter: FilterKey): boolean {
  if (filter === 'all') return true;
  const cat = (record.category || '').toLowerCase();
  const title = (record.title || '').toLowerCase();

  if (filter === 'lab') {
    return cat.includes('lab') || cat.includes('blood') || title.includes('lab');
  }
  if (filter === 'imaging') {
    return isImagingRecord(record);
  }
  if (filter === 'prescription') {
    return cat.includes('prescription') || cat.includes('rx');
  }
  if (filter === 'discharge') {
    return (
      cat.includes('discharge') ||
      title.includes('discharge') ||
      cat.includes('summary')
    );
  }
  return true;
}

function getRecordIcon(record: MedicalRecord) {
  const cat = (record.category || '').toLowerCase();
  if (isImagingRecord(record)) {
    return {
      Icon: ScanLine,
      wrap: 'bg-violet-50 text-violet-600 border-violet-200',
    };
  }
  if (cat.includes('lab') || cat.includes('blood')) {
    return {
      Icon: Activity,
      wrap: 'bg-trust-50 text-trust-600 border-trust-200',
    };
  }
  if (cat.includes('prescription') || cat.includes('rx')) {
    return {
      Icon: Pill,
      wrap: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    };
  }
  return {
    Icon: FileText,
    wrap: 'bg-slate-100 text-slate-600 border-slate-200',
  };
}

export default function RecentRecordsSection({
  records,
  loading = false,
  onUploadRecord,
  onOpenAiWithRecord,
  onRecordAnalyzed,
}: RecentRecordsSectionProps) {
  const navigate = useNavigate();
  const toast = useToast();
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);

  const filteredRecords = useMemo(() => {
    return records.filter((rec) => matchesFilter(rec, activeFilter)).slice(0, 4);
  }, [records, activeFilter]);

  const handleRunOrViewAi = async (
    e: React.MouseEvent,
    record: MedicalRecord,
    hasAi: boolean
  ) => {
    e.stopPropagation();
    const recordId = record._id || record.id;
    if (!recordId) return;

    if (hasAi) {
      onOpenAiWithRecord(record);
      return;
    }

    setAnalyzingId(recordId);
    try {
      const res = await recordsApi.analyzeRecord(recordId);
      const updated = res?.data?.record || res?.data || { ...record, _id: recordId };
      onRecordAnalyzed(updated);
      toast.success(
        'AI Analysis Complete',
        'Aarogya AI extracted a clinical summary for this record.'
      );
      onOpenAiWithRecord(updated);
    } catch (err: any) {
      toast.error(
        'AI Analysis Failed',
        err.message || 'Could not analyze record right now.'
      );
    } finally {
      setAnalyzingId(null);
    }
  };

  return (
    <section className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-6 flex flex-col justify-between h-full">
      <div>
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-trust-50 text-trust-600 border border-trust-100 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-navy-900">
                Recent Medical Records &amp; Reports
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                Encrypted clinical reports, scans &amp; AI-analyzed documents
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onUploadRecord}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 text-xs font-bold transition"
          >
            <UploadCloud className="w-3.5 h-3.5 text-trust-600" />
            <span>Upload</span>
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 flex-wrap mb-4">
          {CATEGORY_FILTERS.map((tab) => {
            const active = activeFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveFilter(tab.key)}
                className={`px-3 py-1 rounded-full text-[11px] font-bold transition ${
                  active
                    ? 'bg-navy-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Records Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 animate-pulse">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl border border-slate-100 bg-slate-50/70 space-y-2.5"
              >
                <div className="h-3.5 w-24 bg-slate-200 rounded" />
                <div className="h-4 w-40 bg-slate-200 rounded" />
                <div className="h-3 w-28 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-7 text-center flex flex-col items-center justify-center gap-2.5">
            <FileText className="w-8 h-8 text-slate-300" />
            <p className="text-sm font-extrabold text-navy-900">
              {activeFilter === 'all'
                ? 'No medical records uploaded yet'
                : 'No records in this category'}
            </p>
            <p className="text-xs text-slate-500 max-w-xs">
              {activeFilter === 'all'
                ? 'Upload lab reports, X-rays, prescriptions, or discharge summaries to unlock AI analysis.'
                : 'Try another filter or upload a new clinical document.'}
            </p>
            <button
              type="button"
              onClick={onUploadRecord}
              className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-trust-600 hover:bg-trust-700 text-white text-xs font-bold transition"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>Upload Record</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            {filteredRecords.map((rec) => {
              const recId = rec._id || rec.id || '';
              const { Icon, wrap } = getRecordIcon(rec);
              const hasAi = Boolean(
                rec.parsedData?.aiAnalysis ||
                  rec.parsedData?.summary ||
                  rec.parsedData?.xrayAnalysis ||
                  rec.aiAnalysis ||
                  rec.xrayAnalysis
              );
              const rawDate = rec.uploadDate || rec.date || rec.createdAt;
              const dateLabel = rawDate
                ? new Date(rawDate).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })
                : 'Recent';

              return (
                <div
                  key={recId}
                  onClick={() => recId && navigate(`/records/${recId}`)}
                  className="p-4 rounded-2xl border border-slate-200/80 bg-white hover:border-trust-300 hover:shadow-sm transition cursor-pointer flex flex-col justify-between gap-3 group"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${wrap}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-extrabold text-navy-900 group-hover:text-trust-600 transition-colors truncate">
                        {rec.title || 'Untitled Document'}
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {rec.category || 'Record'} &bull; {dateLabel}
                      </p>
                    </div>
                  </div>

                  {/* Status & Clean Actions */}
                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    {hasAi ? (
                      <button
                        type="button"
                        onClick={(e) => handleRunOrViewAi(e, rec, true)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/80 text-[10px] font-bold hover:bg-indigo-100 transition"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>AI Analyzed</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={analyzingId === recId}
                        onClick={(e) => handleRunOrViewAi(e, rec, false)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[10px] font-bold hover:bg-emerald-100 transition"
                      >
                        {analyzingId === recId ? (
                          <RefreshCw className="w-3 h-3 animate-spin" />
                        ) : (
                          <Lock className="w-3 h-3" />
                        )}
                        <span>{analyzingId === recId ? 'Analyzing...' : 'Encrypted'}</span>
                      </button>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (recId) navigate(`/records/${recId}`);
                        }}
                        title="View Record"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-trust-600 hover:bg-trust-50 transition"
                      >
                        <Eye className="w-4 h-4" />
                      </button>

                      {rec.fileUrl && (
                        <a
                          href={rec.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          title="Download Record"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition"
                        >
                          <Download className="w-4 h-4" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
        <span className="text-slate-400 font-medium">
          {records.length} total document{records.length === 1 ? '' : 's'} in Medical Records Vault
        </span>
        <button
          type="button"
          onClick={() => navigate('/medicalRecords')}
          className="inline-flex items-center gap-1 font-extrabold text-trust-600 hover:text-trust-700 transition"
        >
          <span>View All Records</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </section>
  );
}
