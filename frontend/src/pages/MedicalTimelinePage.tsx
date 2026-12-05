import React from 'react';
import { useNavigate } from 'react-router-dom';
import VaultLayout from '../components/layout/VaultLayout';
import MedicalTimeline from '../components/dashboard/MedicalTimeline';
import { useVault } from '../context/VaultContext';

/**
 * Dedicated page for Chronological Medical Timeline.
 * Route: /medicalTimeline, /medical-timeline, /timeline
 */
export default function MedicalTimelinePage() {
  const navigate = useNavigate();
  const { timelineEvents, loadingData } = useVault();

  return (
    <VaultLayout
      title="Medical Timeline"
      subtitle={`Chronological clinical history & events (${timelineEvents.length})`}
    >
      {loadingData ? (
        <div className="py-16 flex flex-col items-center justify-center text-slate-500 gap-3 bg-white rounded-2xl border border-slate-200/80">
          <div className="w-8 h-8 border-4 border-trust-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium">Loading medical timeline...</p>
        </div>
      ) : (
        <MedicalTimeline
          events={timelineEvents}
          onEventClick={(recordId) => navigate(`/records/${recordId}`)}
        />
      )}
    </VaultLayout>
  );
}
