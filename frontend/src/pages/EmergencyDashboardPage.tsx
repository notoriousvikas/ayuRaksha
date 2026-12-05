import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  AlertTriangle,
  Ambulance,
  Bell,
  Clock,
  MapPin,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  UserPlus,
  XCircle,
  Wifi,
  WifiOff,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';
import LiveEmergencyMap from '../components/emergency/LiveEmergencyMap';
import SOSConfirmModal from '../components/emergency/SOSConfirmModal';
import { emergencySosApi } from '../api/emergencySos';
import { createEmergencySocket } from '../api/socket';
import { enableWebPushNotifications, getSavedFcmToken } from '../utils/fcm';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const STATUS_BADGE: Record<string, string> = {
  REQUESTED: 'bg-amber-100 text-amber-800',
  SEARCHING: 'bg-amber-100 text-amber-800',
  PROVIDER_NOTIFIED: 'bg-blue-100 text-blue-800',
  ACCEPTED: 'bg-emerald-100 text-emerald-800',
  DISPATCHED: 'bg-emerald-100 text-emerald-800',
  ON_THE_WAY: 'bg-sky-100 text-sky-800',
  ARRIVED: 'bg-teal-100 text-teal-800',
  PICKED_UP: 'bg-indigo-100 text-indigo-800',
  COMPLETED: 'bg-slate-200 text-slate-800',
  CANCELLED: 'bg-rose-100 text-rose-800',
  EXPIRED: 'bg-slate-200 text-slate-700',
  NO_PROVIDER_AVAILABLE: 'bg-orange-100 text-orange-800',
};

const CANCELLABLE = [
  'REQUESTED',
  'SEARCHING',
  'PROVIDER_NOTIFIED',
  'ACCEPTED',
  'DISPATCHED',
  'ON_THE_WAY',
];

export default function EmergencyDashboardPage() {
  const { emergencyId: routeEmergencyId } = useParams<{ emergencyId?: string }>();
  const navigate = useNavigate();
  const { isAuthenticated, isLoading } = useAuth();
  const toast = useToast();

  const [sosModalOpen, setSosModalOpen] = useState(false);
  const [history, setHistory] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(routeEmergencyId || null);
  const [detail, setDetail] = useState<any>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [socketConnected, setSocketConnected] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(Boolean(getSavedFcmToken()));
  const [enablingPush, setEnablingPush] = useState(false);

  const handleEnablePush = async () => {
    setEnablingPush(true);
    const res = await enableWebPushNotifications();
    setEnablingPush(false);
    if (res.ok) {
      setPushEnabled(true);
      toast.success('Push Alerts Enabled', 'This browser is now registered to receive FCM emergency alerts.');
    } else {
      toast.error('Web Push Setup Needed', res.error || 'Could not enable push notifications.');
    }
  };

  const handleTestPush = async () => {
    try {
      const res = await emergencySosApi.sendTestFcmPush();
      toast.success(
        'FCM Test Push Accepted by Firebase',
        `${res?.message || 'Push sent.'} If no Windows banner pops up, enable Google Chrome in Windows Settings → System → Notifications.`
      );
    } catch (err: any) {
      toast.error('Test Push Failed', err.message || 'Could not send test push.');
    }
  };

  const handleLinkContactFcm = async (contactId: string) => {
    const token = getSavedFcmToken();
    if (!token) {
      toast.error('Enable Push First', 'Click "Enable Push Alerts" at the top first to get a browser FCM token.');
      return;
    }
    try {
      await emergencySosApi.updateContact(contactId, { fcmToken: token });
      toast.success('Contact Linked to FCM', 'This emergency contact will now receive real FCM push alerts.');
      loadHistoryAndContacts();
    } catch (err: any) {
      toast.error('Link Failed', err.message);
    }
  };

  // New emergency contact form
  const [contactForm, setContactForm] = useState({
    contactName: '',
    phone: '',
    email: '',
    relationship: 'Family',
    isPrimary: false,
    notificationConsent: true,
  });
  const [savingContact, setSavingContact] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      navigate('/auth', { replace: true });
    }
  }, [isAuthenticated, isLoading, navigate]);

  const loadHistoryAndContacts = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const [histRes, contactsRes] = await Promise.all([
        emergencySosApi.getHistory(1, 25),
        emergencySosApi.listContacts().catch(() => ({ data: [] })),
      ]);
      const items = Array.isArray(histRes?.data) ? histRes.data : [];
      setHistory(items);
      setContacts(Array.isArray(contactsRes?.data) ? contactsRes.data : []);
      if (!selectedId && items.length > 0) {
        setSelectedId(items[0].emergencyId);
      }
    } catch (err: any) {
      toast.error('Load Failed', err.message || 'Could not load emergency history.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, selectedId, toast]);

  const loadSelectedDetail = useCallback(async (id: string) => {
    try {
      const res = await emergencySosApi.getById(id);
      if (res?.data) {
        setDetail(res.data.emergency);
        setEvents(res.data.events || []);
        setNotifications(res.data.notifications || []);
      }
    } catch (err: any) {
      toast.error('Error', err.message || 'Could not load emergency details.');
    }
  }, [toast]);

  useEffect(() => {
    if (routeEmergencyId) {
      setSelectedId(routeEmergencyId);
    }
  }, [routeEmergencyId]);

  useEffect(() => {
    if (isAuthenticated) {
      loadHistoryAndContacts();
    }
  }, [isAuthenticated, loadHistoryAndContacts]);

  useEffect(() => {
    if (selectedId && isAuthenticated) {
      loadSelectedDetail(selectedId);
    }
  }, [selectedId, isAuthenticated, loadSelectedDetail]);

  // Real-time Socket.IO subscription with API polling fallback
  useEffect(() => {
    if (!selectedId || !isAuthenticated) return;

    const socket = createEmergencySocket();

    socket.on('connect', () => {
      setSocketConnected(true);
      socket.emit('emergency:join', { emergencyId: selectedId });
    });

    socket.on('disconnect', () => {
      setSocketConnected(false);
    });

    socket.on('emergency:status_updated', (payload: any) => {
      loadSelectedDetail(selectedId);
      loadHistoryAndContacts();

      if (payload?.status) {
        const title = `AyuRaksha Emergency: ${String(payload.status).replace(/_/g, ' ')}`;
        const body = payload.assignedProvider?.organizationName
          ? `${payload.assignedProvider.organizationName} (${payload.assignedAmbulance?.vehicleNumber || 'Ambulance'}) confirmed for ${selectedId}.`
          : `Emergency ${selectedId} status updated to ${String(payload.status).replace(/_/g, ' ')}.`;
        toast.info(title, body);

        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          navigator.serviceWorker?.ready
            .then((reg) =>
              reg.showNotification(title, {
                body,
                tag: `status-${selectedId}-${payload.status}`,
                requireInteraction: true,
              })
            )
            .catch(() => {
              try {
                new Notification(title, { body });
              } catch {
                // ignore
              }
            });
        }
      }
    });

    socket.on('emergency:ambulance_location', (payload: any) => {
      setDetail((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          assignedAmbulanceId: prev.assignedAmbulanceId
            ? {
                ...prev.assignedAmbulanceId,
                location: payload.location,
                locationUpdatedAt: payload.locationUpdatedAt,
              }
            : prev.assignedAmbulanceId,
        };
      });
    });

    socket.on('emergency:patient_location', (payload: any) => {
      setDetail((prev: any) =>
        prev
          ? {
              ...prev,
              pickupLocation: payload.location,
              locationUpdatedAt: payload.locationUpdatedAt,
            }
          : prev
      );
    });

    // Safe API polling fallback every 15s when Socket.IO is disconnected
    const pollInterval = window.setInterval(() => {
      if (!socket.connected) {
        loadSelectedDetail(selectedId);
      }
    }, 15000);

    return () => {
      window.clearInterval(pollInterval);
      socket.emit('emergency:leave', { emergencyId: selectedId });
      socket.disconnect();
    };
  }, [selectedId, isAuthenticated, loadSelectedDetail, loadHistoryAndContacts]);

  const handleCancelEmergency = async () => {
    if (!detail?.emergencyId) return;
    const reason = window.prompt('Optional cancellation reason:', 'No longer needed');
    if (reason === null) return;
    setCancelling(true);
    try {
      await emergencySosApi.cancel(detail.emergencyId, reason);
      toast.success('SOS Cancelled', `Emergency ${detail.emergencyId} has been cancelled.`);
      loadSelectedDetail(detail.emergencyId);
      loadHistoryAndContacts();
    } catch (err: any) {
      toast.error('Cancellation Failed', err.message || 'Unable to cancel emergency.');
    } finally {
      setCancelling(false);
    }
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.contactName.trim() || !contactForm.phone.trim()) return;
    setSavingContact(true);
    try {
      await emergencySosApi.createContact(contactForm);
      toast.success('Contact Saved', 'Emergency contact added for SOS family notifications.');
      setContactForm({
        contactName: '',
        phone: '',
        email: '',
        relationship: 'Family',
        isPrimary: false,
        notificationConsent: true,
      });
      loadHistoryAndContacts();
    } catch (err: any) {
      toast.error('Error', err.message || 'Could not save contact.');
    } finally {
      setSavingContact(false);
    }
  };

  const handleDeleteContact = async (id: string) => {
    try {
      await emergencySosApi.deleteContact(id);
      setContacts((prev) => prev.filter((c) => c._id !== id));
      toast.success('Removed', 'Emergency contact removed.');
    } catch (err: any) {
      toast.error('Error', err.message);
    }
  };

  const patientCoords = detail?.pickupLocation?.coordinates || null;
  const ambulanceCoords = detail?.assignedAmbulanceId?.location?.coordinates || null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-trust-600 mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Health Vault
            </Link>
            <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
              <ShieldAlert className="w-6 h-6 text-red-600" />
              <span>AyuRaksha Emergency &amp; SOS Center</span>
            </h1>
            <p className="text-sm text-slate-500">
              Live emergency request status, verified ambulance tracking, and family notifications.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleEnablePush}
              disabled={enablingPush}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                pushEnabled
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              <span>
                {enablingPush
                  ? 'Enabling...'
                  : pushEnabled
                  ? 'FCM Push Active'
                  : 'Enable Push Alerts'}
              </span>
            </button>
            {pushEnabled && (
              <button
                type="button"
                onClick={handleTestPush}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-trust-50 text-trust-700 border border-trust-200 hover:bg-trust-100 transition"
              >
                Test Push
              </button>
            )}
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${
                socketConnected
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border border-amber-200'
              }`}
            >
              {socketConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {socketConnected ? 'Live Socket Connected' : 'Polling Fallback Active'}
            </span>
            <button
              type="button"
              onClick={() => setSosModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-red-600 text-white font-extrabold text-sm hover:bg-red-700 shadow-lg shadow-red-600/25 transition"
            >
              <AlertTriangle className="w-4 h-4" />
              <span>Trigger SOS</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 cols: Active / Selected Emergency Detail */}
          <div className="lg:col-span-2 space-y-6">
            {loading ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-slate-500">
                Loading emergency records...
              </div>
            ) : !detail ? (
              <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center space-y-3">
                <ShieldAlert className="w-10 h-10 text-red-400 mx-auto" />
                <p className="font-bold text-slate-800">No emergency SOS requests yet</p>
                <p className="text-sm text-slate-500">
                  When you trigger an SOS, your real-time dispatch status and ambulance tracking appear here.
                </p>
              </div>
            ) : (
              <>
                <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-mono text-sm font-extrabold text-slate-900 bg-slate-100 px-2.5 py-1 rounded-lg">
                          {detail.emergencyId}
                        </span>
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase ${
                            STATUS_BADGE[detail.status] || 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {detail.status.replace(/_/g, ' ')}
                        </span>
                        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-red-50 text-red-700">
                          {detail.emergencyType.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-2 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        Requested: {new Date(detail.createdAt).toLocaleString()}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => loadSelectedDetail(detail.emergencyId)}
                        className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                        title="Refresh"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                      {CANCELLABLE.includes(detail.status) && (
                        <button
                          type="button"
                          onClick={handleCancelEmergency}
                          disabled={cancelling}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-100"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>{cancelling ? 'Cancelling...' : 'Cancel SOS'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Provider Search State or Assigned Ambulance Details */}
                  {detail.assignedProviderId && detail.assignedAmbulanceId ? (
                    <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-2">
                      <div className="flex items-center gap-2 text-emerald-800 font-extrabold text-sm">
                        <Ambulance className="w-5 h-5" />
                        <span>Verified Ambulance Confirmed</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-emerald-900">
                        <div>
                          <span className="text-emerald-700 block">Organization</span>
                          <strong>{detail.assignedProviderId.organizationName}</strong>
                        </div>
                        <div>
                          <span className="text-emerald-700 block">Vehicle &amp; Type</span>
                          <strong>
                            {detail.assignedAmbulanceId.vehicleNumber} ({detail.assignedAmbulanceId.ambulanceType})
                          </strong>
                        </div>
                        <div>
                          <span className="text-emerald-700 block">Driver / Hotline</span>
                          <strong>
                            {detail.assignedDriverId?.name || 'Assigned Crew'} &bull;{' '}
                            {detail.assignedDriverId?.phone ||
                              detail.assignedProviderId.contactDetails?.emergencyHotline ||
                              detail.assignedProviderId.contactDetails?.phone}
                          </strong>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900 space-y-1">
                      <div className="font-bold">
                        {detail.status === 'NO_PROVIDER_AVAILABLE'
                          ? 'No Verified Ambulance Provider Currently Available Nearby'
                          : detail.status === 'CANCELLED'
                          ? `Cancelled: ${detail.cancellationReason || 'Cancelled by user'}`
                          : 'Searching Verified Ambulance Providers'}
                      </div>
                      <p>
                        {detail.status === 'NO_PROVIDER_AVAILABLE'
                          ? 'No verified provider with an available ambulance matched within the search radius. Please contact local emergency services (108 / 112) immediately.'
                          : 'Assigned ambulance details will appear here only after a verified provider explicitly accepts your request.'}
                      </p>
                    </div>
                  )}

                  {/* Pickup Location & Live Map */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span className="font-bold flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-red-600" />
                        Live Emergency Location
                      </span>
                      {detail.manualAddress && (
                        <span className="text-slate-500">Address: {detail.manualAddress}</span>
                      )}
                    </div>
                    <LiveEmergencyMap
                      patientCoords={patientCoords}
                      ambulanceCoords={ambulanceCoords}
                      patientUpdatedAt={detail.locationUpdatedAt}
                      ambulanceUpdatedAt={detail.assignedAmbulanceId?.locationUpdatedAt}
                    />
                  </div>

                  {/* Family Notification State */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-trust-600" />
                      Family Emergency Notifications ({notifications.length})
                    </h3>
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No consented emergency contacts were notified. Add emergency contacts on the right.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {notifications.map((n) => (
                          <div
                            key={n._id}
                            className="flex flex-wrap items-center justify-between gap-2 text-xs p-3 rounded-xl bg-slate-50 border border-slate-200"
                          >
                            <div>
                              <span className="font-bold text-slate-800">{n.recipientName}</span>{' '}
                              <span className="text-slate-500">({n.recipientPhone})</span>
                              <span className="ml-2 text-slate-400">{n.eventTrigger}</span>
                              {n.status === 'FAILED' && n.errorMessage && (
                                <div className="text-[11px] text-rose-600 mt-0.5">{n.errorMessage}</div>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded-full font-bold ${
                                  n.status === 'DELIVERED'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : n.status === 'SIMULATED'
                                    ? 'bg-purple-100 text-purple-800'
                                    : n.status === 'FAILED'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-blue-100 text-blue-800'
                                }`}
                              >
                                {n.status} ({n.channel})
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Immutable Event Timeline */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Emergency Journey Audit Trail ({events.length})
                    </h3>
                    <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                      {events.map((ev) => (
                        <div
                          key={ev._id}
                          className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0"
                        >
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-trust-600 shrink-0" />
                            <span className="font-semibold text-slate-800">{ev.eventType}</span>
                            {ev.newStatus && (
                              <span className="text-slate-500">→ {ev.newStatus}</span>
                            )}
                          </div>
                          <span className="text-slate-400">
                            {new Date(ev.timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Right Col: Emergency History & Family Contacts */}
          <div className="space-y-6">
            {/* Persistent Emergency History */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h2 className="text-sm font-extrabold text-slate-900">
                Emergency History ({history.length})
              </h2>
              {history.length === 0 ? (
                <p className="text-xs text-slate-500">No past emergency records.</p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {history.map((item) => (
                    <button
                      key={item._id}
                      type="button"
                      onClick={() => {
                        setSelectedId(item.emergencyId);
                        navigate(`/emergency-sos/${item.emergencyId}`, { replace: true });
                      }}
                      className={`w-full text-left p-3 rounded-2xl border transition ${
                        selectedId === item.emergencyId
                          ? 'border-red-500 bg-red-50/50'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-slate-800">
                          {item.emergencyId}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            STATUS_BADGE[item.status] || 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 mt-1">
                        {item.emergencyType.replace(/_/g, ' ')}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {new Date(item.createdAt).toLocaleString()}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Emergency Contacts Manager */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-trust-600" />
                <h2 className="text-sm font-extrabold text-slate-900">
                  Family Emergency Contacts
                </h2>
              </div>

              <div className="space-y-2">
                {contacts.map((c) => (
                  <div
                    key={c._id}
                    className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">
                        {c.contactName}{' '}
                        {c.isPrimary && (
                          <span className="px-1.5 py-0.5 text-[10px] bg-trust-100 text-trust-700 rounded">
                            Primary
                          </span>
                        )}
                      </div>
                      <div className="text-slate-500">
                        {c.relationship} &bull; {c.phone}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        SOS Alerts: {c.notificationConsent ? 'Consented' : 'Opted out'}
                        {c.fcmToken || c.email ? ' • FCM Ready' : ' • No FCM linked'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {!c.fcmToken && (
                        <button
                          type="button"
                          onClick={() => handleLinkContactFcm(c._id)}
                          className="px-2 py-1 text-[10px] font-bold bg-trust-50 text-trust-700 border border-trust-200 rounded-lg hover:bg-trust-100"
                          title="Link this browser's FCM token to this contact for testing"
                        >
                          Link FCM
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteContact(c._id)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                        title="Delete contact"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddContact} className="space-y-2.5 pt-2 border-t border-slate-100">
                <input
                  type="text"
                  required
                  value={contactForm.contactName}
                  onChange={(e) => setContactForm({ ...contactForm, contactName: e.target.value })}
                  placeholder="Contact Name"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="tel"
                    required
                    value={contactForm.phone}
                    onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                    placeholder="Phone Number"
                    className="px-3 py-2 text-xs rounded-xl border border-slate-300"
                  />
                  <input
                    type="text"
                    required
                    value={contactForm.relationship}
                    onChange={(e) => setContactForm({ ...contactForm, relationship: e.target.value })}
                    placeholder="Relationship"
                    className="px-3 py-2 text-xs rounded-xl border border-slate-300"
                  />
                </div>
                <input
                  type="email"
                  value={contactForm.email}
                  onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                  placeholder="Email (optional — links FCM push if registered)"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300"
                />
                <label className="flex items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={contactForm.notificationConsent}
                    onChange={(e) =>
                      setContactForm({ ...contactForm, notificationConsent: e.target.checked })
                    }
                  />
                  Notify automatically on SOS events
                </label>
                <button
                  type="submit"
                  disabled={savingContact}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-trust-600 text-white text-xs font-bold hover:bg-trust-700 disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{savingContact ? 'Saving...' : 'Add Emergency Contact'}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </main>

      <Footer />

      <SOSConfirmModal
        isOpen={sosModalOpen}
        onClose={() => setSosModalOpen(false)}
        onSOSCreated={(newId) => {
          setSelectedId(newId);
          navigate(`/emergency-sos/${newId}`);
          loadHistoryAndContacts();
        }}
      />
    </div>
  );
}
