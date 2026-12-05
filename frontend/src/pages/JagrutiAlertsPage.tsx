import React from 'react';
import { Radio } from 'lucide-react';
import VaultLayout from '../components/layout/VaultLayout';
import AreaHealthMonitoringView from '../components/dashboard/AreaHealthMonitoringView';
import { useVault } from '../context/VaultContext';

/**
 * Dedicated page for Jagruti Community Health & Risk Alerts.
 * Route: /jagrutiAlerts, /jagruti, /alerts, /jagruti-alerts
 */
export default function JagrutiAlertsPage() {
  const { openAiDrawer, setSymptomModalOpen } = useVault();

  return (
    <VaultLayout
      title="Jagruti Community Alerts"
      subtitle="Real-time H3 cluster AI outbreak monitoring & local health advisories"
      headerExtra={
        <button
          type="button"
          onClick={() => setSymptomModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs sm:text-sm font-bold transition"
        >
          <Radio className="w-4 h-4 text-amber-600" />
          <span>Report Symptoms</span>
        </button>
      }
    >
      <AreaHealthMonitoringView onOpenAiChat={() => openAiDrawer(null)} />
    </VaultLayout>
  );
}
