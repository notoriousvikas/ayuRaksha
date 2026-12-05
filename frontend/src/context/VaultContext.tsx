import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from 'react';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { recordsApi } from '../api/records';
import { prescriptionsApi } from '../api/prescriptions';
import { timelineApi } from '../api/timeline';
import { appointmentsApi } from '../api/appointments';
import { Appointment, MedicalRecord, Prescription, TimelineEvent } from '../types';

export function isImagingRecord(record: MedicalRecord): boolean {
  const cat = (record.category || '').toLowerCase();
  const title = (record.title || '').toLowerCase();
  return (
    cat.includes('scan') ||
    cat.includes('x-ray') ||
    cat.includes('xray') ||
    cat.includes('imaging') ||
    cat.includes('radiograph') ||
    cat.includes('mri') ||
    cat.includes('ct') ||
    title.includes('x-ray') ||
    title.includes('xray') ||
    title.includes('radiograph')
  );
}

interface VaultContextValue {
  records: MedicalRecord[];
  prescriptions: Prescription[];
  timelineEvents: TimelineEvent[];
  appointments: Appointment[];
  imagingRecords: MedicalRecord[];
  loadingData: boolean;
  refreshVault: () => Promise<void>;
  refreshAppointments: () => Promise<void>;
  addRecord: (record: MedicalRecord) => void;
  updateRecord: (record: MedicalRecord) => void;
  removeRecord: (id: string) => void;
  addPrescription: (rx: Prescription) => void;
  updatePrescription: (rx: Prescription) => void;
  removePrescription: (id: string) => void;
  addAppointment: (apt: Appointment) => void;
  updateAppointment: (apt: Appointment) => void;
  // Shared overlay / modal controllers
  uploadModalOpen: boolean;
  setUploadModalOpen: (open: boolean) => void;
  editProfileOpen: boolean;
  setEditProfileOpen: (open: boolean) => void;
  aiDrawerOpen: boolean;
  openAiDrawer: (record?: MedicalRecord | null) => void;
  closeAiDrawer: () => void;
  aiReferenceRecord: MedicalRecord | null;
  liveAudioOpen: boolean;
  setLiveAudioOpen: (open: boolean) => void;
  sosModalOpen: boolean;
  setSosModalOpen: (open: boolean) => void;
  symptomModalOpen: boolean;
  setSymptomModalOpen: (open: boolean) => void;
}

const VaultContext = createContext<VaultContextValue | undefined>(undefined);

export function VaultProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();

  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [aiReferenceRecord, setAiReferenceRecord] =
    useState<MedicalRecord | null>(null);
  const [liveAudioOpen, setLiveAudioOpen] = useState(false);
  const [sosModalOpen, setSosModalOpen] = useState(false);
  const [symptomModalOpen, setSymptomModalOpen] = useState(false);

  const refreshAppointments = useCallback(async () => {
    if (!isAuthenticated || user?.role !== 'patient') return;
    try {
      const aptRes = await appointmentsApi.getAppointments().catch(() => ({ data: [] }));
      setAppointments(Array.isArray(aptRes?.data) ? aptRes.data : []);
    } catch {
      // Keep existing appointments on transient failure
    }
  }, [isAuthenticated, user?.role]);

  const refreshVault = useCallback(async () => {
    if (!isAuthenticated || user?.role !== 'patient') return;
    setLoadingData(true);
    try {
      const [recRes, rxRes, tlRes, aptRes] = await Promise.all([
        recordsApi.getRecords().catch(() => ({ data: [] })),
        prescriptionsApi.getPrescriptions().catch(() => ({ data: [] })),
        timelineApi.getEvents().catch(() => ({ data: [] })),
        appointmentsApi.getAppointments().catch(() => ({ data: [] })),
      ]);
      setRecords(Array.isArray(recRes?.data) ? recRes.data : []);
      setPrescriptions(Array.isArray(rxRes?.data) ? rxRes.data : []);
      setTimelineEvents(Array.isArray(tlRes?.data) ? tlRes.data : []);
      setAppointments(Array.isArray(aptRes?.data) ? aptRes.data : []);
    } catch {
      toast.error('Vault Error', 'Failed to load vault data.');
    } finally {
      setLoadingData(false);
    }
  }, [isAuthenticated, user?.role, toast]);

  useEffect(() => {
    if (isAuthenticated && user?.role === 'patient') {
      refreshVault();
    } else if (!isAuthenticated) {
      setRecords([]);
      setPrescriptions([]);
      setTimelineEvents([]);
      setAppointments([]);
    }
  }, [isAuthenticated, user?.role, refreshVault]);

  const addRecord = useCallback((record: MedicalRecord) => {
    setRecords((prev) => [record, ...prev]);
  }, []);

  const updateRecord = useCallback((updated: MedicalRecord) => {
    const targetId = updated._id || updated.id;
    setRecords((prev) =>
      prev.map((item) =>
        (item._id || item.id) === targetId ? updated : item
      )
    );
  }, []);

  const removeRecord = useCallback((id: string) => {
    setRecords((prev) => prev.filter((item) => (item._id || item.id) !== id));
  }, []);

  const addPrescription = useCallback((rx: Prescription) => {
    setPrescriptions((prev) => [rx, ...prev]);
  }, []);

  const updatePrescription = useCallback((updated: Prescription) => {
    const targetId = updated._id || updated.id;
    setPrescriptions((prev) =>
      prev.map((item) =>
        (item._id || item.id) === targetId ? updated : item
      )
    );
  }, []);

  const removePrescription = useCallback((id: string) => {
    setPrescriptions((prev) =>
      prev.filter((item) => (item._id || item.id) !== id)
    );
  }, []);

  const addAppointment = useCallback((apt: Appointment) => {
    setAppointments((prev) => [apt, ...prev]);
  }, []);

  const updateAppointment = useCallback((updated: Appointment) => {
    const targetId = updated._id || updated.id;
    setAppointments((prev) =>
      prev.map((item) =>
        (item._id || item.id) === targetId ? updated : item
      )
    );
  }, []);

  const openAiDrawer = useCallback((record: MedicalRecord | null = null) => {
    setAiReferenceRecord(record);
    setAiDrawerOpen(true);
  }, []);

  const closeAiDrawer = useCallback(() => {
    setAiDrawerOpen(false);
  }, []);

  const imagingRecords = records.filter(isImagingRecord);

  return (
    <VaultContext.Provider
      value={{
        records,
        prescriptions,
        timelineEvents,
        appointments,
        imagingRecords,
        loadingData,
        refreshVault,
        refreshAppointments,
        addRecord,
        updateRecord,
        removeRecord,
        addPrescription,
        updatePrescription,
        removePrescription,
        addAppointment,
        updateAppointment,
        uploadModalOpen,
        setUploadModalOpen,
        editProfileOpen,
        setEditProfileOpen,
        aiDrawerOpen,
        openAiDrawer,
        closeAiDrawer,
        aiReferenceRecord,
        liveAudioOpen,
        setLiveAudioOpen,
        sosModalOpen,
        setSosModalOpen,
        symptomModalOpen,
        setSymptomModalOpen,
      }}
    >
      {children}
    </VaultContext.Provider>
  );
}

export function useVault() {
  const ctx = useContext(VaultContext);
  if (!ctx) {
    throw new Error('useVault must be used within a VaultProvider');
  }
  return ctx;
}
