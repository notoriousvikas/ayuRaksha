import React, { useState } from 'react';
import {
  Users,
  Plus,
  KeyRound,
  Power,
  Copy,
  Check,
  X,
  ShieldCheck,
  Clock,
  Ambulance,
  Mail,
  Phone,
} from 'lucide-react';
import { providerApi } from '../../api/providers';
import { useToast } from '../../context/ToastContext';

interface Props {
  drivers: any[];
  ambulances: any[];
  onRefresh: () => void;
}

const DUTY_BADGE: Record<string, string> = {
  ON_DUTY: 'bg-green-100 text-green-800 border-green-200',
  ON_TRIP: 'bg-orange-100 text-orange-800 border-orange-200',
  OFF_DUTY: 'bg-slate-200 text-slate-700 border-slate-300',
};

export default function DriverManagementView({ drivers, ambulances, onRefresh }: Props) {
  const toast = useToast();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [credentialModal, setCredentialModal] = useState<{
    email: string;
    temporaryPassword: string;
    title: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    licenseNumber: '',
    issuingState: '',
    assignedAmbulanceId: '',
  });

  const handleCreateDriver = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await providerApi.addDriver({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        licenseDetails: {
          licenseNumber: form.licenseNumber.trim(),
          issuingState: form.issuingState.trim() || undefined,
        },
        assignedAmbulanceId: form.assignedAmbulanceId || undefined,
      });

      setShowCreateModal(false);
      setForm({
        name: '',
        email: '',
        phone: '',
        licenseNumber: '',
        issuingState: '',
        assignedAmbulanceId: '',
      });

      if (res.onboardingCredentials) {
        setCredentialModal({
          title: 'Driver Account Provisioned',
          email: res.onboardingCredentials.email,
          temporaryPassword: res.onboardingCredentials.temporaryPassword,
        });
      } else {
        toast.success('Driver Registered', 'Driver added to your organization.');
      }
      onRefresh();
    } catch (err: any) {
      toast.error('Driver Creation Failed', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (driver: any) => {
    try {
      const res = await providerApi.resetDriverPassword(driver._id);
      if (res.data?.temporaryPassword) {
        setCredentialModal({
          title: `Password Reset — ${driver.name}`,
          email: res.data.email,
          temporaryPassword: res.data.temporaryPassword,
        });
      }
      onRefresh();
    } catch (err: any) {
      toast.error('Reset Failed', err.message);
    }
  };

  const handleToggleActive = async (driver: any) => {
    const nextActive = driver.isActive === false;
    try {
      await providerApi.updateDriver(driver._id, { isActive: nextActive });
      toast.success(
        nextActive ? 'Driver Activated' : 'Driver Deactivated',
        `${driver.name} account is now ${nextActive ? 'active' : 'deactivated'}.`
      );
      onRefresh();
    } catch (err: any) {
      toast.error('Action Failed', err.message);
    }
  };

  const handleAssignAmbulance = async (driverId: string, ambulanceId: string) => {
    try {
      await providerApi.updateDriver(driverId, { assignedAmbulanceId: ambulanceId || null });
      toast.success('Ambulance Assigned', 'Driver vehicle assignment updated.');
      onRefresh();
    } catch (err: any) {
      toast.error('Assignment Failed', err.message);
    }
  };

  const handleCopyCredentials = () => {
    if (!credentialModal) return;
    const text = `AyuRaksha Driver Portal Login\nURL: ${window.location.origin}/driver-login\nEmail: ${credentialModal.email}\nTemporary Password: ${credentialModal.temporaryPassword}\n(You will be prompted to change this password on first login.)`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Driver Management</h2>
          <p className="text-sm text-slate-500">
            Onboard drivers with independent login accounts, assign ambulances, and monitor duty activity.
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold shadow-sm transition"
        >
          <Plus className="w-4 h-4" />
          Register Driver Account
        </button>
      </div>

      {drivers.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800">No drivers registered yet</h3>
          <p className="text-sm text-slate-500 mt-1 mb-4">
            Create driver accounts so drivers can log in to the mobile Driver Portal and share live GPS.
          </p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" /> Register First Driver
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Driver & Login</th>
                  <th className="py-3.5 px-4">License</th>
                  <th className="py-3.5 px-4">Assigned Ambulance</th>
                  <th className="py-3.5 px-4">Duty & Availability</th>
                  <th className="py-3.5 px-4">Activity & Trips</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {drivers.map((drv) => {
                  const dutyClass = DUTY_BADGE[drv.dutyStatus] || DUTY_BADGE.OFF_DUTY;
                  const isActive = drv.isActive !== false;
                  const email = drv.userId?.email || drv.email || 'No login email';
                  return (
                    <tr key={drv._id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 flex items-center gap-2">
                          {drv.name}
                          {!isActive && (
                            <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-rose-100 text-rose-700">
                              INACTIVE
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                          <Mail className="w-3 h-3" /> {email}
                        </div>
                        <div className="text-xs text-slate-500 flex items-center gap-1">
                          <Phone className="w-3 h-3" /> {drv.phone}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-xs font-mono font-semibold text-slate-800">
                          {drv.licenseDetails?.licenseNumber || '—'}
                        </div>
                        {drv.userId?.mustChangePassword && (
                          <span className="inline-block mt-1 px-2 py-0.5 text-[10px] font-bold rounded bg-amber-100 text-amber-800">
                            Temp Password Pending
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          value={drv.assignedAmbulanceId?._id || drv.assignedAmbulanceId || ''}
                          onChange={(e) => handleAssignAmbulance(drv._id, e.target.value)}
                          disabled={!isActive}
                          className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-800 disabled:bg-slate-100 max-w-[175px]"
                        >
                          <option value="">Unassigned</option>
                          {ambulances
                            .filter((a) => a.isActive !== false)
                            .map((a) => (
                              <option key={a._id} value={a._id}>
                                {a.vehicleNumber} ({a.ambulanceType})
                              </option>
                            ))}
                        </select>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${dutyClass}`}
                        >
                          {drv.dutyStatus?.replace(/_/g, ' ')}
                        </span>
                        <div className="text-[11px] text-slate-500 mt-1">
                          GPS Sharing: {drv.locationSharingEnabled ? 'Active' : 'Off'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <div className="font-semibold text-slate-800">
                          {drv.completedTripsCount || 0} completed trips
                        </div>
                        {drv.currentTripId && (
                          <div className="text-orange-700 font-semibold mt-0.5">
                            Ongoing: {drv.currentTripId.tripId || 'Active Trip'}
                          </div>
                        )}
                        <div className="text-slate-400 flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3" />
                          {drv.lastSeenAt
                            ? `Seen ${new Date(drv.lastSeenAt).toLocaleTimeString()}`
                            : 'Never logged in'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {drv.userId && (
                            <button
                              onClick={() => handleResetPassword(drv)}
                              title="Reset Driver Password"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                              Reset
                            </button>
                          )}
                          <button
                            onClick={() => handleToggleActive(drv)}
                            title={isActive ? 'Deactivate Account' : 'Activate Account'}
                            className={`p-2 rounded-lg border ${
                              isActive
                                ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                                : 'border-green-200 text-green-700 hover:bg-green-50'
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

      {/* Create Driver Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Register Driver Account</h3>
                <p className="text-xs text-slate-500">
                  Creates an independent driver login with a secure one-time temporary password.
                </p>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateDriver} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Rajesh Kumar"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Driver Login Email *
                  </label>
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="rajesh.driver@fleet.in"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Phone Number *
                  </label>
                  <input
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+91 9811002233"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Commercial License Number *
                  </label>
                  <input
                    required
                    value={form.licenseNumber}
                    onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })}
                    placeholder="DL-1420200012345"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Assign to Ambulance (Optional)
                </label>
                <select
                  value={form.assignedAmbulanceId}
                  onChange={(e) =>
                    setForm({ ...form, assignedAmbulanceId: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="">Assign later</option>
                  {ambulances
                    .filter((a) => a.isActive !== false)
                    .map((a) => (
                      <option key={a._id} value={a._id}>
                        {a.vehicleNumber} ({a.ambulanceType})
                      </option>
                    ))}
                </select>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  A strong temporary password will be generated securely and hashed in the database.
                  The driver will log in at <code className="font-bold">/driver-login</code> and be prompted to set their own password.
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold disabled:opacity-60"
                >
                  {submitting ? 'Provisioning...' : 'Create Driver Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* One-Time Temporary Password Modal */}
      {credentialModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-emerald-200">
            <div className="flex items-center gap-2 text-emerald-700 mb-2">
              <ShieldCheck className="w-6 h-6" />
              <h3 className="text-lg font-bold text-slate-900">{credentialModal.title}</h3>
            </div>
            <p className="text-xs text-slate-600 mb-4">
              Share these credentials securely with the driver. For security, this temporary password is stored only as a bcrypt hash and <strong>cannot be viewed again</strong> after closing this dialog.
            </p>

            <div className="space-y-2.5 p-4 rounded-xl bg-slate-900 text-slate-100 font-mono text-xs">
              <div>
                <span className="text-slate-400">Driver Portal:</span>{' '}
                <span className="text-emerald-400">{window.location.origin}/driver-login</span>
              </div>
              <div>
                <span className="text-slate-400">Email:</span>{' '}
                <span className="font-bold">{credentialModal.email}</span>
              </div>
              <div>
                <span className="text-slate-400">Temp Password:</span>{' '}
                <span className="font-bold text-amber-300 select-all">
                  {credentialModal.temporaryPassword}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 mt-5">
              <button
                onClick={handleCopyCredentials}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-semibold"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied!' : 'Copy Credentials'}
              </button>
              <button
                onClick={() => setCredentialModal(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
