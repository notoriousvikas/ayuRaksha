import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Search, UploadCloud } from 'lucide-react';
import VaultLayout from '../components/layout/VaultLayout';
import RecordCard from '../components/dashboard/RecordCard';
import { useVault, isImagingRecord } from '../context/VaultContext';
import { MedicalRecord } from '../types';

const FILTER_TABS = [
  { key: 'all', label: 'All' },
  { key: 'lab', label: 'Lab Reports' },
  { key: 'prescription', label: 'Prescriptions' },
  { key: 'imaging', label: 'Imaging & Scans' },
  { key: 'discharge', label: 'Discharge Summaries' },
] as const;

type FilterKey = (typeof FILTER_TABS)[number]['key'];

function matchesCategoryFilter(record: MedicalRecord, filter: FilterKey): boolean {
  if (filter === 'all') return true;
  const cat = (record.category || '').toLowerCase();
  const title = (record.title || '').toLowerCase();

  if (filter === 'lab') {
    return cat.includes('lab') || cat.includes('blood') || title.includes('lab');
  }
  if (filter === 'prescription') {
    return cat.includes('prescription') || cat.includes('rx');
  }
  if (filter === 'imaging') {
    return isImagingRecord(record);
  }
  if (filter === 'discharge') {
    return cat.includes('discharge') || title.includes('discharge') || cat.includes('summary');
  }
  return true;
}

export default function MedicalRecordsPage() {
  const navigate = useNavigate();
  const {
    records,
    loadingData,
    removeRecord,
    updateRecord,
    setUploadModalOpen,
  } = useVault();

  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      if (!matchesCategoryFilter(rec, activeFilter)) return false;
      if (!q) return true;
      const haystack = [
        rec.title,
        rec.category,
        rec.doctorName,
        rec.hospitalName,
        rec.parsedData?.summary,
        rec.parsedData?.aiAnalysis,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [records, activeFilter, searchQuery]);

  const handleOpenRecord = (record: MedicalRecord) => {
    const recordId = record._id || record.id;
    if (recordId) {
      navigate(`/records/${recordId}`);
    }
  };

  return (
    <VaultLayout
      title="Medical Records Vault"
      subtitle={`Stored & verified clinical documents (${records.length})`}
    >
      {/* Category Filter Pills & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          {FILTER_TABS.map((tab) => {
            const isActive = activeFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveFilter(tab.key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                  isActive
                    ? 'bg-navy-900 text-white shadow-sm'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-navy-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search records..."
            className="w-full pl-9 pr-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-trust-500/30 focus:border-trust-500 transition"
          />
        </div>
      </div>

      {/* Records Grid */}
      {loadingData ? (
        <div className="py-16 flex flex-col items-center justify-center text-slate-500 gap-3 bg-white rounded-2xl border border-slate-200/80">
          <div className="w-8 h-8 border-4 border-trust-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium">Loading your health vault...</p>
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-3">
          <FileText className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-slate-700 font-bold">
            {searchQuery || activeFilter !== 'all'
              ? 'No matching records found'
              : 'No medical records yet'}
          </p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {searchQuery || activeFilter !== 'all'
              ? 'Try clearing your search or selecting another category filter.'
              : 'Upload lab reports, scans, or prescriptions to store them securely in your vault.'}
          </p>
          <button
            type="button"
            onClick={() => setUploadModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-trust-600 text-white text-sm font-bold hover:bg-trust-700 transition"
          >
            <UploadCloud className="w-4 h-4" />
            <span>Upload Record</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredRecords.map((record) => (
            <RecordCard
              key={record._id || record.id}
              record={record}
              onView={handleOpenRecord}
              onDeleted={removeRecord}
              onAnalyzed={updateRecord}
            />
          ))}
        </div>
      )}
    </VaultLayout>
  );
}
