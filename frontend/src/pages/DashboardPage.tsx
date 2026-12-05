import React, { useState, useEffect, useCallback, useMemo } from 'react';
import VaultLayout from '../components/layout/VaultLayout';
import { useAuth } from '../context/AuthContext';
import { useVault } from '../context/VaultContext';
import { jagrutiApi } from '../api/jagruti';
import { consultationsApi } from '../api/consultations';
import { HotspotItem } from '../components/jagruti/HotspotDetailsCard';
import WelcomeOverviewBanner, {
  DashboardNotification,
} from '../components/dashboard/overview/WelcomeOverviewBanner';
import JagrutiMiniAlertCard, {
  NearbyAdvisoryItem,
} from '../components/dashboard/overview/JagrutiMiniAlertCard';
import UpcomingAppointmentsCard from '../components/dashboard/overview/UpcomingAppointmentsCard';
import AppointmentCalendarCard from '../components/dashboard/overview/AppointmentCalendarCard';
import QuickBookAppointmentModal from '../components/dashboard/overview/QuickBookAppointmentModal';
import CurrentPrescriptionsCard from '../components/dashboard/overview/CurrentPrescriptionsCard';
import RecentRecordsSection from '../components/dashboard/overview/RecentRecordsSection';

/**
 * Complete AyuRaksha / MediVault Patient Health Overview Dashboard.
 * Preserves VaultLayout (sidebar, top action bar, PranaSetu, Emergency SOS, Aarogya AI,
 * Live Audio Call, and all existing vault routes) while surfacing real-time appointments,
 * prescriptions, medical records, and Jagruti area health alerts in a unified hub.
 */
export default function DashboardPage() {
  const { user } = useAuth();
  const {
    records,
    prescriptions,
    appointments,
    loadingData,
    refreshAppointments,
    updateAppointment,
    updatePrescription,
    updateRecord,
    setUploadModalOpen,
    setEditProfileOpen,
    openAiDrawer,
    setSymptomModalOpen,
  } = useVault();

  // Jagruti local hotspots & advisories
  const [hotspots, setHotspots] = useState<HotspotItem[]>([]);
  const [advisories, setAdvisories] = useState<NearbyAdvisoryItem[]>([]);
  const [jagrutiLoading, setJagrutiLoading] = useState(true);
  const [jagrutiError, setJagrutiError] = useState<string | null>(null);

  // Unread consultations for notifications bell
  const [consultations, setConsultations] = useState<any[]>([]);

  // Calendar & booking UI state
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [quickBookOpen, setQuickBookOpen] = useState(false);

  const userCity = useMemo(() => {
    const rawLoc = (user as any)?.location;
    if (rawLoc && typeof rawLoc === 'object' && typeof rawLoc.city === 'string') {
      return rawLoc.city.trim();
    }
    if (typeof user?.city === 'string') return user.city.trim();
    return '';
  }, [user]);

  const fetchDashboardExtras = useCallback(async () => {
    if (!user || user.role !== 'patient') return;
    setJagrutiLoading(true);
    setJagrutiError(null);

    try {
      const [hotspotsRes, alertsRes, consultsRes] = await Promise.allSettled([
        jagrutiApi.getHotspots({
          timeWindow: '7d',
          viewMode: 'hotspot',
          ...(userCity ? { area: userCity } : {}),
        }),
        jagrutiApi.getNearbyAlerts(userCity ? { city: userCity } : {}),
        consultationsApi.getConsultations(),
      ]);

      if (hotspotsRes.status === 'fulfilled') {
        const list = Array.isArray(hotspotsRes.value?.data)
          ? hotspotsRes.value.data
          : [];
        setHotspots(list);
      }

      if (alertsRes.status === 'fulfilled') {
        const list = Array.isArray(alertsRes.value?.data)
          ? alertsRes.value.data
          : [];
        setAdvisories(list);
      }

      if (
        hotspotsRes.status === 'rejected' &&
        alertsRes.status === 'rejected'
      ) {
        setJagrutiError('Could not connect to Jagruti alert service.');
      }

      if (consultsRes.status === 'fulfilled') {
        setConsultations(
          Array.isArray(consultsRes.value?.data) ? consultsRes.value.data : []
        );
      }
    } catch (err: any) {
      setJagrutiError(err?.message || 'Failed to load regional health alerts.');
    } finally {
      setJagrutiLoading(false);
    }
  }, [user, userCity]);

  useEffect(() => {
    fetchDashboardExtras();
  }, [fetchDashboardExtras]);

  // Real notifications compiled from backend data
  const notifications = useMemo<DashboardNotification[]>(() => {
    const items: DashboardNotification[] = [];

    appointments
      .filter((a) => a.status !== 'completed' && a.status !== 'cancelled')
      .slice(0, 3)
      .forEach((apt) => {
        const docName =
          typeof apt.doctorId === 'object' && apt.doctorId?.name
            ? `Dr. ${apt.doctorId.name}`
            : 'Doctor';
        const d = apt.appointmentDate || apt.date;
        const dateLabel = d
          ? new Date(d).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
            })
          : '';
        items.push({
          id: `apt-${apt._id || apt.id}`,
          type: 'appointment',
          title: `Upcoming Consultation: ${docName}`,
          description: `${dateLabel}${apt.timeSlot ? ` • ${apt.timeSlot}` : ''} (${
            apt.status || 'scheduled'
          })`,
          timeLabel: dateLabel,
          to: apt.consultationId
            ? `/consultations?id=${apt.consultationId}`
            : '/consultations?tab=appointments',
        });
      });

    advisories.slice(0, 2).forEach((adv) => {
      items.push({
        id: `adv-${adv.id}`,
        type: 'alert',
        title: `Jagruti Alert: ${adv.disease || 'Area Advisory'}`,
        description:
          adv.message ||
          `Elevated activity in ${adv.approximateAreaName || 'your area'}`,
        timeLabel: adv.severity ? adv.severity.toUpperCase() : undefined,
        to: '/jagrutiAlerts',
      });
    });

    consultations
      .filter((c) => (c.unreadCount || 0) > 0)
      .slice(0, 2)
      .forEach((c) => {
        const docName = c.doctorId?.name ? `Dr. ${c.doctorId.name}` : 'Doctor';
        items.push({
          id: `chat-${c._id}`,
          type: 'chat',
          title: `Unread Message from ${docName}`,
          description: c.lastMessage || 'You have unread consultation messages.',
          timeLabel: `${c.unreadCount} new`,
          to: `/consultations?id=${c._id}`,
        });
      });

    return items;
  }, [appointments, advisories, consultations]);

  return (
    <VaultLayout hideHeader>
      {/* ROW 1: Welcome Banner */}
      {user && (
        <WelcomeOverviewBanner
          user={user}
          records={records}
          appointments={appointments}
          notifications={notifications}
          onEditProfile={() => setEditProfileOpen(true)}
        />
      )}

      {/* ROW 2: Jagruti Community Alerts (Left) + Upcoming Appointments (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-6">
          <JagrutiMiniAlertCard
            hotspots={hotspots}
            advisories={advisories}
            userLocation={(user as any)?.location}
            loading={jagrutiLoading}
            error={jagrutiError}
            onRetry={fetchDashboardExtras}
            onReportSymptoms={() => setSymptomModalOpen(true)}
          />
        </div>

        <div className="xl:col-span-6">
          <UpcomingAppointmentsCard
            appointments={appointments}
            selectedDate={selectedDate}
            onClearDateFilter={() => setSelectedDate(null)}
            onBookAppointment={() => setQuickBookOpen(true)}
            onAppointmentUpdated={updateAppointment}
            loading={loadingData}
          />
        </div>
      </div>

      {/* ROW 3: Current Prescriptions (Left) + Compact Appointment Calendar (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-7">
          <CurrentPrescriptionsCard
            prescriptions={prescriptions}
            loading={loadingData}
            onPrescriptionUpdated={updatePrescription}
          />
        </div>

        <div className="xl:col-span-5">
          <AppointmentCalendarCard
            appointments={appointments}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
          />
        </div>
      </div>

      {/* ROW 4: Recent Medical Records & Reports */}
      <RecentRecordsSection
        records={records}
        loading={loadingData}
        onUploadRecord={() => setUploadModalOpen(true)}
        onOpenAiWithRecord={(rec) => openAiDrawer(rec)}
        onRecordAnalyzed={updateRecord}
      />

      {/* Quick Book Appointment Modal (Doctor picker -> existing BookAppointmentModal) */}
      <QuickBookAppointmentModal
        isOpen={quickBookOpen}
        onClose={() => setQuickBookOpen(false)}
        onBookingSuccess={() => {
          refreshAppointments();
        }}
      />
    </VaultLayout>
  );
}
