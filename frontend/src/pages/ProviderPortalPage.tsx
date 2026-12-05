import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Ambulance,
  Building2,
  CheckCircle2,
  Clock,
  MapPin,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  XCircle,
  FileHeart,
  Bell,
} from 'lucide-react';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';
import { providerApi } from '../api/providers';
import { emergencySosApi } from '../api/emergencySos';
import { enableWebPushNotifications, getSavedFcmToken } from '../utils/fcm';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const VERIFICATION_BADGE: Record<string, string> = {
  PENDING: 'bg-amber-100 text-amber-800',
  UNDER_REVIEW: 'bg-blue-100 text-blue-800',
  VERIFIED: 'bg-emerald-100 text-emerald-800',
  REJECTED: 'bg-rose-100 text-rose-800',
  SUSPENDED: 'bg-slate-200 text-slate-800',
};

export default function ProviderPortalPage() {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const isProviderAccount =
    user?.role === 'provider' ||
    user?.role === 'driver' ||
    user?.role === 'paramedic' ||
    user?.role === 'admin';

  const [loading, setLoading] = useState(true);
  const [provider, setProvider] = useState<any>(null);
  const [ambulances, setAmbulances] = useState<any[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [requests, setRequests] = useState<{ pendingOffers: any[]; assignedEmergencies: any[] }>({
    pendingOffers: [],
    assignedEmergencies: [],
  });
  const [handoffSummary, setHandoffSummary] = useState<any>(null);
  const [pushEnabled, setPushEnabled] = useState(Boolean(getSavedFcmToken()));

  const handleEnablePush = async () => {
    const res = await enableWebPushNotifications();
    if (res.ok) {
      setPushEnabled(true);
      toast.success('Dispatch Push Alerts Enabled', 'You will receive browser FCM alerts for incoming SOS requests.');
    } else {
      toast.error('Web Push Setup Needed', res.error || 'Could not enable push notifications.');
    }
  };

  // Registration form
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

  // Add Ambulance form
  const [ambForm, setAmbForm] = useState({
    vehicleNumber: '',
    ambulanceType: 'ALS',
    equipmentCapabilities: 'OXYGEN, DEFIBRILLATOR, CARDIAC_MONITOR',
  });

  // Add Driver form
  const [driverForm, setDriverForm] = useState({
    name: '',
    phone: '',
    licenseNumber: '',
  });

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      navigate('/auth?role=provider', { replace: true });
    }
  }, [isAuthenticated, isLoading, navigate]);

  const loadProviderData = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    try {
      const res = await providerApi.getMe();
      setProvider(res?.data?.provider || null);
      setAmbulances(res?.data?.ambulances || []);
      setDrivers(res?.data?.drivers || []);

      if (res?.data?.provider?.verificationStatus === 'VERIFIED') {
        const reqRes = await providerApi.getEmergencyRequests().catch(() => null);
        if (reqRes?.data) {
          setRequests(reqRes.data);
        }
      }
    } catch {
      setProvider(null);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated && isProviderAccount) {
      loadProviderData();
    } else if (!isLoading) {
      setLoading(false);
    }
  }, [isAuthenticated, isProviderAccount, isLoading, loadProviderData]);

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
          ? [{ docType: 'REGISTRATION_CERTIFICATE', label: 'Registration Document', fileUrl: regForm.docUrl }]
          : [],
      });
      toast.success(
        'Provider Registered',
        'Your organization has been submitted for admin verification.'
      );
      loadProviderData();
    } catch (err: any) {
      toast.error('Registration Failed', err.message);
    }
  };

  const handleAddAmbulance = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await providerApi.addAmbulance({
        vehicleNumber: ambForm.vehicleNumber,
        ambulanceType: ambForm.ambulanceType,
        equipmentCapabilities: ambForm.equipmentCapabilities
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      toast.success('Ambulance Added', `Vehicle ${ambForm.vehicleNumber} registered.`);
      setAmbForm({ vehicleNumber: '', ambulanceType: 'ALS', equipmentCapabilities: 'OXYGEN, DEFIBRILLATOR' });
      loadProviderData();
    } catch (err: any) {
      toast.error('Error', err.message);
    }
  };

  const handleAddDriver = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await providerApi.addDriver({
        name: driverForm.name,
        phone: driverForm.phone,
        licenseDetails: { licenseNumber: driverForm.licenseNumber },
      });
      toast.success('Driver Registered', `${driverForm.name} added to your organization.`);
      setDriverForm({ name: '', phone: '', licenseNumber: '' });
      loadProviderData();
    } catch (err: any) {
      toast.error('Error', err.message);
    }
  };

  const handleShareLiveLocation = (ambulanceId: string) => {
    if (!('geolocation' in navigator)) {
      toast.error('GPS Unsupported', 'Browser geolocation is unavailable on this device.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await providerApi.updateAmbulanceLocation(
            ambulanceId,
            [pos.coords.longitude, pos.coords.latitude],
            Math.round(pos.coords.accuracy)
          );
          toast.success('Location Updated', 'Ambulance GPS location updated.');
          loadProviderData();
        } catch (err: any) {
          toast.error('Location Error', err.message);
        }
      },
      () => toast.error('GPS Denied', 'Location permission denied.')
    );
  };

  const handleToggleAmbulanceAvailability = async (amb: any) => {
    const next = amb.availability === 'AVAILABLE' ? 'OFFLINE' : 'AVAILABLE';
    try {
      await providerApi.updateAmbulance(amb._id, { availability: next });
      toast.success('Updated', `Vehicle ${amb.vehicleNumber} is now ${next}.`);
      loadProviderData();
    } catch (err: any) {
      toast.error('Cannot Update', err.message);
    }
  };

  const handleAcceptRequest = async (emergencyId: string, ambulanceId?: string) => {
    try {
      await providerApi.acceptEmergencyRequest(emergencyId, { ambulanceId });
      toast.success('Accepted', `Emergency ${emergencyId} accepted and ambulance assigned.`);
      loadProviderData();
    } catch (err: any) {
      toast.error('Accept Failed', err.message);
    }
  };

  const handleRejectRequest = async (emergencyId: string) => {
    try {
      await providerApi.rejectEmergencyRequest(emergencyId, 'Unable to dispatch');
      toast.info('Rejected', `Emergency ${emergencyId} rejected.`);
      loadProviderData();
    } catch (err: any) {
      toast.error('Reject Failed', err.message);
    }
  };

  const handleStatusTransition = async (emergencyId: string, status: string) => {
    try {
      await providerApi.updateEmergencyStatus(emergencyId, status);
      toast.success('Status Updated', `Emergency ${emergencyId} → ${status}`);
      loadProviderData();
    } catch (err: any) {
      toast.error('Transition Blocked', err.message);
    }
  };

  const handleVerifyArrival = async (emergencyId: string, pickupCoords?: [number, number]) => {
    try {
      await emergencySosApi.verifyArrival(emergencyId, {
        ambulanceCoordinates: pickupCoords,
        staffConfirmed: true,
        notes: 'Arrival confirmed on scene by ambulance crew.',
      });
      toast.success('Arrival Verified', 'Medical handoff is now unlocked.');
      loadProviderData();
    } catch (err: any) {
      toast.error('Verification Failed', err.message);
    }
  };

  const handleViewHandoff = async (emergencyId: string) => {
    try {
      const res = await emergencySosApi.getMedicalHandoff(emergencyId);
      setHandoffSummary(res?.data || null);
    } catch (err: any) {
      toast.error('Handoff Locked', err.message);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
              <Ambulance className="w-6 h-6 text-trust-600" />
              <span>Ambulance Provider Network Portal</span>
            </h1>
            <p className="text-sm text-slate-500">
              Register your ambulance organization, manage fleet &amp; drivers, and respond to verified SOS dispatches.
            </p>
          </div>
          {provider && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleEnablePush}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold ${
                  pushEnabled
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Bell className="w-3.5 h-3.5" />
                {pushEnabled ? 'FCM Push Active' : 'Enable Dispatch Alerts'}
              </button>
              <button
                type="button"
                onClick={loadProviderData}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-slate-500">
            Loading provider portal...
          </div>
        ) : !isProviderAccount ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-10 shadow-sm max-w-xl mx-auto text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
              <Ambulance className="w-7 h-7" />
            </div>
            <h2 className="text-xl font-extrabold text-slate-900">
              Dedicated Ambulance Provider Portal
            </h2>
            <p className="text-sm text-slate-600">
              You are currently signed in as a <strong>{user?.role}</strong> account. Ambulance fleet management and emergency dispatch are isolated to dedicated Ambulance Provider accounts.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-sm hover:bg-slate-50"
              >
                Back to My Dashboard
              </button>
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/auth?role=provider&tab=register');
                }}
                className="px-5 py-2.5 rounded-xl bg-red-600 text-white font-bold text-sm hover:bg-red-700"
              >
                Switch to Ambulance Portal Sign In
              </button>
            </div>
          </div>
        ) : !provider ? (
          /* Organization Registration Form */
          <form
            onSubmit={handleRegisterProvider}
            className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm max-w-2xl space-y-5"
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-trust-50 text-trust-600 flex items-center justify-center">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Register Ambulance Organization
                </h2>
                <p className="text-xs text-slate-500">
                  All new providers require administrator verification before receiving real emergency dispatches.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                required
                placeholder="Organization Name"
                value={regForm.organizationName}
                onChange={(e) => setRegForm({ ...regForm, organizationName: e.target.value })}
                className="px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
              />
              <input
                required
                placeholder="Registration Number"
                value={regForm.registrationNumber}
                onChange={(e) => setRegForm({ ...regForm, registrationNumber: e.target.value })}
                className="px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
              />
              <input
                placeholder="Medical / Ambulance License Number"
                value={regForm.licenseNumber}
                onChange={(e) => setRegForm({ ...regForm, licenseNumber: e.target.value })}
                className="px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
              />
              <input
                required
                type="email"
                placeholder="Official Email"
                value={regForm.email}
                onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                className="px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
              />
              <input
                required
                type="tel"
                placeholder="Primary Phone"
                value={regForm.phone}
                onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                className="px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
              />
              <input
                type="tel"
                placeholder="24x7 Emergency Hotline"
                value={regForm.emergencyHotline}
                onChange={(e) => setRegForm({ ...regForm, emergencyHotline: e.target.value })}
                className="px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
              />
              <input
                placeholder="City"
                value={regForm.city}
                onChange={(e) => setRegForm({ ...regForm, city: e.target.value })}
                className="px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
              />
              <input
                placeholder="State"
                value={regForm.state}
                onChange={(e) => setRegForm({ ...regForm, state: e.target.value })}
                className="px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
              />
            </div>
            <input
              type="url"
              placeholder="Verification Document URL (Registration / License PDF)"
              value={regForm.docUrl}
              onChange={(e) => setRegForm({ ...regForm, docUrl: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300"
            />
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-trust-600 text-white font-bold text-sm hover:bg-trust-700 transition"
            >
              Submit Provider Registration
            </button>
          </form>
        ) : (
          <div className="space-y-6">
            {/* Verification Banner */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-lg font-extrabold text-slate-900">
                    {provider.organizationName}
                  </h2>
                  <span className="font-mono text-xs bg-slate-100 px-2 py-0.5 rounded">
                    {provider.providerId}
                  </span>
                  <span
                    className={`px-3 py-0.5 rounded-full text-xs font-extrabold ${
                      VERIFICATION_BADGE[provider.verificationStatus] || 'bg-slate-100'
                    }`}
                  >
                    {provider.verificationStatus}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {provider.verificationStatus === 'VERIFIED'
                    ? 'Verified by AyuRaksha Administration. Eligible to receive live SOS dispatch requests.'
                    : 'Pending administrator review. Real emergency dispatch requests are blocked until verified.'}
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs font-bold">
                {provider.verificationStatus === 'VERIFIED' ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl">
                    <ShieldCheck className="w-4 h-4" />
                    Dispatch Enabled
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-amber-700 bg-amber-50 px-3 py-1.5 rounded-xl">
                    <Clock className="w-4 h-4" />
                    Awaiting Admin Verification
                  </span>
                )}
              </div>
            </div>

            {/* Verified Provider Dispatch Board */}
            {provider.verificationStatus === 'VERIFIED' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-red-600" />
                    Incoming Emergency Requests ({requests.pendingOffers.length})
                  </h3>
                  {requests.pendingOffers.length === 0 ? (
                    <p className="text-xs text-slate-500">No pending emergency requests right now.</p>
                  ) : (
                    <div className="space-y-3">
                      {requests.pendingOffers.map((offer) => (
                        <div
                          key={offer.emergencyId}
                          className="p-4 rounded-2xl border border-red-200 bg-red-50/40 space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-xs font-bold text-red-800">
                              {offer.emergencyId}
                            </span>
                            <span className="text-xs font-bold text-slate-700">
                              {offer.distanceMeters != null
                                ? `${(offer.distanceMeters / 1000).toFixed(1)} km away`
                                : 'Manual Location'}
                            </span>
                          </div>
                          <div className="text-sm font-bold text-slate-900">
                            {offer.emergencyType.replace(/_/g, ' ')} &bull; Required: {offer.requiredAmbulanceType}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                handleAcceptRequest(offer.emergencyId, offer.suggestedAmbulanceId)
                              }
                              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Accept Dispatch
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRejectRequest(offer.emergencyId)}
                              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <Ambulance className="w-4 h-4 text-emerald-600" />
                    Active Assigned Emergencies ({requests.assignedEmergencies.length})
                  </h3>
                  {requests.assignedEmergencies.length === 0 ? (
                    <p className="text-xs text-slate-500">No active assigned emergencies.</p>
                  ) : (
                    <div className="space-y-3">
                      {requests.assignedEmergencies.map((em) => (
                        <div
                          key={em.emergencyId}
                          className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-xs font-bold">{em.emergencyId}</span>
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                              {em.status}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {em.status === 'ACCEPTED' && (
                              <button
                                type="button"
                                onClick={() => handleStatusTransition(em.emergencyId, 'DISPATCHED')}
                                className="px-3 py-1 rounded-lg bg-trust-600 text-white text-xs font-bold"
                              >
                                Mark Dispatched
                              </button>
                            )}
                            {em.status === 'DISPATCHED' && (
                              <button
                                type="button"
                                onClick={() => handleStatusTransition(em.emergencyId, 'ON_THE_WAY')}
                                className="px-3 py-1 rounded-lg bg-sky-600 text-white text-xs font-bold"
                              >
                                Mark On The Way
                              </button>
                            )}
                            {['DISPATCHED', 'ON_THE_WAY'].includes(em.status) && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleVerifyArrival(em.emergencyId, em.pickupLocation?.coordinates)
                                }
                                className="px-3 py-1 rounded-lg bg-teal-600 text-white text-xs font-bold"
                              >
                                Verify Arrival
                              </button>
                            )}
                            {em.status === 'ARRIVED' && (
                              <button
                                type="button"
                                onClick={() => handleStatusTransition(em.emergencyId, 'PICKED_UP')}
                                className="px-3 py-1 rounded-lg bg-indigo-600 text-white text-xs font-bold"
                              >
                                Mark Picked Up
                              </button>
                            )}
                            {['ARRIVED', 'PICKED_UP'].includes(em.status) && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleViewHandoff(em.emergencyId)}
                                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-amber-600 text-white text-xs font-bold"
                                >
                                  <FileHeart className="w-3.5 h-3.5" />
                                  Medical Handoff
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleStatusTransition(em.emergencyId, 'COMPLETED')}
                                  className="px-3 py-1 rounded-lg bg-slate-800 text-white text-xs font-bold"
                                >
                                  Complete Trip
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Medical Handoff Summary Panel */}
            {handoffSummary && (
              <div className="bg-amber-50 border-2 border-amber-300 rounded-3xl p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-amber-900">
                    Time-Limited Emergency Medical Handoff — {handoffSummary.emergencyId}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setHandoffSummary(null)}
                    className="text-xs font-bold text-amber-800 underline"
                  >
                    Close
                  </button>
                </div>
                <p className="text-xs text-amber-800">
                  {handoffSummary.accessMetadata?.clinicalDisclaimer}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="bg-white rounded-xl p-3 border border-amber-200">
                    <strong>Patient:</strong> {handoffSummary.patientIdentity?.name} (Age:{' '}
                    {handoffSummary.patientIdentity?.age ?? 'UNAVAILABLE'})<br />
                    <strong>Blood Group:</strong>{' '}
                    {handoffSummary.patientIdentity?.bloodGroup || 'UNAVAILABLE'} [
                    {handoffSummary.patientIdentity?.bloodGroupProvenance}]
                  </div>
                  <div className="bg-white rounded-xl p-3 border border-amber-200">
                    <strong>Allergies [{handoffSummary.knownAllergies?.provenance}]:</strong>{' '}
                    {handoffSummary.knownAllergies?.items?.join(', ') || 'UNAVAILABLE'}
                  </div>
                  <div className="bg-white rounded-xl p-3 border border-amber-200">
                    <strong>Conditions [{handoffSummary.existingConditions?.provenance}]:</strong>{' '}
                    {handoffSummary.existingConditions?.items?.join(', ') || 'UNAVAILABLE'}
                  </div>
                </div>
              </div>
            )}

            {/* Fleet & Driver Management */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Ambulances */}
              <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
                <h3 className="text-sm font-extrabold text-slate-900">
                  Ambulance Fleet ({ambulances.length})
                </h3>
                <div className="space-y-2">
                  {ambulances.map((amb) => (
                    <div
                      key={amb._id}
                      className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-900">
                          {amb.vehicleNumber} &bull; {amb.ambulanceType}
                        </div>
                        <div className="text-slate-500">
                          Status: <strong>{amb.availability}</strong> &bull; Verification:{' '}
                          <strong>{amb.verificationStatus}</strong>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleShareLiveLocation(amb._id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 font-semibold hover:bg-slate-100"
                        >
                          <MapPin className="w-3 h-3 text-trust-600" />
                          Update GPS
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleAmbulanceAvailability(amb)}
                          className="px-2.5 py-1 rounded-lg bg-trust-600 text-white font-semibold hover:bg-trust-700"
                        >
                          {amb.availability === 'AVAILABLE' ? 'Go Offline' : 'Set Available'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleAddAmbulance} className="space-y-2 pt-3 border-t border-slate-100">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      required
                      placeholder="Vehicle Number (e.g. DL01AB1234)"
                      value={ambForm.vehicleNumber}
                      onChange={(e) => setAmbForm({ ...ambForm, vehicleNumber: e.target.value })}
                      className="px-3 py-2 text-xs rounded-xl border border-slate-300"
                    />
                    <select
                      value={ambForm.ambulanceType}
                      onChange={(e) => setAmbForm({ ...ambForm, ambulanceType: e.target.value })}
                      className="px-3 py-2 text-xs rounded-xl border border-slate-300"
                    >
                      <option value="BLS">BLS (Basic Life Support)</option>
                      <option value="ALS">ALS (Advanced Life Support)</option>
                      <option value="ICU">ICU</option>
                      <option value="NEONATAL">Neonatal</option>
                      <option value="PATIENT_TRANSPORT">Patient Transport</option>
                    </select>
                  </div>
                  <input
                    placeholder="Capabilities (comma-separated)"
                    value={ambForm.equipmentCapabilities}
                    onChange={(e) =>
                      setAmbForm({ ...ambForm, equipmentCapabilities: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Ambulance
                  </button>
                </form>
              </div>

              {/* Drivers */}
              <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-trust-600" />
                  Registered Drivers ({drivers.length})
                </h3>
                <div className="space-y-2">
                  {drivers.map((d) => (
                    <div
                      key={d._id}
                      className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-900">{d.name}</div>
                        <div className="text-slate-500">
                          {d.phone} &bull; License: {d.licenseDetails?.licenseNumber}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 font-bold">
                        {d.dutyStatus}
                      </span>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleAddDriver} className="space-y-2 pt-3 border-t border-slate-100">
                  <input
                    required
                    placeholder="Driver Full Name"
                    value={driverForm.name}
                    onChange={(e) => setDriverForm({ ...driverForm, name: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      required
                      placeholder="Phone"
                      value={driverForm.phone}
                      onChange={(e) => setDriverForm({ ...driverForm, phone: e.target.value })}
                      className="px-3 py-2 text-xs rounded-xl border border-slate-300"
                    />
                    <input
                      required
                      placeholder="Driving License Number"
                      value={driverForm.licenseNumber}
                      onChange={(e) =>
                        setDriverForm({ ...driverForm, licenseNumber: e.target.value })
                      }
                      className="px-3 py-2 text-xs rounded-xl border border-slate-300"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Register Driver
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
