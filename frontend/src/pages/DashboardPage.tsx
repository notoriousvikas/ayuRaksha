import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Pill,
  Activity,
  UserPen,
  QrCode,
  UploadCloud,
  RefreshCw,
} from 'lucide-react';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';
import OverviewStats from '../components/dashboard/OverviewStats';
import QuickActions from '../components/dashboard/QuickActions';
import RecordCard from '../components/dashboard/RecordCard';
import PrescriptionsList from '../components/dashboard/PrescriptionsList';
import MedicalTimeline from '../components/dashboard/MedicalTimeline';
import UploadRecordModal from '../components/dashboard/UploadRecordModal';
import SplitRecordViewerModal from '../components/records/SplitRecordViewerModal';
import EmergencyQRModal from '../components/dashboard/EmergencyQRModal';
import ShareAccessModal from '../components/dashboard/ShareAccessModal';
import EditProfileModal from '../components/profile/EditProfileModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { recordsApi } from '../api/records';
import { prescriptionsApi } from '../api/prescriptions';
import { timelineApi } from '../api/timeline';
import { MedicalRecord, Prescription, TimelineEvent, User } from '../types';

interface DashboardPageProps {
  defaultView?: 'grid' | 'prescriptions' | 'timeline';
  defaultTab?: string;
  defaultEmergencyOpen?: boolean;
}

export default function DashboardPage({
  defaultView = 'grid',
  defaultTab = 'all',
  defaultEmergencyOpen = false,
}: DashboardPageProps) {
  const { user, isAuthenticated, isLoading, updateUserData } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [activeView, setActiveView] = useState<'grid' | 'prescriptions' | 'timeline'>(defaultView);
  const [categoryFilter, setCategoryFilter] = useState<string>(defaultTab);
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<MedicalRecord | null>(null);
  const [emergencyModalOpen, setEmergencyModalOpen] = useState(defaultEmergencyOpen);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);

  useEffect(() => {
    setActiveView(defaultView);
  }, [defaultView]);

  useEffect(() => {
    setCategoryFilter(defaultTab);
  }, [defaultTab]);

  useEffect(() => {
    if (defaultEmergencyOpen) {
      setEmergencyModalOpen(true);
    }
  }, [defaultEmergencyOpen]);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      navigate('/auth', { replace: true });
    }
  }, [isAuthenticated, isLoading, navigate]);

  const loadVaultData = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoadingData(true);
    try {
      const [recRes, rxRes, tlRes] = await Promise.all([
        recordsApi.getRecords().catch(() => ({ data: [] })),
        prescriptionsApi.getPrescriptions().catch(() => ({ data: [] })),
        timelineApi.getEvents().catch(() => ({ data: [] })),
      ]);
      setRecords(Array.isArray(recRes?.data) ? recRes.data : []);
      setPrescriptions(Array.isArray(rxRes?.data) ? rxRes.data : []);
      setTimelineEvents(Array.isArray(tlRes?.data) ? tlRes.data : []);
    } catch {
      toast.error('Failed to load vault data.');
    } finally {
      setLoadingData(false);
    }
  }, [isAuthenticated, toast]);

  useEffect(() => {
    if (isAuthenticated) {
      loadVaultData();
    }
  }, [isAuthenticated, loadVaultData]);

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-3">
        <div className="w-10 h-10 border-4 border-trust-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-bold text-slate-500 tracking-wide uppercase">
          Loading AyuRaksha...
        </p>
      </div>
    );
  }

  const filteredRecords =
    categoryFilter === 'all'
      ? records
      : records.filter((r) => (r.category || '').toLowerCase() === categoryFilter.toLowerCase());

  const handleUserUpdated = (updated: Partial<User>) => {
    updateUserData(updated);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Health Vault — {user.name}
            </h1>
            <p className="text-sm text-slate-500">
              Manage your medical records, prescriptions, timeline, and PranaSetu Emergency QR.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setEditProfileOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition"
            >
              <UserPen className="w-4 h-4 text-trust-600" />
              Edit Profile
            </button>
            <button
              onClick={() => setEmergencyModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition shadow-sm"
            >
              <QrCode className="w-4 h-4" />
              Emergency QR
            </button>
            <button
              onClick={() => setUploadModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-trust-600 text-white text-sm font-semibold hover:bg-trust-700 transition shadow-sm"
            >
              <UploadCloud className="w-4 h-4" />
              Upload Record
            </button>
          </div>
        </div>

        {/* Stats & Quick Actions */}
        <OverviewStats
          recordsCount={records.length}
          prescriptionsCount={prescriptions.length}
          emergencyScansCount={user.emergencyAccessCount || 0}
          lastSync={records[0]?.uploadDate || null}
        />

        <QuickActions
          onOpenUpload={() => setUploadModalOpen(true)}
          onOpenShare={() => setShareModalOpen(true)}
          onOpenEmergency={() => setEmergencyModalOpen(true)}
        />

        {/* View Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveView('grid')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition ${
                activeView === 'grid'
                  ? 'bg-trust-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <FileText className="w-4 h-4" />
              Medical Records ({records.length})
            </button>
            <button
              onClick={() => setActiveView('prescriptions')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition ${
                activeView === 'prescriptions'
                  ? 'bg-trust-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Pill className="w-4 h-4" />
              Prescriptions ({prescriptions.length})
            </button>
            <button
              onClick={() => setActiveView('timeline')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition ${
                activeView === 'timeline'
                  ? 'bg-trust-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Activity className="w-4 h-4" />
              Timeline ({timelineEvents.length})
            </button>
          </div>

          <button
            onClick={loadVaultData}
            disabled={loadingData}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Active View Content */}
        {loadingData ? (
          <div className="py-16 flex flex-col items-center justify-center text-slate-500 gap-3">
            <div className="w-8 h-8 border-4 border-trust-600 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm font-medium">Loading your health vault...</p>
          </div>
        ) : activeView === 'grid' ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {['all', 'lab', 'scan', 'prescription', 'other'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold capitalize transition ${
                    categoryFilter === cat
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {filteredRecords.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-3">
                <FileText className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-slate-700 font-semibold">No medical records yet</p>
                <p className="text-sm text-slate-500">
                  Upload lab reports, scans, or prescriptions to store them securely in your vault.
                </p>
                <button
                  onClick={() => setUploadModalOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-trust-600 text-white text-sm font-semibold hover:bg-trust-700 transition"
                >
                  <UploadCloud className="w-4 h-4" />
                  Upload First Record
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredRecords.map((record) => (
                  <RecordCard
                    key={record._id}
                    record={record}
                    onView={(r) => setSelectedRecord(r)}
                    onDeleted={(id) =>
                      setRecords((prev) => prev.filter((item) => item._id !== id))
                    }
                    onAnalyzed={(updated) =>
                      setRecords((prev) =>
                        prev.map((item) => (item._id === updated._id ? updated : item))
                      )
                    }
                  />
                ))}
              </div>
            )}
          </div>
        ) : activeView === 'prescriptions' ? (
          <PrescriptionsList
            prescriptions={prescriptions}
            onPrescriptionAdded={(rx) => setPrescriptions((prev) => [rx, ...prev])}
            onPrescriptionDeleted={(id) =>
              setPrescriptions((prev) => prev.filter((item) => item._id !== id))
            }
            onPrescriptionUpdated={(updated) =>
              setPrescriptions((prev) =>
                prev.map((item) => (item._id === updated._id ? updated : item))
              )
            }
          />
        ) : (
          <MedicalTimeline
            events={timelineEvents}
            onEventClick={(recordId) => navigate(`/records/${recordId}`)}
          />
        )}
      </main>

      <Footer />

      {/* Phase 1 Modals */}
      <UploadRecordModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onUploadSuccess={(record) => {
          setRecords((prev) => [record, ...prev]);
          setUploadModalOpen(false);
        }}
      />

      <SplitRecordViewerModal
        isOpen={!!selectedRecord}
        onClose={() => setSelectedRecord(null)}
        record={selectedRecord}
        onRecordUpdated={(updated) => {
          setRecords((prev) =>
            prev.map((item) => (item._id === updated._id ? updated : item))
          );
          setSelectedRecord(updated);
        }}
      />

      <EmergencyQRModal
        isOpen={emergencyModalOpen}
        onClose={() => setEmergencyModalOpen(false)}
        user={user}
        onUserUpdate={handleUserUpdated}
      />

      <ShareAccessModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        user={user}
      />

      <EditProfileModal
        isOpen={editProfileOpen}
        onClose={() => setEditProfileOpen(false)}
        user={user}
        onProfileUpdated={handleUserUpdated}
        onUpdateSuccess={handleUserUpdated}
      />
    </div>
  );
}
