import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Map as MapIcon,
  Ambulance,
  Users,
  Siren,
  Navigation,
  History,
  BarChart3,
  Building2,
  Settings,
  LogOut,
  Menu,
  X,
  RefreshCw,
  Bell,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Clock,
  FileHeart,
  Wifi,
  WifiOff,
  Phone,
  MapPin,
} from 'lucide-react';
import { providerApi } from '../api/providers';
import { emergencySosApi } from '../api/emergencySos';
import { createEmergencySocket } from '../api/socket';
import { enableWebPushNotifications, getSavedFcmToken } from '../utils/fcm';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import FleetLiveMap, { MapAmbulanceItem } from '../components/fleet/FleetLiveMap';
import AmbulanceManagementView from '../components/provider/AmbulanceManagementView';
import DriverManagementView from '../components/provider/DriverManagementView';
import TripManagementView from '../components/provider/TripManagementView';
import AnalyticsReportsView from '../components/provider/AnalyticsReportsView';

type NavSection =
  | 'overview'
  | 'live-map'
  | 'ambulances'
  | 'drivers'
  | 'emergencies'
  | 'active-trips'
  | 'trip-history'
  | 'analytics'
  | 'profile'
  | 'settings';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.ComponentType<any> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'live-map', label: 'Live Fleet Map', icon: MapIcon },
  { id: 'ambulances', label: 'Ambulance Management', icon: Ambulance },
  { id: 'drivers', label: 'Driver Management', icon: Users },
  { id: 'emergencies', label: 'Emergency Requests', icon: Siren },
  { id: 'active-trips', label: 'Active Trips', icon: Navigation },
  { id: 'trip-history', label: 'Trip History', icon: History },
  { id: 'analytics', label: 'Reports & Analytics', icon: BarChart3 },
  { id: 'profile', label: 'Provider Profile', icon: Building2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const VERIFICATION_BADGE: Record<string, string> = {
  PENDING: 'bg-amber-100 text-amber-800 border-amber-200',
  UNDER_REVIEW: 'bg-blue-100 text-blue-800 border-blue-200',
  VERIFIED: 'bg-green-100 text-green-800 border-green-200',
  REJECTED: 'bg-rose-100 text-rose-800 border-rose-200',
  SUSPENDED: 'bg-slate-200 text-slate-800 border-slate-300',
};

export default function ProviderPortalPage() {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [activeNav, setActiveNav] = useState<NavSection>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [socketConnected, setSocketConnected] = useState(false);

  const [provider, setProvider] = useState<any>(null);
  const [ambulances, setAmbulances] = useState<MapAmbulanceItem[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<any>({
    totalAmbulances: 0,
    availableAmbulances: 0,
    onDutyAmbulances: 0,
    respondingAmbulances: 0,
    offlineAmbulances: 0,
    totalDrivers: 0,
    completedTrips: 0,
    activeEmergencyRequests: 0,
    pendingOffersCount: 0,
  });
  const [activeTrips, setActiveTrips] = useState<any[]>([]);
  const [requests, setRequests] = useState<{
    pendingOffers: any[];
    assignedEmergencies: any[];
  }>({ pendingOffers: [], assignedEmergencies: [] });
  const [selectedMapAmbulance, setSelectedMapAmbulance] = useState<MapAmbulanceItem | null>(
    null
  );
  const [handoffSummary, setHandoffSummary] = useState<any>(null);
  const [pushEnabled, setPushEnabled] = useState(Boolean(getSavedFcmToken()));

  // Registration form for new providers
  const [regForm, setRegForm] = useState({
    organizationName: '',
    registrationNumber: '',
    licenseNumber: '',
    phone: '',
    emergencyHotline: '',
    email: '',
    city: '',
    state: '',
    docUrl: '',
  });

  // Profile edit form
  const [profileForm, setProfileForm] = useState({
    organizationName: '',
    phone: '',
    emergencyHotline: '',
    email: '',
    address: '',
    city: '',
    state: '',
  });

  const socketRef = useRef<any>(null);

  // Strict role-based routing: Drivers go to /driver-portal
  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated) {
        navigate('/auth?role=provider', { replace: true });
      } else if (user?.role === 'driver') {
        navigate('/driver-portal', { replace: true });
      }
    }
  }, [isAuthenticated, isLoading, user, navigate]);

  const loadAllData = useCallback(async () => {
    if (!isAuthenticated || user?.role === 'driver') return;
    try {
      const meRes = await providerApi.getMe();
      const prov = meRes?.data?.provider || null;
      setProvider(prov);

      if (prov) {
        setProfileForm({
          organizationName: prov.organizationName || '',
          phone: prov.contactDetails?.phone || '',
          emergencyHotline: prov.contactDetails?.emergencyHotline || '',
          email: prov.contactDetails?.email || '',
          address: prov.contactDetails?.address || '',
          city: prov.contactDetails?.city || '',
          state: prov.contactDetails?.state || '',
        });

        const [overviewRes, driversRes, reqRes] = await Promise.all([
          providerApi.getOverview().catch(() => null),
          providerApi.listDrivers().catch(() => null),
          prov.verificationStatus === 'VERIFIED'
            ? providerApi.getEmergencyRequests().catch(() => null)
            : Promise.resolve(null),
        ]);

        if (overviewRes?.data) {
          setMetrics(overviewRes.data.metrics || {});
          setAmbulances(overviewRes.data.ambulances || meRes?.data?.ambulances || []);
          setActiveTrips(overviewRes.data.activeTrips || []);
        } else {
          setAmbulances(meRes?.data?.ambulances || []);
        }

        setDrivers(driversRes?.data || meRes?.data?.drivers || []);
        if (reqRes?.data) {
          setRequests(reqRes.data);
        }
      }
    } catch {
      setProvider(null);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, user?.role]);

  useEffect(() => {
    if (isAuthenticated && user?.role !== 'driver') {
      loadAllData();
    }
  }, [isAuthenticated, user?.role, loadAllData]);

  // Real-time Socket.IO subscription for provider fleet
  useEffect(() => {
    if (!provider?._id) return;

    const socket = createEmergencySocket();
    socketRef.current = socket;

    const joinProviderRoom = () => {
      socket.emit('provider:join', { providerId: provider._id }, (ack: any) => {
        if (ack?.ok) setSocketConnected(true);
      });
    };

    socket.on('connect', joinProviderRoom);
    socket.on('disconnect', () => setSocketConnected(false));

    socket.on('fleet:ambulance_location', (payload: any) => {
      if (!payload?.ambulanceId) return;
      setAmbulances((prev) =>
        prev.map((amb) =>
          amb._id === payload.ambulanceId
            ? {
                ...amb,
                location: payload.location,
                locationUpdatedAt: payload.locationUpdatedAt,
                locationAccuracy: payload.locationAccuracy,
                lastSpeed: payload.speed,
                availability: payload.availability || amb.availability,
                isLocationLive: true,
              }
            : amb
        )
      );
      setSelectedMapAmbulance((prev) =>
        prev && prev._id === payload.ambulanceId
          ? {
              ...prev,
              location: payload.location,
              locationUpdatedAt: payload.locationUpdatedAt,
              locationAccuracy: payload.locationAccuracy,
              lastSpeed: payload.speed,
              isLocationLive: true,
            }
          : prev
      );
    });

    socket.on('fleet:driver_status', () => {
      loadAllData();
    });

    socket.on('fleet:driver_disconnected', (payload: any) => {
      toast.warning(
        'Driver Connection Lost',
        'A driver disconnected from live tracking. Last known GPS location is preserved.'
      );
      if (payload?.driverId) {
        loadAllData();
      }
    });

    socket.on('fleet:trip_updated', () => {
      loadAllData();
    });

    socket.on('provider:emergency_request', (payload: any) => {
      toast.warning(
        'Incoming Emergency SOS!',
        `${payload?.emergencyType?.replace(/_/g, ' ') || 'Emergency'} (${payload?.emergencyId || ''})`
      );
      loadAllData();
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setSocketConnected(false);
    };
  }, [provider?._id, loadAllData, toast]);

  const handleRegisterProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await providerApi.register({
        organizationName: regForm.organizationName,
        registrationDetails: {
          registrationNumber: regForm.registrationNumber,
          licenseNumber: regForm.licenseNumber,
        },
        contactDetails: {
          phone: regForm.phone,
          emergencyHotline: regForm.emergencyHotline || regForm.phone,
          email: regForm.email,
          city: regForm.city,
          state: regForm.state,
        },
        documents: regForm.docUrl
          ? [
              {
                docType: 'REGISTRATION_CERTIFICATE',
                label: 'Registration Document',
                fileUrl: regForm.docUrl,
              },
            ]
          : [],
      });
      toast.success(
        'Provider Registered',
        'Your organization has been submitted for admin verification.'
      );
      loadAllData();
    } catch (err: any) {
      toast.error('Registration Failed', err.message);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await providerApi.updateProfile({
        organizationName: profileForm.organizationName,
        contactDetails: {
          phone: profileForm.phone,
          emergencyHotline: profileForm.emergencyHotline,
          email: profileForm.email,
          address: profileForm.address,
          city: profileForm.city,
          state: profileForm.state,
        },
      });
      toast.success('Profile Saved', 'Provider organization details updated.');
      loadAllData();
    } catch (err: any) {
      toast.error('Save Failed', err.message);
    }
  };

  const handleToggleProviderAvailability = async () => {
    if (!provider) return;
    try {
      await providerApi.updateAvailability({ isAvailable: !provider.isAvailable });
      toast.success(
        'Dispatch Status Updated',
        !provider.isAvailable
          ? 'Organization is now LIVE for emergency requests.'
          : 'Organization dispatch paused.'
      );
      loadAllData();
    } catch (err: any) {
      toast.error('Cannot Update', err.message);
    }
  };

  const handleEnablePush = async () => {
    const res = await enableWebPushNotifications();
    if (res.ok) {
      setPushEnabled(true);
      toast.success('Push Alerts Enabled', 'You will receive browser FCM alerts for incoming SOS.');
    } else {
      toast.error('Web Push Setup', res.error || 'Could not enable push notifications.');
    }
  };

  const handleAcceptRequest = async (emergencyId: string, ambulanceId?: string) => {
    try {
      await providerApi.acceptEmergencyRequest(emergencyId, { ambulanceId });
      toast.success('SOS Accepted', `Emergency ${emergencyId} assigned and trip created.`);
      loadAllData();
    } catch (err: any) {
      toast.error('Accept Failed', err.message);
    }
  };

  const handleRejectRequest = async (emergencyId: string) => {
    try {
      await providerApi.rejectEmergencyRequest(emergencyId, 'Unable to dispatch');
      toast.info('SOS Rejected', `Emergency ${emergencyId} declined.`);
      loadAllData();
    } catch (err: any) {
      toast.error('Reject Failed', err.message);
    }
  };

  const handleEmergencyStatus = async (emergencyId: string, status: string) => {
    try {
      await providerApi.updateEmergencyStatus(emergencyId, status);
      toast.success('Status Updated', `Emergency ${emergencyId} is now ${status}.`);
      loadAllData();
    } catch (err: any) {
      toast.error('Update Failed', err.message);
    }
  };

  const handleViewHandoff = async (emergencyId: string) => {
    try {
      const res = await emergencySosApi.getMedicalHandoff(emergencyId);
      setHandoffSummary(res.data);
    } catch (err: any) {
      toast.error('Medical Handoff Locked', err.message);
    }
  };

  const handleTrackAmbulanceOnMap = (ambulanceId: string) => {
    const found = ambulances.find((a) => a._id === ambulanceId) || null;
    setSelectedMapAmbulance(found);
    setActiveNav('live-map');
  };

  const handleLogout = () => {
    logout();
    navigate('/auth?role=provider');
  };

  if (isLoading || loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-red-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Loading AyuRaksha Fleet Command...
        </p>
      </div>
    );
  }

  // Provider Onboarding Screen (if user hasn't registered an organization yet)
  if (!provider) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="max-w-2xl w-full bg-white rounded-3xl border border-slate-200 shadow-lg p-8 space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-red-600 text-white flex items-center justify-center">
                <Ambulance className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-slate-900">
                  Register Ambulance Provider Organization
                </h1>
                <p className="text-xs text-slate-500">
                  Complete your fleet onboarding to access AyuRaksha Dispatch & Live Tracking.
                </p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Sign Out
            </button>
          </div>

          <form onSubmit={handleRegisterProvider} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Organization Name *
                </label>
                <input
                  required
                  value={regForm.organizationName}
                  onChange={(e) =>
                    setRegForm({ ...regForm, organizationName: e.target.value })
                  }
                  placeholder="LifeLine Emergency Fleet Pvt Ltd"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Registration Number *
                </label>
                <input
                  required
                  value={regForm.registrationNumber}
                  onChange={(e) =>
                    setRegForm({ ...regForm, registrationNumber: e.target.value })
                  }
                  placeholder="AMB-REG-2026-001"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Dispatch Phone *
                </label>
                <input
                  required
                  value={regForm.phone}
                  onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                  placeholder="+91 9811001122"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Official Email *
                </label>
                <input
                  required
                  type="email"
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  placeholder="dispatch@lifelinefleet.in"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">City</label>
                <input
                  value={regForm.city}
                  onChange={(e) => setRegForm({ ...regForm, city: e.target.value })}
                  placeholder="New Delhi"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">State</label>
                <input
                  value={regForm.state}
                  onChange={(e) => setRegForm({ ...regForm, state: e.target.value })}
                  placeholder="Delhi"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm shadow-sm transition"
            >
              Submit Provider Registration
            </button>
          </form>
        </div>
      </div>
    );
  }

  const overviewCards = [
    {
      label: 'Total Ambulances',
      value: metrics.totalAmbulances ?? ambulances.length,
      accent: 'text-slate-900',
      dot: 'bg-slate-800',
    },
    {
      label: 'Available Ambulances',
      value: metrics.availableAmbulances ?? 0,
      accent: 'text-green-700',
      dot: 'bg-green-600',
    },
    {
      label: 'On Duty Ambulances',
      value: metrics.onDutyAmbulances ?? 0,
      accent: 'text-blue-700',
      dot: 'bg-blue-600',
    },
    {
      label: 'Responding to Emergencies',
      value: metrics.respondingAmbulances ?? 0,
      accent: 'text-orange-700',
      dot: 'bg-orange-600',
    },
    {
      label: 'Offline Ambulances',
      value: metrics.offlineAmbulances ?? 0,
      accent: 'text-slate-600',
      dot: 'bg-slate-400',
    },
    {
      label: 'Registered Drivers',
      value: metrics.totalDrivers ?? drivers.length,
      accent: 'text-slate-900',
      dot: 'bg-indigo-600',
    },
    {
      label: 'Completed Trips',
      value: metrics.completedTrips ?? 0,
      accent: 'text-emerald-700',
      dot: 'bg-emerald-600',
    },
    {
      label: 'Active Emergency Requests',
      value: metrics.activeEmergencyRequests ?? 0,
      accent: 'text-red-700',
      dot: 'bg-red-600',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-slate-900/60 lg:hidden"
        />
      )}

      {/* Dark Navy Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-slate-900 text-slate-200 flex flex-col shrink-0 transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-red-600 text-white flex items-center justify-center shadow">
              <Ambulance className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-white tracking-tight leading-none">
                AyuRaksha Fleet
              </div>
              <div className="text-[10px] text-slate-400 font-medium mt-0.5">
                Provider Command
              </div>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            const badgeCount =
              item.id === 'emergencies'
                ? requests.pendingOffers.length
                : item.id === 'active-trips'
                ? activeTrips.length
                : 0;

            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveNav(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
                  isActive
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {badgeCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      isActive ? 'bg-white text-red-700' : 'bg-red-600 text-white'
                    }`}
                  >
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="text-xs">
            <div className="font-bold text-white truncate">{provider.organizationName}</div>
            <div className="text-[11px] text-slate-400 font-mono">{provider.providerId}</div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Operational Header */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-slate-100 text-slate-700"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base font-bold text-slate-900 truncate">
                {NAV_ITEMS.find((n) => n.id === activeNav)?.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${
                VERIFICATION_BADGE[provider.verificationStatus] || VERIFICATION_BADGE.PENDING
              }`}
            >
              {provider.verificationStatus === 'VERIFIED' ? (
                <ShieldCheck className="w-3.5 h-3.5" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5" />
              )}
              {provider.verificationStatus}
            </span>

            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                socketConnected
                  ? 'bg-green-50 text-green-700 border-green-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              {socketConnected ? (
                <Wifi className="w-3.5 h-3.5" />
              ) : (
                <WifiOff className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{socketConnected ? 'Live Sync' : 'Reconnecting'}</span>
            </span>

            <button
              onClick={loadAllData}
              title="Refresh fleet data"
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Verification Notice Banner if not verified */}
        {provider.verificationStatus !== 'VERIFIED' && (
          <div className="bg-amber-50 border-b border-amber-200 px-6 py-3 text-xs text-amber-900 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Your provider organization is currently <strong>{provider.verificationStatus}</strong>. You can register ambulances and drivers now; live SOS dispatch activates once an administrator verifies your organization.
              </span>
            </div>
          </div>
        )}

        {/* Section Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {/* 1. OVERVIEW */}
          {activeNav === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {overviewCards.map((c) => (
                  <div
                    key={c.label}
                    className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm"
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                      <span className={`w-2 h-2 rounded-full ${c.dot}`} />
                      <span className="truncate">{c.label}</span>
                    </div>
                    <div className={`text-2xl sm:text-3xl font-extrabold mt-2 ${c.accent}`}>
                      {c.value}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-sm font-bold text-slate-900">Live Fleet Map Overview</h2>
                    <button
                      onClick={() => setActiveNav('live-map')}
                      className="text-xs font-semibold text-red-600 hover:text-red-700"
                    >
                      Open Full Map &rarr;
                    </button>
                  </div>
                  <FleetLiveMap
                    ambulances={ambulances}
                    onSelectAmbulance={(amb) => handleTrackAmbulanceOnMap(amb._id)}
                    heightClass="h-80"
                  />
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-sm font-bold text-slate-900">Active Emergency Trips</h2>
                    <button
                      onClick={() => setActiveNav('active-trips')}
                      className="text-xs font-semibold text-red-600 hover:text-red-700"
                    >
                      View All
                    </button>
                  </div>

                  {activeTrips.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center py-8 text-xs text-slate-500">
                      <Navigation className="w-8 h-8 text-slate-300 mb-2" />
                      No active trips right now.
                    </div>
                  ) : (
                    <div className="space-y-2.5 overflow-y-auto max-h-80">
                      {activeTrips.map((t) => (
                        <div
                          key={t._id}
                          className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-slate-900">{t.tripId}</span>
                            <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 font-bold text-[10px]">
                              {t.status.replace(/_/g, ' ')}
                            </span>
                          </div>
                          <div className="font-semibold text-slate-700">
                            {t.emergencyType?.replace(/_/g, ' ')}
                          </div>
                          <div className="text-slate-500">
                            {t.ambulanceId?.vehicleNumber || '—'} &bull;{' '}
                            {t.driverId?.name || 'Unassigned'}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 2. LIVE FLEET MAP */}
          {activeNav === 'live-map' && (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <FleetLiveMap
                  ambulances={ambulances}
                  selectedAmbulanceId={selectedMapAmbulance?._id || null}
                  onSelectAmbulance={(amb) => setSelectedMapAmbulance(amb)}
                  heightClass="h-[600px]"
                />
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col h-[660px]">
                <h3 className="text-sm font-bold text-slate-900 mb-3">
                  Fleet Units ({ambulances.length})
                </h3>
                <div className="flex-1 overflow-y-auto space-y-2">
                  {ambulances.map((amb) => {
                    const isSelected = selectedMapAmbulance?._id === amb._id;
                    return (
                      <button
                        key={amb._id}
                        onClick={() => setSelectedMapAmbulance(amb)}
                        className={`w-full text-left p-3 rounded-xl border transition text-xs ${
                          isSelected
                            ? 'border-red-600 bg-red-50/50'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900">{amb.vehicleNumber}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              amb.availability === 'AVAILABLE'
                                ? 'bg-green-100 text-green-800'
                                : amb.availability === 'BUSY'
                                ? 'bg-orange-100 text-orange-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {amb.availability}
                          </span>
                        </div>
                        <div className="text-slate-500 mt-1">
                          {amb.ambulanceType} &bull;{' '}
                          {amb.assignedDriverId?.name || 'Unassigned'}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {amb.locationUpdatedAt
                            ? `${amb.isLocationLive ? 'Live' : 'Last known'}: ${new Date(
                                amb.locationUpdatedAt
                              ).toLocaleTimeString()}`
                            : 'No GPS yet'}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {selectedMapAmbulance && (
                  <div className="mt-3 pt-3 border-t border-slate-200 text-xs space-y-1.5">
                    <div className="font-bold text-slate-900">
                      Selected: {selectedMapAmbulance.vehicleNumber}
                    </div>
                    <div className="text-slate-600">
                      Driver: {selectedMapAmbulance.assignedDriverId?.name || 'Unassigned'}
                    </div>
                    {selectedMapAmbulance.location?.coordinates && (
                      <div className="font-mono text-[11px] text-slate-500">
                        GPS: {selectedMapAmbulance.location.coordinates[1].toFixed(5)},{' '}
                        {selectedMapAmbulance.location.coordinates[0].toFixed(5)}
                      </div>
                    )}
                    {selectedMapAmbulance.lastSpeed != null && (
                      <div className="text-slate-600">
                        Speed: {Math.round(selectedMapAmbulance.lastSpeed * 3.6)} km/h
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 3. AMBULANCE MANAGEMENT */}
          {activeNav === 'ambulances' && (
            <AmbulanceManagementView
              ambulances={ambulances}
              drivers={drivers}
              onRefresh={loadAllData}
              onTrackOnMap={handleTrackAmbulanceOnMap}
            />
          )}

          {/* 4. DRIVER MANAGEMENT */}
          {activeNav === 'drivers' && (
            <DriverManagementView
              drivers={drivers}
              ambulances={ambulances}
              onRefresh={loadAllData}
            />
          )}

          {/* 5. EMERGENCY REQUESTS */}
          {activeNav === 'emergencies' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Emergency SOS Dispatch</h2>
                <p className="text-sm text-slate-500">
                  Accept incoming patient SOS requests, dispatch ambulances, and access verified PranSetu medical handoffs.
                </p>
              </div>

              {/* Pending Offers */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <h3 className="text-sm font-bold text-red-700 flex items-center gap-2">
                  <Siren className="w-4 h-4" />
                  Incoming SOS Offers ({requests.pendingOffers.length})
                </h3>
                {requests.pendingOffers.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">
                    No pending SOS offers right now. Incoming emergencies within your service radius appear here in real time.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {requests.pendingOffers.map((offer) => (
                      <div
                        key={offer.emergencyId}
                        className="p-4 rounded-xl border-2 border-red-200 bg-red-50/40 space-y-3"
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="font-mono text-xs font-bold text-red-700">
                              {offer.emergencyId}
                            </div>
                            <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                              {offer.emergencyType?.replace(/_/g, ' ')}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold">
                            {offer.priority}
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                          <span>
                            {offer.manualAddress || 'Live GPS Location'}{' '}
                            {offer.distanceMeters != null &&
                              `(${(offer.distanceMeters / 1000).toFixed(1)} km away)`}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            onClick={() =>
                              handleAcceptRequest(offer.emergencyId, offer.suggestedAmbulanceId)
                            }
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-bold"
                          >
                            <CheckCircle2 className="w-4 h-4" /> Accept & Dispatch
                          </button>
                          <button
                            onClick={() => handleRejectRequest(offer.emergencyId)}
                            className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold"
                          >
                            <XCircle className="w-4 h-4" /> Decline
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Assigned Active Emergencies */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Assigned Emergencies ({requests.assignedEmergencies.length})
                </h3>
                {requests.assignedEmergencies.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">No active assigned emergencies.</p>
                ) : (
                  <div className="space-y-3">
                    {requests.assignedEmergencies.map((emg) => (
                      <div
                        key={emg.emergencyId}
                        className="p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-slate-900">
                              {emg.emergencyId}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-800">
                              {emg.status}
                            </span>
                          </div>
                          <div className="text-sm font-bold text-slate-800">
                            {emg.emergencyType?.replace(/_/g, ' ')}
                          </div>
                          <div className="text-xs text-slate-500">
                            Vehicle: {emg.assignedAmbulanceId?.vehicleNumber || '—'} &bull; Driver:{' '}
                            {emg.assignedDriverId?.name || '—'}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {emg.status === 'ACCEPTED' && (
                            <button
                              onClick={() => handleEmergencyStatus(emg.emergencyId, 'DISPATCHED')}
                              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                            >
                              Mark Dispatched
                            </button>
                          )}
                          {emg.status === 'DISPATCHED' && (
                            <button
                              onClick={() => handleEmergencyStatus(emg.emergencyId, 'ON_THE_WAY')}
                              className="px-3 py-1.5 rounded-lg bg-orange-600 text-white text-xs font-semibold"
                            >
                              En Route
                            </button>
                          )}
                          {['ARRIVED', 'PICKED_UP'].includes(emg.status) && (
                            <button
                              onClick={() => handleViewHandoff(emg.emergencyId)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                            >
                              <FileHeart className="w-3.5 h-3.5" /> PranSetu Handoff
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 6. ACTIVE TRIPS */}
          {activeNav === 'active-trips' && (
            <TripManagementView
              mode="active"
              ambulances={ambulances}
              drivers={drivers}
              onRefreshParent={loadAllData}
            />
          )}

          {/* 7. TRIP HISTORY */}
          {activeNav === 'trip-history' && (
            <TripManagementView
              mode="history"
              ambulances={ambulances}
              drivers={drivers}
              onRefreshParent={loadAllData}
            />
          )}

          {/* 8. REPORTS & ANALYTICS */}
          {activeNav === 'analytics' && <AnalyticsReportsView />}

          {/* 9. PROVIDER PROFILE */}
          {activeNav === 'profile' && (
            <div className="max-w-3xl bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Provider Organization Profile</h2>
                <p className="text-xs text-slate-500">
                  Provider ID: <span className="font-mono font-bold">{provider.providerId}</span>{' '}
                  &bull; Registration:{' '}
                  <span className="font-mono">{provider.registrationDetails?.registrationNumber}</span>
                </p>
              </div>
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Organization Name
                    </label>
                    <input
                      value={profileForm.organizationName}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, organizationName: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Official Email
                    </label>
                    <input
                      value={profileForm.email}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, email: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Primary Phone
                    </label>
                    <input
                      value={profileForm.phone}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, phone: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      24/7 Emergency Hotline
                    </label>
                    <input
                      value={profileForm.emergencyHotline}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, emergencyHotline: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">City</label>
                    <input
                      value={profileForm.city}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, city: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">State</label>
                    <input
                      value={profileForm.state}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, state: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Address</label>
                  <input
                    value={profileForm.address}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, address: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
                >
                  Save Profile Changes
                </button>
              </form>
            </div>
          )}

          {/* 10. SETTINGS */}
          {activeNav === 'settings' && (
            <div className="max-w-2xl space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Emergency Dispatch Availability
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    When enabled (and verified), your available ambulances receive live SOS requests.
                  </p>
                </div>
                <button
                  onClick={handleToggleProviderAvailability}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                    provider.isAvailable
                      ? 'bg-green-600 text-white hover:bg-green-700'
                      : 'bg-slate-200 text-slate-800 hover:bg-slate-300'
                  }`}
                >
                  {provider.isAvailable ? 'LIVE / RECEIVING SOS' : 'PAUSED / OFFLINE'}
                </button>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Browser Push Notifications (FCM)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Receive instant desktop alerts when a new emergency SOS is offered to your fleet.
                  </p>
                </div>
                <button
                  onClick={handleEnablePush}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold ${
                    pushEnabled
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-red-600 text-white hover:bg-red-700'
                  }`}
                >
                  <Bell className="w-3.5 h-3.5" />
                  {pushEnabled ? 'Enabled' : 'Enable Push Alerts'}
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* PranSetu Medical Handoff Modal */}
      {handoffSummary && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-xl border border-slate-200 max-h-[85vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <FileHeart className="w-5 h-5 text-red-600" />
                PranSetu Emergency Medical Handoff
              </h3>
              <button
                onClick={() => setHandoffSummary(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50">
                <div className="text-slate-400">Patient</div>
                <div className="font-bold text-slate-900">
                  {handoffSummary.patientIdentity?.name || 'Unavailable'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50">
                <div className="text-slate-400">Blood Group</div>
                <div className="font-bold text-red-700">
                  {handoffSummary.patientIdentity?.bloodGroup || 'Unavailable'}
                </div>
              </div>
            </div>
            <div className="text-xs space-y-2">
              <div>
                <strong>Allergies:</strong>{' '}
                {handoffSummary.knownAllergies?.items?.length
                  ? handoffSummary.knownAllergies.items.join(', ')
                  : 'None on file'}
              </div>
              <div>
                <strong>Critical Conditions:</strong>{' '}
                {handoffSummary.existingConditions?.items?.length
                  ? handoffSummary.existingConditions.items.join(', ')
                  : 'None on file'}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
