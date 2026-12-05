import React from 'react';
import VaultLayout from '../components/layout/VaultLayout';
import PrescriptionsList from '../components/dashboard/PrescriptionsList';
import { useVault } from '../context/VaultContext';

/**
 * Dedicated page for AI Prescriptions & Drug Safety Checks.
 * Route: /aiPrescriptions, /prescriptions, /ai-prescriptions
 */
export default function PrescriptionsPage() {
  const {
    prescriptions,
    loadingData,
    addPrescription,
    removePrescription,
    updatePrescription,
  } = useVault();

  return (
    <VaultLayout
      title="AI Prescriptions"
      subtitle={`Active medications & AI drug safety checks (${prescriptions.length})`}
    >
      {loadingData ? (
        <div className="py-16 flex flex-col items-center justify-center text-slate-500 gap-3 bg-white rounded-2xl border border-slate-200/80">
          <div className="w-8 h-8 border-4 border-trust-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium">Loading prescriptions...</p>
        </div>
      ) : (
        <PrescriptionsList
          prescriptions={prescriptions}
          onPrescriptionAdded={addPrescription}
          onPrescriptionDeleted={removePrescription}
          onPrescriptionUpdated={updatePrescription}
        />
      )}
    </VaultLayout>
  );
}
