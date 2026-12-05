import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock } from 'lucide-react';
import { Appointment, User } from '../../../types';

interface AppointmentCalendarCardProps {
  appointments: Appointment[];
  selectedDate: string | null;
  onSelectDate: (dateKey: string | null) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatDateKey(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function appointmentToDateKey(apt: Appointment): string {
  const raw = apt.appointmentDate || apt.date;
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return '';
  return formatDateKey(d.getFullYear(), d.getMonth(), d.getDate());
}

export default function AppointmentCalendarCard({
  appointments,
  selectedDate,
  onSelectDate,
}: AppointmentCalendarCardProps) {
  const today = new Date();
  const todayKey = formatDateKey(today.getFullYear(), today.getMonth(), today.getDate());

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  // Group appointments by YYYY-MM-DD
  const byDate = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    for (const apt of appointments) {
      const key = appointmentToDateKey(apt);
      if (!key) continue;
      const existing = map.get(key) || [];
      existing.push(apt);
      map.set(key, existing);
    }
    return map;
  }, [appointments]);

  const monthDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ day: number | null; key: string | null }> = [];
    for (let i = 0; i < firstDay; i += 1) {
      cells.push({ day: null, key: null });
    }
    for (let d = 1; d <= totalDays; d += 1) {
      cells.push({ day: d, key: formatDateKey(viewYear, viewMonth, d) });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    onSelectDate(todayKey);
  };

  const selectedDayAppointments = selectedDate ? byDate.get(selectedDate) || [] : [];

  return (
    <section className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-6 flex flex-col justify-between h-full">
      <div>
        {/* Header & Navigation */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-teal-50 text-teal-600 border border-teal-100 flex items-center justify-center shrink-0">
              <CalendarIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-navy-900">
                Appointment Calendar
              </h3>
              <p className="text-[11px] text-slate-500 font-medium">{monthLabel}</p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleToday}
              className="px-2 py-1 rounded-lg text-[11px] font-bold text-trust-600 hover:bg-trust-50 transition"
            >
              Today
            </button>
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Previous month"
              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Next month"
              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Weekday Labels */}
        <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
          {WEEKDAYS.map((wd) => (
            <span
              key={wd}
              className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 py-1"
            >
              {wd}
            </span>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-1">
          {monthDays.map((cell, idx) => {
            if (!cell.day || !cell.key) {
              return <div key={`empty-${idx}`} className="h-9" />;
            }

            const dayApts = byDate.get(cell.key) || [];
            const hasUpcoming = dayApts.some(
              (a) => a.status !== 'completed' && a.status !== 'cancelled'
            );
            const hasCompleted = dayApts.some((a) => a.status === 'completed');
            const hasCancelled = dayApts.some((a) => a.status === 'cancelled');

            const isToday = cell.key === todayKey;
            const isSelected = cell.key === selectedDate;

            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => onSelectDate(isSelected ? null : cell.key)}
                className={`h-9 rounded-xl flex flex-col items-center justify-center relative text-xs font-bold transition ${
                  isSelected
                    ? 'bg-trust-600 text-white shadow-sm'
                    : isToday
                    ? 'bg-trust-50 text-trust-700 border border-trust-200'
                    : dayApts.length > 0
                    ? 'bg-slate-50 text-navy-900 hover:bg-sky-50 border border-slate-200/70'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>{cell.day}</span>
                {dayApts.length > 0 && (
                  <span className="flex items-center gap-0.5 mt-0.5">
                    {hasUpcoming && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isSelected ? 'bg-white' : 'bg-trust-600'
                        }`}
                      />
                    )}
                    {hasCompleted && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isSelected ? 'bg-emerald-200' : 'bg-emerald-500'
                        }`}
                      />
                    )}
                    {hasCancelled && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isSelected ? 'bg-rose-200' : 'bg-rose-400'
                        }`}
                      />
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Date Details + Legend */}
      <div className="mt-4 pt-3 border-t border-slate-100 space-y-2.5">
        {selectedDate && (
          <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-extrabold text-navy-900">
                {new Date(`${selectedDate}T00:00:00`).toLocaleDateString(undefined, {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                })}
              </span>
              <span className="text-slate-500 font-semibold">
                {selectedDayAppointments.length} appointment
                {selectedDayAppointments.length === 1 ? '' : 's'}
              </span>
            </div>

            {selectedDayAppointments.length === 0 ? (
              <p className="text-[11px] text-slate-500">
                No appointments scheduled on this date.
              </p>
            ) : (
              <div className="space-y-1 max-h-24 overflow-y-auto">
                {selectedDayAppointments.map((apt) => {
                  const doc = (
                    typeof apt.doctorId === 'object' ? apt.doctorId : {}
                  ) as User;
                  return (
                    <div
                      key={apt._id || apt.id}
                      className="flex items-center justify-between gap-2 text-[11px] bg-white rounded-xl px-2.5 py-1.5 border border-slate-100"
                    >
                      <span className="font-bold text-navy-900 truncate">
                        Dr. {doc?.name || 'Doctor'}
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-500 shrink-0">
                        <Clock className="w-3 h-3 text-trust-600" />
                        {apt.timeSlot || 'Scheduled'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-semibold text-slate-500">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-trust-600" />
            Upcoming
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Completed
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-rose-400" />
            Cancelled
          </span>
        </div>
      </div>
    </section>
  );
}
