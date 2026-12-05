import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { ShieldAlert, Ambulance, Clock, RefreshCw } from 'lucide-react';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';
import LiveEmergencyMap from '../components/emergency/LiveEmergencyMap';
import { emergencySosApi } from '../api/emergencySos';
import { createEmergencySocket } from '../api/socket';

export default function FamilyTrackingPage() {
  const { emergencyId } = useParams<{ emergencyId: string }>();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadTracking = useCallback(async () => {
    if (!emergencyId || !token) {
      setError('Invalid or missing emergency tracking token.');
      setLoading(false);
      return;
    }
    try {
      const res = await emergencySosApi.getTrackingByToken(emergencyId, token);
      setData(res?.data || null);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Unauthorized or invalid tracking link.');
    } finally {
      setLoading(false);
    }
  }, [emergencyId, token]);

  useEffect(() => {
    loadTracking();
  }, [loadTracking]);

  useEffect(() => {
    if (!emergencyId || !token) return;
    const socket = createEmergencySocket({ trackingToken: token, emergencyId });
    socket.on('connect', () => {
      socket.emit('emergency:join', { emergencyId });
    });
    socket.on('emergency:status_updated', loadTracking);
    socket.on('emergency:ambulance_location', (payload: any) => {
      setData((prev: any) =>
        prev
          ? {
              ...prev,
              assignedAmbulance: prev.assignedAmbulance
                ? {
                    ...prev.assignedAmbulance,
                    location: payload.location,
                    locationUpdatedAt: payload.locationUpdatedAt,
                  }
                : prev.assignedAmbulance,
            }
          : prev
      );
    });

    const interval = window.setInterval(loadTracking, 15000);
    return () => {
      window.clearInterval(interval);
      socket.disconnect();
    };
  }, [emergencyId, token, loadTracking]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="w-6 h-6 text-red-600" />
            <span>AyuRaksha Live Family Emergency Tracking</span>
          </h1>
          <button
            type="button"
            onClick={loadTracking}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-slate-500">
            Loading live tracking...
          </div>
        ) : error ? (
          <div className="bg-rose-50 border border-rose-200 rounded-3xl p-8 text-center text-rose-800 font-semibold">
            {error}
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-extrabold bg-slate-100 px-2.5 py-1 rounded-lg">
                  {data.emergencyId}
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-red-100 text-red-800">
                  {data.status}
                </span>
              </div>
              <span className="text-xs text-slate-500 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {new Date(data.createdAt).toLocaleString()}
              </span>
            </div>

            {data.assignedAmbulance && (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-xs text-emerald-900 flex items-center gap-3">
                <Ambulance className="w-5 h-5 text-emerald-700 shrink-0" />
                <div>
                  <strong>{data.assignedProvider?.organizationName}</strong> &bull; Vehicle{' '}
                  <strong>{data.assignedAmbulance.vehicleNumber}</strong> ({data.assignedAmbulance.ambulanceType})
                </div>
              </div>
            )}

            <LiveEmergencyMap
              patientCoords={data.pickupLocation?.coordinates || null}
              ambulanceCoords={data.assignedAmbulance?.location?.coordinates || null}
              patientUpdatedAt={data.locationUpdatedAt}
              ambulanceUpdatedAt={data.assignedAmbulance?.locationUpdatedAt}
            />
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
