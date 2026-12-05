import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Ambulance,
  Power,
  MapPin,
  Navigation,
  Phone,
  ShieldAlert,
  CheckCircle2,
  Clock,
  Wifi,
  WifiOff,
  Compass,
  Hospital,
  History,
  LayoutDashboard,
  Map as MapIcon,
  LogOut,
  KeyRound,
  AlertTriangle,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { driverApi } from '../api/driver';
import { authApi } from '../api/auth';
import { createEmergencySocket } from '../api/socket';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import FleetLiveMap from '../components/fleet/FleetLiveMap';

type DriverTab = 'dashboard' | 'map' | 'trips';

const TRIP_STEPS = [
  { key: 'ASSIGNED', label: 'Assigned' },
  { key: 'ACCEPTED', label: 'Accepted' },
  { key: 'EN_ROUTE_TO_PICKUP', label: 'En Route to Pickup' },
  { key: 'ARRIVED_AT_PICKUP', label: 'Arrived at Pickup' },
  { key: 'PATIENT_PICKED_UP', label: 'Patient Picked Up' },
  { key: 'EN_ROUTE_TO_HOSPITAL', label: 'En Route to Hospital' },
  { key: 'COMPLETED', label: 'Completed' },
];

const NEXT_ACTION_MAP: Record<
  string,
  { nextStatus: string; buttonLabel: string; colorClass: string }
> = {
  ASSIGNED: {
    nextStatus: 'ACCEPTED',
    buttonLabel: 'Accept Emergency Assignment',
    colorClass: 'bg-green-600 hover:bg-green-700',
  },
  ACCEPTED: {
    nextStatus: 'EN_ROUTE_TO_PICKUP',
    buttonLabel: 'Start Trip to Pickup',
    colorClass: 'bg-red-600 hover:bg-red-700',
  },
  EN_ROUTE_TO_PICKUP: {
    nextStatus: 'ARRIVED_AT_PICKUP',
    buttonLabel: 'Mark Arrived at Pickup',
    colorClass: 'bg-orange-600 hover:bg-orange-700',
  },
  ARRIVED_AT_PICKUP: {
    nextStatus: 'PATIENT_PICKED_UP',
    buttonLabel: 'Mark Patient Picked Up',
    colorClass: 'bg-indigo-600 hover:bg-indigo-700',
  },
  PATIENT_PICKED_UP: {
    nextStatus: 'EN_ROUTE_TO_HOSPITAL',
    buttonLabel: 'Start Trip to Hospital',
    colorClass: 'bg-blue-600 hover:bg-blue-700',
  },
  EN_ROUTE_TO_HOSPITAL: {
    nextStatus: 'COMPLETED',
    buttonLabel: 'Mark Arrived & Complete Trip',
    colorClass: 'bg-emerald-600 hover:bg-emerald-700',
  },
};

type GpsState = 'IDLE' | 'REQUESTING' | 'LIVE' | 'DENIED' | 'UNAVAILABLE' | 'ERROR';

export default function DriverPortalPage() {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState<DriverTab>('dashboard');
  const [loading, setLoading] = useState(true);
  const [dutyBusy, setDutyBusy] = useState(false);
  const [tripBusy, setTripBusy] = useState(false);

  const [driver, setDriver] = useState<any>(null);
  const [account, setAccount] = useState<any>(null);
  const [provider, setProvider] = useState<any>(null);
  const [ambulance, setAmbulance] = useState<any>(null);
  const [activeTrip, setActiveTrip] = useState<any>(null);
  const [stats, setStats] = useState({ todayCompletedTrips: 0, totalCompletedTrips: 0 });
  const [tripHistory, setTripHistory] = useState<any[]>([]);

  // Live GPS & Connectivity State
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [socketConnected, setSocketConnected] = useState(false);
  const [gpsState, setGpsState] = useState<GpsState>('IDLE');
  const [gpsErrorMsg, setGpsErrorMsg] = useState<string>('');
  const [liveCoords, setLiveCoords] = useState<[number, number] | null>(null); // [lng, lat]
  const [liveAccuracy, setLiveAccuracy] = useState<number | null>(null);
  const [liveSpeed, setLiveSpeed] = useState<number | null>(null);
  const [lastGpsSentAt, setLastGpsSentAt] = useState<string | null>(null);

  // Password Change Modal (for mustChangePassword)
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [pwSaving, setPwSaving] = useState(false);

  const socketRef = useRef<any>(null);
  const watchIdRef = useRef<number | null>(null);
  const lastTransmitMsRef = useRef<number>(0);

  // Strict role guard: only drivers
  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated) {
        navigate('/driver-login', { replace: true });
      } else if (user?.role !== 'driver') {
        navigate(user?.role === 'provider' ? '/provider-portal' : '/dashboard', {
          replace: true,
        });
      }
    }
  }, [isAuthenticated, isLoading, user, navigate]);

  const loadDriverState = useCallback(async () => {
    if (!isAuthenticated || user?.role !== 'driver') return;
    try {
      const [dashRes, tripsRes] = await Promise.all([
        driverApi.getDashboard(),
        driverApi.listTrips({ scope: 'history', limit: 20 }).catch(() => null),
      ]);
      const d = dashRes.data;
      setDriver(d.driver);
      setAccount(d.account);
      setProvider(d.provider);
      setAmbulance(d.ambulance);
      setActiveTrip(d.activeTrip || null);
      setStats(d.stats || { todayCompletedTrips: 0, totalCompletedTrips: 0 });
      if (tripsRes?.data) setTripHistory(tripsRes.data);

      // Seed last known ambulance coordinates if no live fix yet
      if (
        !liveCoords &&
        Array.isArray(d.ambulance?.location?.coordinates) &&
        d.ambulance.location.coordinates.length === 2
      ) {
        setLiveCoords(d.ambulance.location.coordinates);
        setLastGpsSentAt(d.ambulance.locationUpdatedAt || null);
      }
    } catch (err: any) {
      toast.error('Driver Portal Error', err.message || 'Unable to load driver dashboard.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, user?.role, toast]);

  useEffect(() => {
    if (isAuthenticated && user?.role === 'driver') {
      loadDriverState();
    }
  }, [isAuthenticated, user?.role, loadDriverState]);

  // Network online/offline listeners with automatic trip restoration on reconnect
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      toast.success('Back Online', 'Restoring active trip and resuming live GPS sync.');
      loadDriverState();
    };
    const onOffline = () => {
      setIsOnline(false);
      toast.warning('Connection Lost', 'You are offline. GPS updates will resume once reconnected.');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [loadDriverState, toast]);

  // Real-time Socket.IO connection for driver room
  useEffect(() => {
    if (!isAuthenticated || user?.role !== 'driver') return;

    const socket = createEmergencySocket();
    socketRef.current = socket;

    const joinDriver = () => {
      socket.emit('driver:join', {}, (ack: any) => {
        if (ack?.ok) setSocketConnected(true);
      });
    };

    socket.on('connect', () => {
      joinDriver();
      loadDriverState();
    });
    socket.on('disconnect', () => setSocketConnected(false));

    socket.on('driver:trip_assigned', (payload: any) => {
      toast.warning(
        'New Emergency Assigned!',
        `${payload?.emergencyType?.replace(/_/g, ' ') || 'Emergency'} (${payload?.tripId || ''})`
      );
      loadDriverState();
    });

    socket.on('driver:trip_updated', () => {
      loadDriverState();
    });

    socket.on('driver:trip_cancelled', (payload: any) => {
      toast.info('Trip Cancelled', payload?.reason || 'Your assigned trip was cancelled.');
      loadDriverState();
    });

    socket.on('driver:assignment_updated', () => {
      toast.info('Vehicle Assignment Updated', 'Your assigned ambulance has been updated.');
      loadDriverState();
    });

    socket.on('driver:account_deactivated', () => {
      toast.error('Account Deactivated', 'Your driver account was deactivated by your provider.');
      logout();
      navigate('/driver-login', { replace: true });
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setSocketConnected(false);
    };
  }, [isAuthenticated, user?.role, loadDriverState, logout, navigate, toast]);

  // Real Browser Geolocation API (watchPosition) — ONLY when on duty & location sharing enabled
  const shouldTrackGps = Boolean(
    driver &&
      ambulance &&
      driver.dutyStatus !== 'OFF_DUTY' &&
      driver.locationSharingEnabled
  );

  useEffect(() => {
    if (!shouldTrackGps) {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setGpsState('IDLE');
      setGpsErrorMsg('');
      return;
    }

    if (!('geolocation' in navigator)) {
      setGpsState('UNAVAILABLE');
      setGpsErrorMsg('Geolocation is not supported by this browser/device.');
      return;
    }

    setGpsState('REQUESTING');
    setGpsErrorMsg('');

    const transmitLocation = (pos: GeolocationPosition) => {
      const { latitude, longitude, accuracy, speed, heading } = pos.coords;
      const nowMs = Date.now();
      const isoTime = new Date(pos.timestamp || nowMs).toISOString();

      setLiveCoords([longitude, latitude]);
      setLiveAccuracy(accuracy != null ? Math.round(accuracy) : null);
      setLiveSpeed(speed != null && speed >= 0 ? speed : null);
      setGpsState('LIVE');
      setGpsErrorMsg('');

      // Battery-conscious throttling: send to server at most once every 5 seconds
      if (nowMs - lastTransmitMsRef.current < 5000) return;
      if (!navigator.onLine) return;
      lastTransmitMsRef.current = nowMs;

      const payload = {
        latitude,
        longitude,
        accuracy: accuracy != null ? Math.round(accuracy) : null,
        speed: speed != null && speed >= 0 ? speed : null,
        heading: heading != null && heading >= 0 ? heading : null,
        timestamp: isoTime,
      };

      const socket = socketRef.current;
      if (socket && socket.connected) {
        socket.emit('driver:location_update', payload, (ack: any) => {
          if (ack?.ok) {
            setLastGpsSentAt(isoTime);
          } else {
            // Fallback to REST API
            driverApi
              .submitLocation(payload)
              .then(() => setLastGpsSentAt(isoTime))
              .catch(() => {});
          }
        });
      } else {
        driverApi
          .submitLocation(payload)
          .then(() => setLastGpsSentAt(isoTime))
          .catch(() => {});
      }
    };

    const handleGpsError = (err: GeolocationPositionError) => {
      if (err.code === err.PERMISSION_DENIED) {
        setGpsState('DENIED');
        setGpsErrorMsg(
          'Location permission denied. Live ambulance tracking is unavailable until you grant GPS permission in browser settings.'
        );
      } else if (err.code === err.POSITION_UNAVAILABLE) {
        setGpsState('UNAVAILABLE');
        setGpsErrorMsg('Device GPS signal is currently unavailable.');
      } else {
        setGpsState('ERROR');
        setGpsErrorMsg(err.message || 'Unable to acquire GPS fix.');
      }
    };

    watchIdRef.current = navigator.geolocation.watchPosition(
      transmitLocation,
      handleGpsError,
      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 15000,
      }
    );

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [shouldTrackGps]);

  const handleToggleDuty = async () => {
    if (!driver) return;
    setDutyBusy(true);
    try {
      const nextDuty = driver.dutyStatus === 'OFF_DUTY' ? 'ON_DUTY' : 'OFF_DUTY';
      await driverApi.updateDuty({
        dutyStatus: nextDuty,
        isAvailable: nextDuty === 'ON_DUTY',
        locationSharingEnabled: nextDuty === 'ON_DUTY',
      });
      toast.success(
        nextDuty === 'ON_DUTY' ? 'Duty Started' : 'Duty Ended',
        nextDuty === 'ON_DUTY'
          ? 'Live GPS sharing activated for your assigned ambulance.'
          : 'You are now off duty. GPS tracking stopped.'
      );
      await loadDriverState();
    } catch (err: any) {
      toast.error('Duty Update Failed', err.message);
    } finally {
      setDutyBusy(false);
    }
  };

  const handleToggleAvailability = async () => {
    if (!driver || driver.dutyStatus === 'OFF_DUTY') return;
    setDutyBusy(true);
    try {
      const nextAvail = !driver.isAvailable;
      await driverApi.updateDuty({ isAvailable: nextAvail });
      toast.info(
        nextAvail ? 'Marked Available' : 'Marked Unavailable',
        nextAvail
          ? 'You are ready to accept emergency assignments.'
          : 'Paused for new emergency assignments.'
      );
      await loadDriverState();
    } catch (err: any) {
      toast.error('Update Failed', err.message);
    } finally {
      setDutyBusy(false);
    }
  };

  const handleAdvanceTrip = async () => {
    if (!activeTrip) return;
    const action = NEXT_ACTION_MAP[activeTrip.status];
    if (!action) return;

    setTripBusy(true);
    try {
      await driverApi.updateTripStatus(
        activeTrip.tripId,
        action.nextStatus,
        '',
        liveCoords
      );
      toast.success(
        'Trip Updated',
        `Status changed to ${action.nextStatus.replace(/_/g, ' ')}.`
      );
      await loadDriverState();
    } catch (err: any) {
      toast.error('Status Update Failed', err.message);
    } finally {
      setTripBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirm) {
      toast.error('Password Mismatch', 'New password and confirmation must match.');
      return;
    }
    setPwSaving(true);
    try {
      await authApi.changePassword(pwForm.currentPassword, pwForm.newPassword);
      toast.success('Password Updated', 'Your personal password is now active.');
      setShowPasswordModal(false);
      setPwForm({ currentPassword: '', newPassword: '', confirm: '' });
      loadDriverState();
    } catch (err: any) {
      toast.error('Password Change Failed', err.message);
    } finally {
      setPwSaving(false);
    }
  };

  const openGoogleMapsNav = (coords?: [number, number], address?: string) => {
    if (coords && coords.length === 2) {
      window.open(
        `https://www.google.com/maps/dir/?api=1&destination=${coords[1]},${coords[0]}&travelmode=driving`,
        '_blank'
      );
    } else if (address) {
      window.open(
        `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}&travelmode=driving`,
        '_blank'
      );
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/driver-login');
  };

  if (isLoading || loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-red-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Loading Driver Portal...
        </p>
      </div>
    );
  }

  const isOnDuty = driver?.dutyStatus !== 'OFF_DUTY';
  const nextAction = activeTrip ? NEXT_ACTION_MAP[activeTrip.status] : null;
  const currentStepIndex = activeTrip
    ? Math.max(0, TRIP_STEPS.findIndex((s) => s.key === activeTrip.status))
    : -1;

  return (
    <div className="min-h-screen bg-slate-100 pb-20 flex flex-col">
      {/* Mobile-First Top Bar */}
      <header className="sticky top-0 z-30 bg-slate-900 text-white px-4 py-3 shadow-md">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-red-600 flex items-center justify-center shrink-0">
              <Ambulance className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold truncate">
                {driver?.name || user?.name}
              </div>
              <div className="text-[11px] text-slate-300 truncate">
                {ambulance
                  ? `${ambulance.vehicleNumber} • ${ambulance.ambulanceType}`
                  : 'No ambulance assigned'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* GPS Indicator Pill */}
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                gpsState === 'LIVE'
                  ? 'bg-green-500/20 text-green-300 border border-green-500/40'
                  : gpsState === 'DENIED' || gpsState === 'ERROR' || gpsState === 'UNAVAILABLE'
                  ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                  : 'bg-slate-800 text-slate-400 border border-slate-700'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              {gpsState === 'LIVE'
                ? 'GPS Live'
                : gpsState === 'REQUESTING'
                ? 'GPS...'
                : gpsState === 'DENIED'
                ? 'GPS Denied'
                : 'GPS Off'}
            </span>

            <button
              onClick={loadDriverState}
              title="Refresh"
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              onClick={handleLogout}
              title="Sign Out"
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Network / GPS / Temp Password Banners */}
      <div className="max-w-2xl w-full mx-auto px-4 pt-3 space-y-2.5">
        {!isOnline && (
          <div className="p-3 rounded-xl bg-amber-100 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            You are offline. Active trip state is saved and GPS will resume automatically when internet returns.
          </div>
        )}

        {account?.mustChangePassword && (
          <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-blue-600 shrink-0" />
              <span>
                You logged in with a temporary password. Please set your own password now.
              </span>
            </div>
            <button
              onClick={() => setShowPasswordModal(true)}
              className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-bold shrink-0"
            >
              Change
            </button>
          </div>
        )}

        {(gpsState === 'DENIED' || gpsState === 'UNAVAILABLE' || gpsState === 'ERROR') && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Live Tracking Unavailable</div>
              <div className="mt-0.5">{gpsErrorMsg}</div>
            </div>
          </div>
        )}
      </div>

      {/* Main Mobile-First Content */}
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-4 space-y-4">
        {/* TAB 1: DASHBOARD */}
        {activeTab === 'dashboard' && (
          <>
            {/* Duty & Availability Control Card */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Current Duty Status
                  </div>
                  <div className="text-lg font-extrabold text-slate-900 mt-0.5 flex items-center gap-2">
                    <span
                      className={`w-3 h-3 rounded-full ${
                        driver?.dutyStatus === 'ON_TRIP'
                          ? 'bg-orange-500 animate-pulse'
                          : driver?.dutyStatus === 'ON_DUTY'
                          ? 'bg-green-500 animate-pulse'
                          : 'bg-slate-400'
                      }`}
                    />
                    {driver?.dutyStatus?.replace(/_/g, ' ') || 'OFF DUTY'}
                  </div>
                </div>

                <div className="text-right text-xs">
                  <div className="text-slate-400">Today's Trips</div>
                  <div className="text-xl font-extrabold text-slate-900">
                    {stats.todayCompletedTrips}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  onClick={handleToggleDuty}
                  disabled={dutyBusy || Boolean(activeTrip)}
                  className={`w-full py-3.5 px-4 rounded-xl font-bold text-sm text-white flex items-center justify-center gap-2 shadow-sm transition disabled:opacity-50 ${
                    isOnDuty
                      ? 'bg-slate-800 hover:bg-slate-900'
                      : 'bg-green-600 hover:bg-green-700'
                  }`}
                >
                  <Power className="w-5 h-5" />
                  {isOnDuty ? 'End Duty' : 'Start Duty & Share GPS'}
                </button>

                <button
                  onClick={handleToggleAvailability}
                  disabled={dutyBusy || !isOnDuty || Boolean(activeTrip)}
                  className={`w-full py-3.5 px-4 rounded-xl font-bold text-sm border transition disabled:opacity-40 ${
                    driver?.isAvailable
                      ? 'bg-green-50 border-green-300 text-green-800'
                      : 'bg-slate-50 border-slate-300 text-slate-700'
                  }`}
                >
                  {driver?.isAvailable ? 'Status: Available' : 'Status: Unavailable'}
                </button>
              </div>

              {/* Assigned Ambulance Summary */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                <div>
                  <div className="text-slate-400 font-semibold">Assigned Ambulance</div>
                  <div className="font-bold text-slate-900 text-sm mt-0.5">
                    {ambulance
                      ? `${ambulance.vehicleNumber} (${ambulance.ambulanceType})`
                      : 'Not assigned yet — contact provider'}
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    Provider: {provider?.organizationName || '—'}
                  </div>
                </div>
                {provider?.contactDetails?.emergencyHotline && (
                  <a
                    href={`tel:${provider.contactDetails.emergencyHotline}`}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 font-bold shadow-xs"
                  >
                    <Phone className="w-3.5 h-3.5 text-red-600" />
                    Dispatch
                  </a>
                )}
              </div>

              {lastGpsSentAt && (
                <div className="text-[11px] text-slate-500 flex items-center justify-between px-1">
                  <span className="inline-flex items-center gap-1">
                    {socketConnected ? (
                      <Wifi className="w-3.5 h-3.5 text-green-600" />
                    ) : (
                      <WifiOff className="w-3.5 h-3.5 text-amber-600" />
                    )}
                    {socketConnected ? 'Real-time sync connected' : 'Using HTTP sync'}
                  </span>
                  <span>
                    Last GPS: {new Date(lastGpsSentAt).toLocaleTimeString()}
                    {liveAccuracy != null ? ` (±${liveAccuracy}m)` : ''}
                  </span>
                </div>
              )}
            </div>

            {/* Prominent Active Emergency Assignment Card */}
            {activeTrip ? (
              <div className="bg-white rounded-2xl border-2 border-red-500 p-5 shadow-md space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-extrabold uppercase tracking-wider">
                      <ShieldAlert className="w-3 h-3" />
                      Active Emergency • {activeTrip.priority}
                    </span>
                    <h2 className="text-lg font-extrabold text-slate-900 mt-1.5">
                      {activeTrip.emergencyType?.replace(/_/g, ' ')}
                    </h2>
                    <div className="text-xs font-mono text-slate-500">
                      Trip {activeTrip.tripId}
                      {activeTrip.emergencyId ? ` • SOS ${activeTrip.emergencyId}` : ''}
                    </div>
                  </div>
                </div>

                {/* 7-Step Trip Progress Indicator */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-red-700">
                      Step {currentStepIndex + 1} of {TRIP_STEPS.length}:{' '}
                      {TRIP_STEPS[currentStepIndex]?.label || activeTrip.status}
                    </span>
                    <span className="text-slate-400">
                      {Math.round(((currentStepIndex + 1) / TRIP_STEPS.length) * 100)}%
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-red-600 rounded-full transition-all"
                      style={{
                        width: `${Math.round(((currentStepIndex + 1) / TRIP_STEPS.length) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Pickup & Destination Cards */}
                <div className="space-y-2.5 text-xs">
                  <div className="p-3.5 rounded-xl bg-red-50/70 border border-red-200 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold text-red-900">Pickup Location</div>
                        <div className="text-slate-700 mt-0.5">
                          {activeTrip.pickupAddress || 'Live Patient GPS Coordinates'}
                        </div>
                        {activeTrip.patientSummary?.displayName && (
                          <div className="text-slate-500 mt-0.5">
                            Contact: {activeTrip.patientSummary.displayName}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col gap-1.5 shrink-0">
                      <button
                        onClick={() =>
                          openGoogleMapsNav(
                            activeTrip.pickupLocation?.coordinates,
                            activeTrip.pickupAddress
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-600 text-white font-bold text-[11px]"
                      >
                        <ExternalLink className="w-3 h-3" /> Navigate
                      </button>
                      {activeTrip.patientSummary?.contactPhone && (
                        <a
                          href={`tel:${activeTrip.patientSummary.contactPhone}`}
                          className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-red-200 text-red-700 font-bold text-[11px]"
                        >
                          <Phone className="w-3 h-3" /> Call
                        </a>
                      )}
                    </div>
                  </div>

                  {activeTrip.destinationHospital?.name && (
                    <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2">
                        <Hospital className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-bold text-blue-900">Destination Hospital</div>
                          <div className="text-slate-700 mt-0.5">
                            {activeTrip.destinationHospital.name}
                          </div>
                          {activeTrip.destinationHospital.address && (
                            <div className="text-slate-500">
                              {activeTrip.destinationHospital.address}
                            </div>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={() =>
                          openGoogleMapsNav(
                            activeTrip.destinationHospital.location?.coordinates,
                            activeTrip.destinationHospital.address ||
                              activeTrip.destinationHospital.name
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 text-white font-bold text-[11px] shrink-0"
                      >
                        <ExternalLink className="w-3 h-3" /> Navigate
                      </button>
                    </div>
                  )}
                </div>

                {/* Large Accessible Primary Workflow Action Button */}
                {nextAction && (
                  <button
                    onClick={handleAdvanceTrip}
                    disabled={tripBusy}
                    className={`w-full py-4 px-5 rounded-2xl text-white font-extrabold text-base shadow-md transition disabled:opacity-50 flex items-center justify-center gap-2 ${nextAction.colorClass}`}
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    {tripBusy ? 'Updating Trip...' : nextAction.buttonLabel}
                  </button>
                )}
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
                <Navigation className="w-10 h-10 text-slate-300 mx-auto" />
                <h3 className="text-sm font-bold text-slate-800">
                  No Active Emergency Assignment
                </h3>
                <p className="text-xs text-slate-500">
                  {isOnDuty
                    ? 'You are on duty and live. Incoming emergency assignments from your provider will appear here immediately.'
                    : 'Tap "Start Duty & Share GPS" above when you are ready to go online.'}
                </p>
              </div>
            )}

            {/* Embedded Live Map Preview */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Live Position & Route
                </h3>
                <button
                  onClick={() => setActiveTab('map')}
                  className="text-xs font-bold text-red-600"
                >
                  Full Screen &rarr;
                </button>
              </div>
              <FleetLiveMap
                driverPosition={liveCoords}
                driverAccuracy={liveAccuracy}
                driverUpdatedAt={lastGpsSentAt}
                pickupPoint={
                  activeTrip?.pickupLocation?.coordinates
                    ? {
                        coordinates: activeTrip.pickupLocation.coordinates,
                        label: 'Pickup',
                        sublabel: activeTrip.pickupAddress,
                      }
                    : null
                }
                hospitalPoint={
                  activeTrip?.destinationHospital?.location?.coordinates
                    ? {
                        coordinates: activeTrip.destinationHospital.location.coordinates,
                        label: activeTrip.destinationHospital.name || 'Hospital',
                        sublabel: activeTrip.destinationHospital.address,
                      }
                    : null
                }
                showRouteBetweenPoints={Boolean(activeTrip)}
                heightClass="h-64"
                emptyTitle="Waiting for GPS Fix"
                emptyMessage="Start duty and allow browser GPS permission to view your live position on the map."
              />
            </div>
          </>
        )}

        {/* TAB 2: FULL-SCREEN LIVE MAP */}
        {activeTab === 'map' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-900">Live Driver Navigation Map</span>
              {liveSpeed != null && (
                <span className="font-mono text-slate-600">
                  {Math.round(liveSpeed * 3.6)} km/h
                </span>
              )}
            </div>
            <FleetLiveMap
              driverPosition={liveCoords}
              driverAccuracy={liveAccuracy}
              driverUpdatedAt={lastGpsSentAt}
              pickupPoint={
                activeTrip?.pickupLocation?.coordinates
                  ? {
                      coordinates: activeTrip.pickupLocation.coordinates,
                      label: 'Pickup',
                      sublabel: activeTrip.pickupAddress,
                    }
                  : null
              }
              hospitalPoint={
                activeTrip?.destinationHospital?.location?.coordinates
                  ? {
                      coordinates: activeTrip.destinationHospital.location.coordinates,
                      label: activeTrip.destinationHospital.name || 'Hospital',
                      sublabel: activeTrip.destinationHospital.address,
                    }
                  : null
              }
              showRouteBetweenPoints={Boolean(activeTrip)}
              heightClass="h-[68vh]"
              emptyTitle="GPS Not Active"
              emptyMessage="Start duty and allow GPS access to enable live map navigation."
            />
          </div>
        )}

        {/* TAB 3: MY TRIPS HISTORY */}
        {activeTab === 'trips' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                My Completed Trips ({stats.totalCompletedTrips})
              </h2>
              <button
                onClick={() => setShowPasswordModal(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                <KeyRound className="w-3.5 h-3.5" /> Change Password
              </button>
            </div>
            {tripHistory.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
                No completed trips yet.
              </div>
            ) : (
              tripHistory.map((t) => (
                <div
                  key={t._id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-slate-900">{t.tripId}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                        t.status === 'COMPLETED'
                          ? 'bg-green-100 text-green-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {t.status}
                    </span>
                  </div>
                  <div className="font-semibold text-slate-800">
                    {t.emergencyType?.replace(/_/g, ' ')}
                  </div>
                  <div className="text-slate-500">
                    {t.pickupAddress || 'GPS Pickup'}
                    {t.destinationHospital?.name ? ` → ${t.destinationHospital.name}` : ''}
                  </div>
                  <div className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(t.createdAt).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 shadow-lg">
        <div className="max-w-2xl mx-auto grid grid-cols-3">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`py-3 flex flex-col items-center gap-1 text-[11px] font-bold ${
              activeTab === 'dashboard' ? 'text-red-600' : 'text-slate-500'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" />
            Duty & Trip
          </button>
          <button
            onClick={() => setActiveTab('map')}
            className={`py-3 flex flex-col items-center gap-1 text-[11px] font-bold ${
              activeTab === 'map' ? 'text-red-600' : 'text-slate-500'
            }`}
          >
            <MapIcon className="w-5 h-5" />
            Live Map
          </button>
          <button
            onClick={() => setActiveTab('trips')}
            className={`py-3 flex flex-col items-center gap-1 text-[11px] font-bold ${
              activeTab === 'trips' ? 'text-red-600' : 'text-slate-500'
            }`}
          >
            <History className="w-5 h-5" />
            My Trips
          </button>
        </div>
      </nav>

      {/* Change Password Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Set Your New Password</h3>
            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Current / Temporary Password
                </label>
                <input
                  required
                  type="password"
                  value={pwForm.currentPassword}
                  onChange={(e) =>
                    setPwForm({ ...pwForm, currentPassword: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  New Password (min 8 chars)
                </label>
                <input
                  required
                  minLength={8}
                  type="password"
                  value={pwForm.newPassword}
                  onChange={(e) =>
                    setPwForm({ ...pwForm, newPassword: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Confirm New Password
                </label>
                <input
                  required
                  minLength={8}
                  type="password"
                  value={pwForm.confirm}
                  onChange={(e) => setPwForm({ ...pwForm, confirm: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pwSaving}
                  className="px-5 py-2 rounded-xl bg-red-600 text-white text-sm font-bold"
                >
                  {pwSaving ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
