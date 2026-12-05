import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  Clock,
  MessageSquare,
  Plus,
  ArrowRight,
  XCircle,
  AlertCircle,
  Stethoscope,
} from 'lucide-react';
import { Appointment, User } from '../../../types';
import { appointmentsApi } from '../../../api/appointments';
import { useToast } from '../../../context/ToastContext';

interface UpcomingAppointmentsCardProps {
  appointments: Appointment[];
  selectedDate: string | null;
  onClearDateFilter: () => void;
  onBookAppointment: () => void;
  onAppointmentUpdated: (apt: Appointment) => void;
  loading?: boolean;
}

function toDateKey(dateValue?: string | Date): string {
  if (!dateValue) return '';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const STATUS_BADGES: Record<string, string> = {
  confirmed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  in_progress: 'bg-sky-50 text-trust-700 border-sky-200',
  completed: 'bg-slate-100 text-slate-600 border-slate-200',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function UpcomingAppointmentsCard({
  appointments,
  selectedDate,
  onClearDateFilter,
  onBookAppointment,
  onAppointmentUpdated,
  loading = false,
}: UpcomingAppointmentsCardProps) {
  const navigate = useNavigate();
  const toast = useToast();
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const visibleAppointments = React.useMemo(() => {
    const sorted = [...appointments].sort((a, b) => {
      const da = new Date(a.appointmentDate || a.date || 0).getTime();
      const db = new Date(b.appointmentDate || b.date || 0).getTime();
      return da - db;
    });

    if (selectedDate) {
      return sorted.filter(
        (apt) => toDateKey(apt.appointmentDate || apt.date) === selectedDate
      );
    }

    return sorted.filter(
      (apt) => apt.status !== 'completed' && apt.status !== 'cancelled'
    );
  }, [appointments, selectedDate]);

  const handleCancel = async (apt: Appointment) => {
    const id = apt._id || apt.id;
    if (!id) return;
    if (!window.confirm('Cancel this scheduled appointment?')) return;
    setUpdatingId(id);
    try {
      const res = await appointmentsApi.updateAppointmentStatus(id, {
        status: 'cancelled',
      });
      toast.info('Appointment Cancelled', 'Your appointment status has been updated.');
      onAppointmentUpdated(res?.data || { ...apt, status: 'cancelled' });
    } catch (err: any) {
      toast.error('Update Failed', err.message || 'Could not cancel appointment.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <section
      id="appointments-section"
      className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-6 flex flex-col justify-between h-full"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-trust-50 text-trust-600 border border-trust-100 flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-navy-900">
                Upcoming Appointments
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                {selectedDate
                  ? `Showing appointments for ${new Date(`${selectedDate}T00:00:00`).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}`
                  : 'Your confirmed & pending clinical consultations'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {selectedDate && (
            <button
              type="button"
              onClick={onClearDateFilter}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
            >
              Show All Upcoming
            </button>
          )}
          <button
            type="button"
            onClick={onBookAppointment}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-trust-600 hover:bg-trust-700 text-white text-xs font-bold shadow-sm shadow-trust-600/20 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Book Appointment</span>
          </button>
        </div>
      </div>

      {/* Body */}
      {loading ? (
        <div className="space-y-3 animate-pulse flex-1">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="p-4 rounded-2xl border border-slate-100 bg-slate-50/60 flex items-center gap-3"
            >
              <div className="w-11 h-11 rounded-2xl bg-slate-200 shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-40 bg-slate-200 rounded" />
                <div className="h-3 w-56 bg-slate-100 rounded" />
              </div>
              <div className="h-6 w-20 bg-slate-200 rounded-full" />
            </div>
          ))}
        </div>
      ) : visibleAppointments.length === 0 ? (
        <div className="flex-1 rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-8 text-center flex flex-col items-center justify-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-trust-50 border border-trust-100 text-trust-600 flex items-center justify-center">
            <Stethoscope className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-extrabold text-navy-900">
              {selectedDate ? 'No appointments on this date' : 'No upcoming appointments'}
            </p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {selectedDate
                ? 'Select another highlighted date on the calendar or book a new consultation.'
                : 'Schedule a teleconsultation or in-person visit with a verified doctor.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {selectedDate && (
              <button
                type="button"
                onClick={onClearDateFilter}
                className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
              >
                Clear Date Filter
              </button>
            )}
            <button
              type="button"
              onClick={onBookAppointment}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-trust-600 hover:bg-trust-700 text-white text-xs font-bold transition shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Book Appointment</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 flex-1">
          {visibleAppointments.slice(0, 3).map((apt) => {
            const aptId = apt._id || apt.id || '';
            const doc = (typeof apt.doctorId === 'object' ? apt.doctorId : {}) as User;
            const docName = doc?.name || 'Attending Specialist';
            const docSpec =
              doc?.specialization ||
              apt.triageDetails?.recommendedSpecialty ||
              'General Physician';
            const initials = docName
              .split(/\s+/)
              .map((n) => n[0])
              .join('')
              .toUpperCase()
              .slice(0, 2);

            const statusKey = (apt.status || 'pending').toLowerCase();
            const statusClass =
              STATUS_BADGES[statusKey] || STATUS_BADGES.pending;

            const rawDate = apt.appointmentDate || apt.date;
            const formattedDate = rawDate
              ? new Date(rawDate).toLocaleDateString(undefined, {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                })
              : 'Date TBD';

            const canCancel = statusKey === 'pending' || statusKey === 'confirmed';

            return (
              <div
                key={aptId}
                className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {doc?.avatar ? (
                    <img
                      src={doc.avatar}
                      alt={`Dr. ${docName}`}
                      className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-trust-600 to-teal-600 text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                      {initials}
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-sm font-extrabold text-navy-900 truncate">
                        Dr. {docName}
                      </h4>
                      {apt.urgency === 'CRITICAL' && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-extrabold uppercase">
                          <AlertCircle className="w-2.5 h-2.5" />
                          Critical
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 truncate">{docSpec}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <div className="text-left sm:text-right text-xs">
                    <p className="font-bold text-navy-900 flex items-center sm:justify-end gap-1">
                      <Calendar className="w-3 h-3 text-trust-600 sm:hidden" />
                      <span>{formattedDate}</span>
                    </p>
                    <p className="text-[11px] text-slate-500 flex items-center sm:justify-end gap-1">
                      <Clock className="w-3 h-3 text-teal-600" />
                      <span>{apt.timeSlot || 'Slot TBD'}</span>
                    </p>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${statusClass}`}
                  >
                    {statusKey.replace('_', ' ')}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          apt.consultationId
                            ? `/consultations?id=${apt.consultationId}`
                            : '/consultations?tab=appointments'
                        )
                      }
                      title="Open Doctor Chat"
                      className="p-1.5 rounded-lg text-trust-600 hover:bg-trust-50 transition"
                    >
                      <MessageSquare className="w-4 h-4" />
                    </button>

                    {canCancel && (
                      <button
                        type="button"
                        disabled={updatingId === aptId}
                        onClick={() => handleCancel(apt)}
                        title="Cancel Appointment"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition disabled:opacity-50"
                      >
                        <XCircle className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer */}
      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
        <span className="text-slate-400 font-medium">
          {appointments.length} total recorded appointment{appointments.length === 1 ? '' : 's'}
        </span>
        <button
          type="button"
          onClick={() => navigate('/consultations?tab=appointments')}
          className="inline-flex items-center gap-1 font-extrabold text-trust-600 hover:text-trust-700 transition"
        >
          <span>View All Appointments</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </section>
  );
}
