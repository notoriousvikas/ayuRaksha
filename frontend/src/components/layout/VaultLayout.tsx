import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutGrid,
  LayoutDashboard,
  Calendar,
  Pill,
  ScanLine,
  QrCode,
  Radio,
  MessageSquare,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  PhoneCall,
  Plus,
  RefreshCw,
  UserPen,
  Droplet,
  MapPin,
  ChevronRight,
  Lock,
  Menu,
  X,
} from 'lucide-react';
import Navbar from '../common/Navbar';
import Footer from '../common/Footer';
import DoctorDashboardView from '../dashboard/DoctorDashboardView';
import UploadRecordModal from '../dashboard/UploadRecordModal';
import EditProfileModal from '../profile/EditProfileModal';
import AiChatAssistantDrawer from '../dashboard/AiChatAssistantDrawer';
import LiveAudioChatOverlay from '../dashboard/LiveAudioChatOverlay';
import SOSConfirmModal from '../emergency/SOSConfirmModal';
import QuickSymptomReportModal from '../dashboard/QuickSymptomReportModal';
import { useAuth } from '../../context/AuthContext';
import { useVault } from '../../context/VaultContext';
import { User } from '../../types';

interface VaultLayoutProps {
  title?: string;
  subtitle?: string;
  headerExtra?: React.ReactNode;
  hideHeader?: boolean;
  children: React.ReactNode;
}

export default function VaultLayout({
  title = '',
  subtitle,
  headerExtra,
  hideHeader = false,
  children,
}: VaultLayoutProps) {
  const { user, isAuthenticated, isLoading, updateUserData } = useAuth();
  const {
    records,
    prescriptions,
    timelineEvents,
    imagingRecords,
    loadingData,
    refreshVault,
    addRecord,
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
  } = useVault();

  const location = useLocation();
  const navigate = useNavigate();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Role & auth guards
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      navigate('/auth', { replace: true });
    } else if (!isLoading && user?.role === 'admin') {
      navigate('/admin', { replace: true });
    } else if (!isLoading && user?.role === 'driver') {
      navigate('/driver-portal', { replace: true });
    } else if (
      !isLoading &&
      (user?.role === 'provider' || user?.role === 'paramedic')
    ) {
      navigate('/provider-portal', { replace: true });
    }
  }, [isAuthenticated, isLoading, user, navigate]);

  // Open Edit Profile if navigated from Navbar with state
  useEffect(() => {
    const state = location.state as { openEditProfile?: boolean } | null;
    if (state?.openEditProfile) {
      setEditProfileOpen(true);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, location.pathname, navigate, setEditProfileOpen]);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [location.pathname]);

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

  // Doctor dashboard view if logged in as doctor
  if (user.role === 'doctor') {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
        <Navbar />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <DoctorDashboardView />
        </main>
        <Footer />
      </div>
    );
  }

  const pathname = location.pathname.toLowerCase();

  const isRouteActive = (matches: string[]) =>
    matches.some((m) => pathname === m.toLowerCase());

  const navItems = [
    {
      label: 'Health Overview',
      to: '/dashboard',
      matches: ['/dashboard'],
      icon: LayoutDashboard,
      accent: 'trust' as const,
    },
    {
      label: 'Medical Records',
      to: '/medicalRecords',
      matches: ['/vault', '/medicalrecords', '/medical-records', '/records'],
      icon: LayoutGrid,
      badgeCount: records.length,
      accent: 'default' as const,
    },
    {
      label: 'Medical Timeline',
      to: '/medicalTimeline',
      matches: ['/medicaltimeline', '/medical-timeline', '/timeline'],
      icon: Calendar,
      badgeCount: timelineEvents.length,
      accent: 'default' as const,
    },
    {
      label: 'AI Prescriptions',
      to: '/aiPrescriptions',
      matches: ['/aiprescriptions', '/ai-prescriptions', '/prescriptions'],
      icon: Pill,
      pillTag: 'AI Safe',
      pillClass: 'bg-emerald-100 text-emerald-700',
      badgeCount: prescriptions.length,
      accent: 'emerald' as const,
    },
    {
      label: 'Imaging & X-Rays',
      to: '/imagingScans',
      matches: ['/imagingscans', '/imaging-scans', '/imaging', '/scans'],
      icon: ScanLine,
      badgeCount: imagingRecords.length,
      accent: 'violet' as const,
    },
    {
      label: 'PranaSetu',
      to: '/pranaSetu',
      matches: ['/pranasetu', '/prana-setu'],
      icon: QrCode,
      pillTag: 'LIVE',
      pillClass: 'bg-rose-100 text-rose-600',
      accent: 'rose' as const,
    },
    {
      label: 'Jagruti Alerts',
      to: '/jagrutiAlerts',
      matches: ['/jagrutialerts', '/jagruti-alerts', '/jagruti', '/alerts'],
      icon: Radio,
      pillTag: 'CLUSTER AI',
      pillClass: 'bg-rose-100 text-rose-600',
      accent: 'rose' as const,
    },
    {
      label: 'Doctor Chat',
      to: '/consultations',
      matches: ['/consultations', '/chat', '/doctor-chat', '/doctorchat'],
      icon: MessageSquare,
      showChevron: true,
      accent: 'default' as const,
    },
    {
      label: 'Doctor Registration QR',
      to: '/doctor-qr',
      matches: ['/doctor-qr', '/doctorqr', '/doctor-registration-qr'],
      icon: QrCode,
      pillTag: 'SCAN ME',
      pillClass: 'bg-sky-100 text-trust-700',
      highlightedIdle: true,
      accent: 'trust' as const,
    },
    {
      label: 'Share Vault Access',
      to: '/share-access',
      matches: ['/share-access', '/shareaccess', '/share-vault'],
      icon: Share2,
      accent: 'default' as const,
    },
    {
      label: 'Emergency SOS',
      to: '/emergency-sos',
      matches: ['/emergency-sos'],
      icon: ShieldAlert,
      pillTag: 'SOS',
      pillClass: 'bg-red-100 text-red-700',
      accent: 'rose' as const,
    },
  ];

  const handleUserUpdated = (updated: Partial<User>) => {
    updateUserData(updated);
  };

  const bloodGroup =
    typeof user.bloodGroup === 'string' && user.bloodGroup.trim()
      ? user.bloodGroup
      : 'O+';

  const rawLoc = (user as any).location;
  const cityLabel =
    (typeof user.city === 'string' && user.city.trim()) ||
    (typeof rawLoc === 'string' && rawLoc.trim()) ||
    (rawLoc && typeof rawLoc === 'object' && typeof rawLoc.city === 'string' && rawLoc.city.trim()) ||
    (rawLoc && typeof rawLoc === 'object' && typeof rawLoc.state === 'string' && rawLoc.state.trim()) ||
    (rawLoc && typeof rawLoc === 'object' && typeof rawLoc.address === 'string' && rawLoc.address.trim()) ||
    (typeof user.address === 'string' && user.address.trim()) ||
    'Set Location';

  const renderSidebarContent = () => (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
      {/* Patient Vault Summary Card */}
      <div className="shrink-0 p-4 rounded-2xl bg-slate-50/90 border border-slate-200/70 mb-4">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
            Patient Vault
          </span>
          <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700 text-[10px] font-extrabold uppercase tracking-wide">
            Encrypted
          </span>
        </div>
        <h3 className="text-base font-extrabold text-navy-900 truncate">
          {user.name || 'Patient'}
        </h3>
        <div className="mt-2.5 flex items-center justify-between gap-1.5 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-100 text-[11px] font-bold">
              <Droplet className="w-3 h-3 fill-rose-500 text-rose-500" />
              {bloodGroup}
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-100 text-[11px] font-semibold max-w-[110px] truncate">
              <MapPin className="w-3 h-3 shrink-0" />
              <span className="truncate">{cityLabel}</span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setEditProfileOpen(true)}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-trust-600 hover:text-trust-700 transition"
          >
            <UserPen className="w-3 h-3" />
            <span>Edit</span>
          </button>
        </div>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-1 pb-2">
        <p className="px-2.5 mb-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
          Navigation
        </p>
        <nav className="space-y-1">
          {navItems.map((item) => {
            const active = isRouteActive(item.matches);
            const Icon = item.icon;
            const iconColorClass = active
              ? 'text-white'
              : item.accent === 'rose'
              ? 'text-rose-500'
              : item.accent === 'emerald'
              ? 'text-emerald-500'
              : item.accent === 'violet'
              ? 'text-violet-500'
              : item.accent === 'trust'
              ? 'text-trust-600'
              : 'text-slate-500';

            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[13px] font-bold transition-all ${
                  active
                    ? 'bg-trust-600 text-white shadow-md shadow-trust-600/25'
                    : item.highlightedIdle
                    ? 'bg-trust-50/70 text-trust-700 border border-trust-100 hover:bg-trust-50'
                    : item.accent === 'rose'
                    ? 'text-rose-600 hover:bg-rose-50/70'
                    : 'text-slate-700 hover:bg-slate-100/80 hover:text-navy-900'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${iconColorClass}`} />
                  <span className="truncate">{item.label}</span>
                </span>

                <span className="flex items-center gap-1.5 shrink-0">
                  {item.pillTag && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[9px] font-extrabold uppercase tracking-wide ${
                        active ? 'bg-white/20 text-white' : item.pillClass
                      }`}
                    >
                      {item.pillTag}
                    </span>
                  )}
                  {typeof item.badgeCount === 'number' && (
                    <span
                      className={`min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-extrabold inline-flex items-center justify-center ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {item.badgeCount}
                    </span>
                  )}
                  {item.showChevron && (
                    <ChevronRight
                      className={`w-3.5 h-3.5 ${
                        active ? 'text-white' : 'text-slate-400'
                      }`}
                    />
                  )}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Aarogya AI Copilot Card */}
        <div className="mt-5 p-4 rounded-2xl bg-gradient-to-br from-indigo-600 via-blue-600 to-trust-600 text-white shadow-lg shadow-indigo-600/20">
          <div className="flex items-center gap-2 mb-1.5">
            <Sparkles className="w-4 h-4 text-amber-300" />
            <h4 className="text-sm font-extrabold">Aarogya AI Copilot</h4>
          </div>
          <p className="text-[11px] text-blue-100 leading-relaxed mb-3">
            Ask medical questions or start hands-free Live Audio Call anytime.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => openAiDrawer(null)}
              className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold border border-white/20 transition"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Text Chat</span>
            </button>
            <button
              type="button"
              onClick={() => setLiveAudioOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-white hover:bg-blue-50 text-indigo-700 text-xs font-extrabold transition shadow-sm"
            >
              <PhoneCall className="w-3.5 h-3.5 text-emerald-600" />
              <span>Live Call</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Vault Status Bar */}
      <div className="shrink-0 mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
          <Lock className="w-3.5 h-3.5" />
          <span>EncryptedVault</span>
        </span>
        <button
          type="button"
          onClick={() => refreshVault()}
          disabled={loadingData}
          title="Refresh vault data"
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FB]">
      <Navbar />

      {/* Mobile Slide-Over Health Vault Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-navy-900/50 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 w-80 max-w-[85vw] bg-white h-full shadow-2xl flex flex-col p-4">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-trust-50 text-trust-600 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <span className="font-extrabold text-base text-navy-900">
                  Health Vault
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              {renderSidebarContent()}
            </div>
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-12">
        <div className="flex items-start gap-6">
          {/* Desktop Left Sidebar */}
          <aside className="hidden lg:flex flex-col w-72 shrink-0 bg-white rounded-3xl border border-slate-200/80 shadow-sm p-4 sticky top-24 max-h-[calc(100vh-7rem)] overflow-hidden">
            {renderSidebarContent()}
          </aside>

          {/* Right Main Content */}
          <main className="flex-1 min-w-0 space-y-5">
            {/* Top Vault Action Header Card */}
            {!hideHeader && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm px-5 py-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(true)}
                  aria-label="Open Vault Navigation"
                  className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition shrink-0"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-2xl font-extrabold text-navy-900 tracking-tight truncate">
                    {title}
                  </h1>
                  {subtitle && (
                    <p className="text-xs sm:text-sm text-slate-500 font-medium truncate">
                      {subtitle}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {headerExtra}
                <button
                  type="button"
                  onClick={() => setUploadModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-trust-600 hover:bg-trust-700 text-white text-xs sm:text-sm font-bold shadow-sm shadow-trust-600/20 transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Upload Record</span>
                </button>
                <button
                  type="button"
                  onClick={() => openAiDrawer(null)}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/70 text-xs sm:text-sm font-bold transition"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Aarogya AI</span>
                </button>
                <Link
                  to="/pranaSetu"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200/70 text-xs sm:text-sm font-bold transition"
                >
                  <QrCode className="w-4 h-4" />
                  <span>PranaSetu</span>
                </Link>
                <Link
                  to="/doctor-qr"
                  className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-trust-700 border border-sky-200/70 text-xs sm:text-sm font-bold transition"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Doctor QR</span>
                </Link>
                <button
                  type="button"
                  onClick={() => refreshVault()}
                  disabled={loadingData}
                  title="Refresh Vault"
                  className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>
            )}

            {/* Routed Page Body */}
            {children}
          </main>
        </div>
      </div>

      {/* Floating Bottom-Right Copilot Action Pills */}
      <div className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-30 flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => setLiveAudioOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-lg shadow-emerald-600/30 transition hover:-translate-y-0.5"
        >
          <PhoneCall className="w-4 h-4" />
          <span>Live Audio Call</span>
        </button>
        <button
          type="button"
          onClick={() => openAiDrawer(null)}
          className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-trust-600 hover:from-indigo-700 hover:to-trust-700 text-white text-xs sm:text-sm font-bold shadow-lg shadow-indigo-600/30 transition hover:-translate-y-0.5"
        >
          <Sparkles className="w-4 h-4" />
          <span>Ask Aarogya AI</span>
        </button>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 px-2 py-1.5 grid grid-cols-5 gap-1">
        <Link
          to="/dashboard"
          className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-bold ${
            isRouteActive(['/dashboard'])
              ? 'text-trust-600 bg-trust-50'
              : 'text-slate-500'
          }`}
        >
          <LayoutDashboard className="w-4 h-4 mb-0.5" />
          <span>Overview</span>
        </Link>
        <Link
          to="/medicalRecords"
          className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-bold ${
            isRouteActive(['/medicalrecords', '/medical-records', '/records', '/vault'])
              ? 'text-trust-600 bg-trust-50'
              : 'text-slate-500'
          }`}
        >
          <LayoutGrid className="w-4 h-4 mb-0.5" />
          <span>Records</span>
        </Link>
        <Link
          to="/pranaSetu"
          className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-bold ${
            isRouteActive(['/pranasetu', '/prana-setu'])
              ? 'text-rose-600 bg-rose-50'
              : 'text-slate-500'
          }`}
        >
          <QrCode className="w-4 h-4 mb-0.5" />
          <span>PranaSetu</span>
        </Link>
        <Link
          to="/consultations"
          className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-bold ${
            isRouteActive(['/consultations', '/chat'])
              ? 'text-trust-600 bg-trust-50'
              : 'text-slate-500'
          }`}
        >
          <MessageSquare className="w-4 h-4 mb-0.5" />
          <span>Doctor Chat</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-bold text-slate-500"
        >
          <Menu className="w-4 h-4 mb-0.5" />
          <span>Vault</span>
        </button>
      </nav>

      <div className="hidden lg:block">
        <Footer />
      </div>

      {/* Shared Vault Modals & Overlays */}
      <UploadRecordModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onUploadSuccess={(record) => {
          addRecord(record);
          setUploadModalOpen(false);
        }}
      />

      <EditProfileModal
        isOpen={editProfileOpen}
        onClose={() => setEditProfileOpen(false)}
        user={user}
        onProfileUpdated={handleUserUpdated}
        onUpdateSuccess={handleUserUpdated}
      />

      <SOSConfirmModal
        isOpen={sosModalOpen}
        onClose={() => setSosModalOpen(false)}
        onSOSCreated={(emergencyId) => {
          navigate(`/emergency-sos/${emergencyId}`);
        }}
      />

      <AiChatAssistantDrawer
        isOpen={aiDrawerOpen}
        onClose={closeAiDrawer}
        referenceRecord={aiReferenceRecord}
      />

      <LiveAudioChatOverlay
        isOpen={liveAudioOpen}
        onClose={() => setLiveAudioOpen(false)}
        referenceRecord={aiReferenceRecord}
      />

      <QuickSymptomReportModal
        isOpen={symptomModalOpen}
        onClose={() => setSymptomModalOpen(false)}
      />
    </div>
  );
}
