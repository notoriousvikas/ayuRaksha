import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ScanLine, Search, UploadCloud } from 'lucide-react';
import VaultLayout from '../components/layout/VaultLayout';
import RecordCard from '../components/dashboard/RecordCard';
import { useVault } from '../context/VaultContext';
import { MedicalRecord } from '../types';

/**
 * Dedicated page for Imaging Scans & X-Rays.
 * Route: /imagingScans, /imaging, /scans, /imaging-scans
 */
export default function ImagingScansPage() {
  const navigate = useNavigate();
  const {
    imagingRecords,
    loadingData,
    removeRecord,
    updateRecord,
    setUploadModalOpen,
  } = useVault();

  const [searchQuery, setSearchQuery] = useState('');

  const filteredScans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return imagingRecords;
    return imagingRecords.filter((rec) => {
      const haystack = [
        rec.title,
        rec.category,
        rec.parsedData?.summary,
        rec.parsedData?.aiAnalysis,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [imagingRecords, searchQuery]);

  const handleOpenRecord = (record: MedicalRecord) => {
    const recordId = record._id || record.id;
    if (recordId) {
      navigate(`/records/${recordId}`);
    }
  };

  return (
    <VaultLayout
      title="Imaging & X-Rays"
      subtitle={`Radiographs, chest X-rays, CT & MRI scans (${imagingRecords.length})`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-violet-50 text-violet-700 border border-violet-200 text-xs font-bold w-fit">
          <ScanLine className="w-3.5 h-3.5" />
          <span>AI Radiology & Chest X-Ray Triage Enabled</span>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search scans & X-rays..."
            className="w-full pl-9 pr-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-trust-500/30 focus:border-trust-500 transition"
          />
        </div>
      </div>

      {loadingData ? (
        <div className="py-16 flex flex-col items-center justify-center text-slate-500 gap-3 bg-white rounded-2xl border border-slate-200/80">
          <div className="w-8 h-8 border-4 border-trust-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium">Loading imaging records...</p>
        </div>
      ) : filteredScans.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-3">
          <ScanLine className="w-10 h-10 text-violet-300 mx-auto" />
          <p className="text-slate-700 font-bold">No imaging or X-ray scans found</p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Upload a Chest X-Ray, CT, MRI, or ultrasound scan to run AI radiology analysis and store it securely.
          </p>
          <button
            type="button"
            onClick={() => setUploadModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-trust-600 text-white text-sm font-bold hover:bg-trust-700 transition"
          >
            <UploadCloud className="w-4 h-4" />
            <span>Upload Scan / X-Ray</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredScans.map((record) => (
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
