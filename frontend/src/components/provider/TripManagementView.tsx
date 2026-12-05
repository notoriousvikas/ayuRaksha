import React, { useState, useEffect, useCallback } from 'react';
import {
  Navigation,
  Clock,
  MapPin,
  Hospital,
  CheckCircle2,
  XCircle,
  Plus,
  X,
  Eye,
  AlertTriangle,
} from 'lucide-react';
import { providerApi } from '../../api/providers';
import { useToast } from '../../context/ToastContext';
import FleetLiveMap from '../fleet/FleetLiveMap';

interface Props {
  mode: 'active' | 'history';
  ambulances: any[];
  drivers: any[];
  onRefreshParent?: () => void;
}

const WORKFLOW_STEPS = [
  'ASSIGNED',
  'ACCEPTED',
  'EN_ROUTE_TO_PICKUP',
  'ARRIVED_AT_PICKUP',
  'PATIENT_PICKED_UP',
  'EN_ROUTE_TO_HOSPITAL',
  'COMPLETED',
];

const STATUS_BADGE: Record<string, string> = {
  ASSIGNED: 'bg-blue-100 text-blue-800',
  ACCEPTED: 'bg-indigo-100 text-indigo-800',
  EN_ROUTE_TO_PICKUP: 'bg-orange-100 text-orange-800',
  ARRIVED_AT_PICKUP: 'bg-amber-100 text-amber-800',
  PATIENT_PICKED_UP: 'bg-purple-100 text-purple-800',
  EN_ROUTE_TO_HOSPITAL: 'bg-red-100 text-red-800',
  COMPLETED: 'bg-green-100 text-green-800',
  CANCELLED: 'bg-slate-200 text-slate-700',
};

export default function TripManagementView({
  mode,
  ambulances,
  drivers,
  onRefreshParent,
}: Props) {
  const toast = useToast();
  const [trips, setTrips] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [detailData, setDetailData] = useState<any>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Manual dispatch modal
  const [showDispatchModal, setShowDispatchModal] = useState(false);
  const [dispatchForm, setDispatchForm] = useState({
    ambulanceId: '',
    driverId: '',
    emergencyType: 'OTHER_MEDICAL_EMERGENCY',
    priority: 'HIGH',
    pickupAddress: '',
    pickupLat: '',
    pickupLng: '',
    hospitalName: '',
    hospitalAddress: '',
    hospitalLat: '',
    hospitalLng: '',
    patientName: '',
    patientPhone: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const loadTrips = useCallback(async () => {
    setLoading(true);
    try {
      const res = await providerApi.listTrips({
        scope: statusFilter ? undefined : mode,
        status: statusFilter || undefined,
        page,
        limit: 15,
      });
      setTrips(res.data || []);
      if (res.pagination) setPagination(res.pagination);
    } catch (err: any) {
      toast.error('Failed to load trips', err.message);
    } finally {
      setLoading(false);
    }
  }, [mode, statusFilter, page, toast]);

  useEffect(() => {
    loadTrips();
  }, [loadTrips]);

  const openTripDetail = async (tripId: string) => {
    setLoadingDetail(true);
    try {
      const res = await providerApi.getTripDetail(tripId);
      setDetailData(res.data);
    } catch (err: any) {
      toast.error('Error', err.message);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleCancelTrip = async (tripId: string) => {
    const reason = window.prompt('Enter cancellation reason:', 'Cancelled by dispatch center');
    if (reason === null) return;
    try {
      await providerApi.updateTripStatus(tripId, 'CANCELLED', reason);
      toast.info('Trip Cancelled', `Trip ${tripId} has been cancelled.`);
      loadTrips();
      onRefreshParent?.();
    } catch (err: any) {
      toast.error('Cancel Failed', err.message);
    }
  };

  const handleDispatchTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const pickupCoordinates =
        dispatchForm.pickupLat && dispatchForm.pickupLng
          ? [Number(dispatchForm.pickupLng), Number(dispatchForm.pickupLat)]
          : undefined;
      const hospitalCoords =
        dispatchForm.hospitalLat && dispatchForm.hospitalLng
          ? [Number(dispatchForm.hospitalLng), Number(dispatchForm.hospitalLat)]
          : undefined;

      await providerApi.createTrip({
        ambulanceId: dispatchForm.ambulanceId,
        driverId: dispatchForm.driverId || undefined,
        emergencyType: dispatchForm.emergencyType,
        priority: dispatchForm.priority,
        pickupAddress: dispatchForm.pickupAddress,
        pickupCoordinates,
        destinationHospital: dispatchForm.hospitalName
          ? {
              name: dispatchForm.hospitalName,
              address: dispatchForm.hospitalAddress,
              coordinates: hospitalCoords,
            }
          : undefined,
        patientSummary: {
          displayName: dispatchForm.patientName || 'Emergency Patient',
          contactPhone: dispatchForm.patientPhone,
        },
      });
      toast.success('Trip Dispatched', 'Emergency trip assigned to ambulance and driver.');
      setShowDispatchModal(false);
      loadTrips();
      onRefreshParent?.();
    } catch (err: any) {
      toast.error('Dispatch Failed', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {mode === 'active' ? 'Active Emergency Trips' : 'Emergency Trip History'}
          </h2>
          <p className="text-sm text-slate-500">
            {mode === 'active'
              ? 'Monitor ongoing ambulance responses, status transitions, and live GPS routes.'
              : 'Audit completed and cancelled emergency trips with full timestamps and route trails.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {mode === 'history' && (
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white text-slate-700"
            >
              <option value="">All Historical (Completed & Cancelled)</option>
              <option value="COMPLETED">Completed Only</option>
              <option value="CANCELLED">Cancelled Only</option>
            </select>
          )}
          {mode === 'active' && (
            <button
              onClick={() => setShowDispatchModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Dispatch Trip
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Loading trips...
        </div>
      ) : trips.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <Navigation className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800">
            {mode === 'active' ? 'No active emergency trips' : 'No trip history found'}
          </h3>
          <p className="text-sm text-slate-500 mt-1">
            {mode === 'active'
              ? 'Accepted emergency requests or manually dispatched trips appear here in real time.'
              : 'Completed and cancelled trips will be archived here.'}
          </p>
        </div>
      ) : mode === 'active' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {trips.map((trip) => {
            const stepIdx = Math.max(0, WORKFLOW_STEPS.indexOf(trip.status));
            return (
              <div
                key={trip._id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500">
                        {trip.tripId}
                      </span>
                      {trip.emergencyId && (
                        <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-red-100 text-red-700">
                          SOS {trip.emergencyId}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-1">
                      {trip.emergencyType?.replace(/_/g, ' ')}
                    </h3>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      STATUS_BADGE[trip.status] || 'bg-slate-100 text-slate-800'
                    }`}
                  >
                    {trip.status.replace(/_/g, ' ')}
                  </span>
                </div>

                {/* Progress Bar */}
                <div>
                  <div className="flex justify-between text-[10px] font-semibold text-slate-500 mb-1">
                    <span>Assigned</span>
                    <span>En Route</span>
                    <span>Picked Up</span>
                    <span>Completed</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-red-600 rounded-full transition-all"
                      style={{
                        width: `${Math.round(((stepIdx + 1) / WORKFLOW_STEPS.length) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-50">
                    <div className="text-slate-400">Ambulance</div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {trip.ambulanceId?.vehicleNumber || '—'} ({trip.ambulanceId?.ambulanceType || '—'})
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50">
                    <div className="text-slate-400">Assigned Driver</div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {trip.driverId?.name || 'Unassigned'}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs text-slate-600">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Pickup:</strong> {trip.pickupAddress || 'GPS Coordinates Shared'}
                    </span>
                  </div>
                  {trip.destinationHospital?.name && (
                    <div className="flex items-start gap-2">
                      <Hospital className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>Hospital:</strong> {trip.destinationHospital.name}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(trip.createdAt).toLocaleTimeString()}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openTripDetail(trip.tripId)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                    >
                      <Eye className="w-3.5 h-3.5" /> Track & Details
                    </button>
                    <button
                      onClick={() => handleCancelTrip(trip.tripId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Cancel
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Trip ID</th>
                  <th className="py-3 px-4">Emergency</th>
                  <th className="py-3 px-4">Ambulance & Driver</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Created / Completed</th>
                  <th className="py-3 px-4 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {trips.map((t) => (
                  <tr key={t._id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-bold text-slate-900">
                      {t.tripId}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800 text-xs">
                        {t.emergencyType?.replace(/_/g, ' ')}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[200px]">
                        {t.pickupAddress || t.emergencyId || '—'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <div className="font-semibold text-slate-800">
                        {t.ambulanceId?.vehicleNumber || '—'}
                      </div>
                      <div className="text-slate-500">{t.driverId?.name || 'Unassigned'}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          STATUS_BADGE[t.status] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {t.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500">
                      <div>{new Date(t.createdAt).toLocaleString()}</div>
                      {t.completedAt && (
                        <div className="text-green-700">
                          Done: {new Date(t.completedAt).toLocaleTimeString()}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => openTripDetail(t.tripId)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700"
                      >
                        <Eye className="w-3.5 h-3.5" /> Route & Log
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination.pages > 1 && (
            <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
              <span>
                Page {pagination.page} of {pagination.pages} ({pagination.total} trips)
              </span>
              <div className="flex gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1 rounded-lg border border-slate-200 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  disabled={page >= pagination.pages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3 py-1 rounded-lg border border-slate-200 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Trip Detail & Route Trail Modal */}
      {(detailData || loadingDetail) && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {detailData?.trip?.tripId || 'Loading...'} — Trip Telemetry & Timeline
                </h3>
                {detailData?.trip?.emergencyId && (
                  <p className="text-xs text-slate-500">
                    Linked SOS: {detailData.trip.emergencyId}
                  </p>
                )}
              </div>
              <button
                onClick={() => setDetailData(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadingDetail ? (
              <div className="py-12 text-center text-sm text-slate-500">Loading trip trail...</div>
            ) : (
              <>
                <FleetLiveMap
                  ambulances={
                    detailData.trip.ambulanceId?.location?.coordinates
                      ? [detailData.trip.ambulanceId]
                      : []
                  }
                  pickupPoint={
                    detailData.trip.pickupLocation?.coordinates
                      ? {
                          coordinates: detailData.trip.pickupLocation.coordinates,
                          label: 'Pickup',
                          sublabel: detailData.trip.pickupAddress,
                        }
                      : null
                  }
                  hospitalPoint={
                    detailData.trip.destinationHospital?.location?.coordinates
                      ? {
                          coordinates: detailData.trip.destinationHospital.location.coordinates,
                          label: detailData.trip.destinationHospital.name || 'Hospital',
                          sublabel: detailData.trip.destinationHospital.address,
                        }
                      : null
                  }
                  trailCoordinates={(detailData.locationHistory || []).map(
                    (pt: any) => [pt.longitude, pt.latitude] as [number, number]
                  )}
                  heightClass="h-64"
                  emptyTitle="No GPS trail recorded for this trip"
                  emptyMessage="GPS breadcrumbs are recorded automatically while the driver shares location during an active trip."
                />

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Status Transition Timeline ({detailData.statusHistory?.length || 0} events)
                  </h4>
                  <div className="space-y-2">
                    {(detailData.statusHistory || []).map((ev: any) => (
                      <div
                        key={ev._id}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <div>
                            <span className="font-bold text-slate-900">
                              {ev.toStatus.replace(/_/g, ' ')}
                            </span>
                            {ev.notes && (
                              <span className="text-slate-500 ml-2">&mdash; {ev.notes}</span>
                            )}
                          </div>
                        </div>
                        <span className="text-slate-500 font-mono text-[11px]">
                          {new Date(ev.timestamp).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Manual Dispatch Modal */}
      {showDispatchModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">Dispatch Emergency Trip</h3>
              <button
                onClick={() => setShowDispatchModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleDispatchTrip} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Ambulance *
                  </label>
                  <select
                    required
                    value={dispatchForm.ambulanceId}
                    onChange={(e) =>
                      setDispatchForm({ ...dispatchForm, ambulanceId: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="">Select ambulance</option>
                    {ambulances
                      .filter((a) => !a.currentTripId && a.isActive !== false)
                      .map((a) => (
                        <option key={a._id} value={a._id}>
                          {a.vehicleNumber} ({a.ambulanceType})
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Driver (Optional)
                  </label>
                  <select
                    value={dispatchForm.driverId}
                    onChange={(e) =>
                      setDispatchForm({ ...dispatchForm, driverId: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="">Use ambulance assigned driver</option>
                    {drivers
                      .filter((d) => d.isActive !== false)
                      .map((d) => (
                        <option key={d._id} value={d._id}>
                          {d.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Emergency Type
                  </label>
                  <select
                    value={dispatchForm.emergencyType}
                    onChange={(e) =>
                      setDispatchForm({ ...dispatchForm, emergencyType: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="ROAD_ACCIDENT">Road Accident</option>
                    <option value="HEART_ATTACK_CHEST_PAIN">Heart Attack / Chest Pain</option>
                    <option value="BREATHING_DIFFICULTY">Breathing Difficulty</option>
                    <option value="INJURY_BLEEDING">Injury / Bleeding</option>
                    <option value="UNCONSCIOUSNESS">Unconsciousness</option>
                    <option value="OTHER_MEDICAL_EMERGENCY">Other Medical Emergency</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Priority</label>
                  <select
                    value={dispatchForm.priority}
                    onChange={(e) =>
                      setDispatchForm({ ...dispatchForm, priority: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="CRITICAL">CRITICAL</option>
                    <option value="HIGH">HIGH</option>
                    <option value="MEDIUM">MEDIUM</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Pickup Address *
                </label>
                <input
                  required
                  value={dispatchForm.pickupAddress}
                  onChange={(e) =>
                    setDispatchForm({ ...dispatchForm, pickupAddress: e.target.value })
                  }
                  placeholder="Sector 18 Metro Gate 2, Noida"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Pickup Lat (optional)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={dispatchForm.pickupLat}
                    onChange={(e) =>
                      setDispatchForm({ ...dispatchForm, pickupLat: e.target.value })
                    }
                    placeholder="28.6139"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Pickup Lng (optional)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={dispatchForm.pickupLng}
                    onChange={(e) =>
                      setDispatchForm({ ...dispatchForm, pickupLng: e.target.value })
                    }
                    placeholder="77.2090"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Destination Hospital
                  </label>
                  <input
                    value={dispatchForm.hospitalName}
                    onChange={(e) =>
                      setDispatchForm({ ...dispatchForm, hospitalName: e.target.value })
                    }
                    placeholder="AIIMS Trauma Center"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Caller Contact Phone
                  </label>
                  <input
                    value={dispatchForm.patientPhone}
                    onChange={(e) =>
                      setDispatchForm({ ...dispatchForm, patientPhone: e.target.value })
                    }
                    placeholder="+91 9811223344"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDispatchModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold"
                >
                  {submitting ? 'Dispatching...' : 'Dispatch Now'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
