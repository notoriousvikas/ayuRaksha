import React, { useState } from 'react';
import {
  Ambulance as AmbulanceIcon,
  Plus,
  Edit3,
  MapPin,
  Wrench,
  Power,
  History,
  X,
  UserCheck,
  Phone,
  Clock,
} from 'lucide-react';
import { providerApi } from '../../api/providers';
import { useToast } from '../../context/ToastContext';

interface Props {
  ambulances: any[];
  drivers: any[];
  onRefresh: () => void;
  onTrackOnMap: (ambulanceId: string) => void;
}

const AMBULANCE_TYPES = ['BLS', 'ALS', 'ICU', 'NEONATAL', 'PATIENT_TRANSPORT'];
const MAINTENANCE_STATUSES = [
  'OPERATIONAL',
  'SCHEDULED_SERVICE',
  'IN_MAINTENANCE',
  'OUT_OF_SERVICE',
];

const STATUS_PILL: Record<string, string> = {
  AVAILABLE: 'bg-green-100 text-green-800 border-green-200',
  BUSY: 'bg-orange-100 text-orange-800 border-orange-200',
  OFFLINE: 'bg-slate-200 text-slate-700 border-slate-300',
  MAINTENANCE: 'bg-amber-100 text-amber-800 border-amber-200',
};

export default function AmbulanceManagementView({
  ambulances,
  drivers,
  onRefresh,
  onTrackOnMap,
}: Props) {
  const toast = useToast();
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingAmb, setEditingAmb] = useState<any>(null);
  const [detailModal, setDetailModal] = useState<any>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    vehicleNumber: '',
    ambulanceType: 'ALS',
    contactPhone: '',
    equipmentCapabilities: 'OXYGEN, DEFIBRILLATOR, CARDIAC_MONITOR',
    maintenanceStatus: 'OPERATIONAL',
    maintenanceNotes: '',
    assignedDriverId: '',
  });

  const openAdd = () => {
    setEditingAmb(null);
    setForm({
      vehicleNumber: '',
      ambulanceType: 'ALS',
      contactPhone: '',
      equipmentCapabilities: 'OXYGEN, DEFIBRILLATOR, CARDIAC_MONITOR',
      maintenanceStatus: 'OPERATIONAL',
      maintenanceNotes: '',
      assignedDriverId: '',
    });
    setShowAddModal(true);
  };

  const openEdit = (amb: any) => {
    setEditingAmb(amb);
    setForm({
      vehicleNumber: amb.vehicleNumber || '',
      ambulanceType: amb.ambulanceType || 'BLS',
      contactPhone: amb.contactPhone || '',
      equipmentCapabilities: (amb.equipmentCapabilities || []).join(', '),
      maintenanceStatus: amb.maintenanceStatus || 'OPERATIONAL',
      maintenanceNotes: amb.maintenanceNotes || '',
      assignedDriverId: amb.assignedDriverId?._id || amb.assignedDriverId || '',
    });
    setShowAddModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        vehicleNumber: form.vehicleNumber.trim().toUpperCase(),
        ambulanceType: form.ambulanceType,
        contactPhone: form.contactPhone.trim(),
        equipmentCapabilities: form.equipmentCapabilities
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        maintenanceStatus: form.maintenanceStatus,
        maintenanceNotes: form.maintenanceNotes.trim(),
        assignedDriverId: form.assignedDriverId || null,
      };

      if (editingAmb) {
        await providerApi.updateAmbulance(editingAmb._id, payload);
        toast.success('Ambulance Updated', `${payload.vehicleNumber} saved.`);
      } else {
        await providerApi.addAmbulance(payload);
        toast.success('Ambulance Registered', `${payload.vehicleNumber} added to fleet.`);
      }
      setShowAddModal(false);
      onRefresh();
    } catch (err: any) {
      toast.error('Operation Failed', err.message || 'Could not save ambulance.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (amb: any) => {
    try {
      const nextActive = amb.isActive === false;
      await providerApi.updateAmbulance(amb._id, { isActive: nextActive });
      toast.success(
        nextActive ? 'Ambulance Activated' : 'Ambulance Deactivated',
        `${amb.vehicleNumber} is now ${nextActive ? 'active' : 'inactive'}.`
      );
      onRefresh();
    } catch (err: any) {
      toast.error('Update Failed', err.message);
    }
  };

  const handleQuickAssignDriver = async (ambId: string, driverId: string) => {
    try {
      await providerApi.updateAmbulance(ambId, { assignedDriverId: driverId || null });
      toast.success('Driver Assignment Updated', 'Fleet assignment saved.');
      onRefresh();
    } catch (err: any) {
      toast.error('Assignment Failed', err.message);
    }
  };

  const handleOpenDetail = async (ambId: string) => {
    setLoadingDetail(true);
    try {
      const res = await providerApi.getAmbulanceDetail(ambId);
      setDetailModal(res.data);
    } catch (err: any) {
      toast.error('Error', err.message);
    } finally {
      setLoadingDetail(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Ambulance Fleet Management</h2>
          <p className="text-sm text-slate-500">
            Register vehicles, assign drivers, monitor GPS telemetry, and manage operational status.
          </p>
        </div>
        <button
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold shadow-sm transition"
        >
          <Plus className="w-4 h-4" />
          Register Ambulance
        </button>
      </div>

      {ambulances.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <AmbulanceIcon className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800">No ambulances registered yet</h3>
          <p className="text-sm text-slate-500 mt-1 mb-4">
            Add your first ambulance unit to begin assigning drivers and receiving emergency dispatches.
          </p>
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" /> Register First Ambulance
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Ambulance / ID</th>
                  <th className="py-3.5 px-4">Type & Contact</th>
                  <th className="py-3.5 px-4">Assigned Driver</th>
                  <th className="py-3.5 px-4">Status & Maintenance</th>
                  <th className="py-3.5 px-4">Last GPS Update</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {ambulances.map((amb) => {
                  const statusClass =
                    STATUS_PILL[amb.availability] || STATUS_PILL.OFFLINE;
                  const coords = amb.location?.coordinates;
                  return (
                    <tr key={amb._id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{amb.vehicleNumber}</div>
                        <div className="text-xs text-slate-500 font-mono">
                          {amb.ambulanceCode || amb._id.slice(-6).toUpperCase()}
                        </div>
                        {amb.isActive === false && (
                          <span className="inline-block mt-1 px-2 py-0.5 text-[10px] font-bold rounded bg-slate-200 text-slate-600">
                            DEACTIVATED
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold bg-slate-100 text-slate-800">
                          {amb.ambulanceType}
                        </span>
                        {amb.contactPhone && (
                          <div className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                            <Phone className="w-3 h-3" /> {amb.contactPhone}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          value={amb.assignedDriverId?._id || amb.assignedDriverId || ''}
                          onChange={(e) => handleQuickAssignDriver(amb._id, e.target.value)}
                          className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/20 max-w-[180px]"
                        >
                          <option value="">Unassigned</option>
                          {drivers
                            .filter((d) => d.isActive !== false)
                            .map((d) => (
                              <option key={d._id} value={d._id}>
                                {d.name} ({d.dutyStatus})
                              </option>
                            ))}
                        </select>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusClass}`}
                        >
                          {amb.availability}
                        </span>
                        <div className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                          <Wrench className="w-3 h-3" />
                          {(amb.maintenanceStatus || 'OPERATIONAL').replace(/_/g, ' ')}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        {coords ? (
                          <div>
                            <div className="text-xs font-mono text-slate-700">
                              {coords[1].toFixed(4)}, {coords[0].toFixed(4)}
                            </div>
                            <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                              <Clock className="w-3 h-3" />
                              {amb.locationUpdatedAt
                                ? new Date(amb.locationUpdatedAt).toLocaleString()
                                : 'No timestamp'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">No GPS recorded</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => onTrackOnMap(amb._id)}
                            title="View on Live Map"
                            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700"
                          >
                            <MapPin className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleOpenDetail(amb._id)}
                            title="View History & Details"
                            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700"
                          >
                            <History className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openEdit(amb)}
                            title="Edit Ambulance"
                            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleToggleActive(amb)}
                            title={amb.isActive === false ? 'Activate' : 'Deactivate'}
                            className={`p-2 rounded-lg border ${
                              amb.isActive === false
                                ? 'border-green-200 text-green-700 hover:bg-green-50'
                                : 'border-rose-200 text-rose-700 hover:bg-rose-50'
                            }`}
                          >
                            <Power className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {editingAmb ? `Edit ${editingAmb.vehicleNumber}` : 'Register New Ambulance'}
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Vehicle Registration Number *
                  </label>
                  <input
                    required
                    value={form.vehicleNumber}
                    onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })}
                    placeholder="DL-01-AMB-4521"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Ambulance Type *
                  </label>
                  <select
                    value={form.ambulanceType}
                    onChange={(e) => setForm({ ...form, ambulanceType: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {AMBULANCE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Vehicle Contact Phone
                  </label>
                  <input
                    value={form.contactPhone}
                    onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                    placeholder="+91 9876543210"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Assign Driver
                  </label>
                  <select
                    value={form.assignedDriverId}
                    onChange={(e) => setForm({ ...form, assignedDriverId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="">Unassigned</option>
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

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Equipment Capabilities (comma separated)
                </label>
                <input
                  value={form.equipmentCapabilities}
                  onChange={(e) =>
                    setForm({ ...form, equipmentCapabilities: e.target.value })
                  }
                  placeholder="OXYGEN, DEFIBRILLATOR, VENTILATOR"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Maintenance Status
                  </label>
                  <select
                    value={form.maintenanceStatus}
                    onChange={(e) =>
                      setForm({ ...form, maintenanceStatus: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {MAINTENANCE_STATUSES.map((m) => (
                      <option key={m} value={m}>
                        {m.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Maintenance Notes
                  </label>
                  <input
                    value={form.maintenanceNotes}
                    onChange={(e) =>
                      setForm({ ...form, maintenanceNotes: e.target.value })
                    }
                    placeholder="Next service due..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : editingAmb ? 'Save Changes' : 'Register Ambulance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail / Trip History Modal */}
      {(detailModal || loadingDetail) && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl border border-slate-200 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {detailModal?.ambulance?.vehicleNumber || 'Loading...'} — Operational History
              </h3>
              <button
                onClick={() => setDetailModal(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadingDetail ? (
              <div className="py-12 text-center text-sm text-slate-500">Loading details...</div>
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-slate-500">Code</div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {detailModal.ambulance.ambulanceCode || '—'}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-slate-500">Type</div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {detailModal.ambulance.ambulanceType}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-slate-500">Status</div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {detailModal.ambulance.availability}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-slate-500">Driver</div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {detailModal.ambulance.assignedDriverId?.name || 'Unassigned'}
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Recent Trips ({detailModal.recentTrips?.length || 0})
                  </h4>
                  {detailModal.recentTrips?.length === 0 ? (
                    <p className="text-xs text-slate-500">No trips recorded for this ambulance yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {detailModal.recentTrips.map((t: any) => (
                        <div
                          key={t._id}
                          className="p-3 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
                        >
                          <div>
                            <div className="font-bold text-slate-900">
                              {t.tripId} &bull; {t.emergencyType?.replace(/_/g, ' ')}
                            </div>
                            <div className="text-slate-500 mt-0.5">
                              Driver: {t.driverId?.name || 'N/A'} &bull;{' '}
                              {new Date(t.createdAt).toLocaleString()}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full font-bold bg-slate-100 text-slate-800">
                            {t.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Driver Assignment History
                  </h4>
                  {detailModal.assignments?.length === 0 ? (
                    <p className="text-xs text-slate-500">No assignment history yet.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {detailModal.assignments.map((a: any) => (
                        <div
                          key={a._id}
                          className="flex items-center justify-between text-xs py-1.5 px-3 rounded-lg bg-slate-50"
                        >
                          <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                            <UserCheck className="w-3.5 h-3.5 text-slate-500" />
                            {a.driverId?.name || 'Driver'}
                          </span>
                          <span className="text-slate-500">
                            {new Date(a.assignedAt).toLocaleDateString()}
                            {a.isActive ? ' (Active)' : ` — ${new Date(a.unassignedAt).toLocaleDateString()}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
