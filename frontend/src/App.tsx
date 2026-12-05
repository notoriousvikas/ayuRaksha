import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { VaultProvider } from './context/VaultContext';
import ErrorBoundary from './components/common/ErrorBoundary';
import WebPushManager from './components/common/WebPushManager';

// Pages
import LandingPage from './pages/LandingPage';
import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';
import RecordDetailPage from './pages/RecordDetailPage';
import SharedPortalPage from './pages/SharedPortalPage';
import EmergencyPublicPage from './pages/EmergencyPublicPage';
import MedicalTimelinePage from './pages/MedicalTimelinePage';
import PrescriptionsPage from './pages/PrescriptionsPage';
import MedicalRecordsPage from './pages/MedicalRecordsPage';
import ImagingScansPage from './pages/ImagingScansPage';
import JagrutiAlertsPage from './pages/JagrutiAlertsPage';
import PranaSetuPage from './pages/PranaSetuPage';
import DoctorRegistrationQRPage from './pages/DoctorRegistrationQRPage';
import ShareVaultAccessPage from './pages/ShareVaultAccessPage';
import DoctorChatPage from './pages/DoctorChatPage';
import AdminPage from './pages/AdminPage';
import EmergencyDashboardPage from './pages/EmergencyDashboardPage';
import FamilyTrackingPage from './pages/FamilyTrackingPage';
import ProviderPortalPage from './pages/ProviderPortalPage';
import DriverPortalPage from './pages/DriverPortalPage';
import NotFoundPage from './pages/NotFoundPage';

function HomeRoute() {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-3">
        <div className="w-10 h-10 border-4 border-trust-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-bold text-slate-500 tracking-wide uppercase">
          Loading AyuRaksha...
        </p>
      </div>
    );
  }

  if (isAuthenticated) {
    if (user?.role === 'admin') return <Navigate to="/admin" replace />;
    if (user?.role === 'driver') return <Navigate to="/driver-portal" replace />;
    if (user?.role === 'provider' || user?.role === 'paramedic') {
      return <Navigate to="/provider-portal" replace />;
    }
    return <Navigate to="/dashboard" replace />;
  }

  return <LandingPage />;
}

export default function App() {
  return (
    <Router>
      <ErrorBoundary>
        <ToastProvider>
          <AuthProvider>
            <VaultProvider>
              <WebPushManager />
              <Routes>
                {/* Home & Authentication */}
                <Route path="/" element={<HomeRoute />} />
                <Route path="/auth" element={<AuthPage />} />

                {/* Main Dashboard & Vault Aliases */}
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/vault" element={<Navigate to="/medicalRecords" replace />} />

                {/* Medical Records Vault */}
                <Route path="/medicalRecords" element={<MedicalRecordsPage />} />
                <Route path="/medicalrecords" element={<MedicalRecordsPage />} />
                <Route path="/medical-records" element={<MedicalRecordsPage />} />
                <Route path="/records" element={<MedicalRecordsPage />} />

                {/* Medical Timeline */}
                <Route path="/medicalTimeline" element={<MedicalTimelinePage />} />
                <Route path="/medicaltimeline" element={<MedicalTimelinePage />} />
                <Route path="/medical-timeline" element={<MedicalTimelinePage />} />
                <Route path="/timeline" element={<MedicalTimelinePage />} />

                {/* AI Prescriptions */}
                <Route path="/aiPrescriptions" element={<PrescriptionsPage />} />
                <Route path="/aiprescriptions" element={<PrescriptionsPage />} />
                <Route path="/ai-prescriptions" element={<PrescriptionsPage />} />
                <Route path="/prescriptions" element={<PrescriptionsPage />} />

                {/* Imaging & X-Ray Scans */}
                <Route path="/imagingScans" element={<ImagingScansPage />} />
                <Route path="/imagingscans" element={<ImagingScansPage />} />
                <Route path="/imaging-scans" element={<ImagingScansPage />} />
                <Route path="/imaging" element={<ImagingScansPage />} />
                <Route path="/scans" element={<ImagingScansPage />} />

                {/* PranaSetu Emergency QR Access */}
                <Route path="/pranaSetu" element={<PranaSetuPage />} />
                <Route path="/pranasetu" element={<PranaSetuPage />} />
                <Route path="/prana-setu" element={<PranaSetuPage />} />

                {/* Jagruti Community Health & Risk Alerts */}
                <Route path="/jagrutiAlerts" element={<JagrutiAlertsPage />} />
                <Route path="/jagrutialerts" element={<JagrutiAlertsPage />} />
                <Route path="/jagruti-alerts" element={<JagrutiAlertsPage />} />
                <Route path="/jagruti" element={<JagrutiAlertsPage />} />
                <Route path="/alerts" element={<JagrutiAlertsPage />} />

                {/* Doctor Registration QR */}
                <Route path="/doctor-qr" element={<DoctorRegistrationQRPage />} />
                <Route path="/doctorQr" element={<DoctorRegistrationQRPage />} />
                <Route path="/doctorqr" element={<DoctorRegistrationQRPage />} />
                <Route path="/doctor-registration-qr" element={<DoctorRegistrationQRPage />} />

                {/* Share Vault Access */}
                <Route path="/share-access" element={<ShareVaultAccessPage />} />
                <Route path="/shareAccess" element={<ShareVaultAccessPage />} />
                <Route path="/shareaccess" element={<ShareVaultAccessPage />} />
                <Route path="/share-vault" element={<ShareVaultAccessPage />} />

                {/* Consultations & Doctor-Patient Chat */}
                <Route path="/consultations" element={<DoctorChatPage />} />
                <Route path="/chat" element={<Navigate to="/consultations" replace />} />
                <Route path="/doctor-chat" element={<Navigate to="/consultations" replace />} />
                <Route path="/doctorChat" element={<Navigate to="/consultations" replace />} />

                {/* Record Detail, Portals & Admin */}
                <Route path="/records/:id" element={<RecordDetailPage />} />
                <Route path="/shared-portal" element={<SharedPortalPage />} />
                <Route path="/emergency/:token" element={<EmergencyPublicPage />} />
                <Route path="/emergency-sos" element={<EmergencyDashboardPage />} />
                <Route path="/emergency-sos/:emergencyId" element={<EmergencyDashboardPage />} />
                <Route path="/emergency-track/:emergencyId" element={<FamilyTrackingPage />} />
                <Route path="/provider-portal" element={<ProviderPortalPage />} />
                <Route path="/ambulance-portal" element={<ProviderPortalPage />} />
                <Route path="/driver-portal" element={<DriverPortalPage />} />
                <Route path="/driver-login" element={<Navigate to="/auth?role=driver&tab=login" replace />} />
                <Route path="/admin" element={<AdminPage />} />

                {/* Catch-all 404 */}
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </VaultProvider>
          </AuthProvider>
        </ToastProvider>
      </ErrorBoundary>
    </Router>
  );
}
