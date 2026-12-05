import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Droplet,
  MapPin,
  UserPen,
  Calendar,
  Radio,
  Sparkles,
  MessageSquare,
  ChevronRight,
} from 'lucide-react';
import { Appointment, MedicalRecord, User } from '../../../types';

export interface DashboardNotification {
  id: string;
  title: string;
  description: string;
  timeLabel?: string;
  type: 'appointment' | 'alert' | 'ai' | 'chat';
  to?: string;
}

interface WelcomeOverviewBannerProps {
  user: User;
  records: MedicalRecord[];
  appointments: Appointment[];
  notifications: DashboardNotification[];
  onEditProfile: () => void;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

function formatLocationLabel(user: User): string {
  const rawLoc = (user as any).location;
  const parts: string[] = [];
  if (rawLoc && typeof rawLoc === 'object') {
    if (typeof rawLoc.city === 'string' && rawLoc.city.trim()) parts.push(rawLoc.city.trim());
    if (typeof rawLoc.state === 'string' && rawLoc.state.trim()) parts.push(rawLoc.state.trim());
    if (parts.length === 0 && typeof rawLoc.address === 'string' && rawLoc.address.trim()) {
      return rawLoc.address.trim();
    }
  }
  if (parts.length > 0) return parts.join(', ');
  if (typeof user.city === 'string' && user.city.trim()) {
    return user.state ? `${user.city.trim()}, ${user.state.trim()}` : user.city.trim();
  }
  if (typeof rawLoc === 'string' && rawLoc.trim()) return rawLoc.trim();
  if (typeof user.address === 'string' && user.address.trim()) return user.address.trim();
  return 'Set Location';
}

export default function WelcomeOverviewBanner({
  user,
  records,
  appointments,
  notifications,
  onEditProfile,
}: WelcomeOverviewBannerProps) {
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const firstName = (user.name || 'Patient').trim().split(/\s+/)[0];
  const initials = (user.name || 'P')
    .split(/\s+/)
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const bloodGroup =
    typeof user.bloodGroup === 'string' && user.bloodGroup.trim()
      ? user.bloodGroup.trim()
      : 'Not Set';

  const locationLabel = formatLocationLabel(user);
  const isLocationMissing = locationLabel === 'Set Location';

  // Compute authentic health status strictly from real patient data
  const hasCriticalFlag =
    appointments.some(
      (a) =>
        a.urgency === 'CRITICAL' &&
        a.status !== 'completed' &&
        a.status !== 'cancelled'
    ) ||
    records.some((r) => r.parsedData?.triage?.level === 'CRITICAL');

  const upcomingCount = appointments.filter(
    (a) => a.status !== 'completed' && a.status !== 'cancelled'
  ).length;

  const healthStatus = hasCriticalFlag
    ? {
        label: 'Priority Clinical Review',
        dotClass: 'bg-rose-500 animate-pulse',
        pillClass: 'bg-rose-50 text-rose-700 border-rose-200',
      }
    : upcomingCount > 0
    ? {
        label: 'Active Care Monitoring',
        dotClass: 'bg-trust-600',
        pillClass: 'bg-sky-50 text-trust-700 border-sky-200',
      }
    : {
        label: 'Health Vault Protected',
        dotClass: 'bg-emerald-500',
        pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };

  return (
    <section className="bg-white rounded-3xl border border-slate-200/80 shadow-sm px-5 py-4 sm:px-6 sm:py-5 relative">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Left: Avatar + Greeting + Essential Patient Info */}
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="relative shrink-0">
            {user.avatar ? (
              <img
                src={user.avatar}
                alt={user.name || 'Patient avatar'}
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-cover border border-slate-200 shadow-xs"
              />
            ) : (
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-trust-600 to-teal-600 text-white flex items-center justify-center font-extrabold text-base sm:text-lg shadow-sm">
                {initials}
              </div>
            )}
            <span
              className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white"
              title="Active Session"
            />
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg sm:text-2xl font-extrabold text-navy-900 tracking-tight truncate">
                {getGreeting()}, {firstName}! 👋
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${healthStatus.pillClass}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${healthStatus.dotClass}`} />
                <span>{healthStatus.label}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 font-medium">
              <span>Here&apos;s your health overview for today.</span>
              <span className="hidden sm:inline text-slate-300">&bull;</span>
              <span className="inline-flex items-center gap-1 font-bold text-rose-600">
                <Droplet className="w-3 h-3 fill-rose-500 text-rose-500" />
                {bloodGroup}
              </span>
              <button
                type="button"
                onClick={onEditProfile}
                className={`inline-flex items-center gap-1 font-semibold transition ${
                  isLocationMissing
                    ? 'text-amber-700 hover:text-amber-800'
                    : 'text-slate-600 hover:text-trust-600'
                }`}
                title="Edit profile & location"
              >
                <MapPin className="w-3 h-3 text-trust-600 shrink-0" />
                <span className="truncate max-w-[160px]">{locationLabel}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Quick Edit + Notifications Bell */}
        <div className="flex items-center gap-2 self-end sm:self-center shrink-0" ref={notifRef}>
          <button
            type="button"
            onClick={onEditProfile}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition"
          >
            <UserPen className="w-3.5 h-3.5 text-trust-600" />
            <span className="hidden md:inline">Profile</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label="Open health notifications"
              className="relative inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-700 text-xs font-bold transition"
            >
              <Bell className="w-4 h-4 text-trust-600" />
              {notifications.length > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-trust-600 text-white text-[10px] font-extrabold inline-flex items-center justify-center">
                  {notifications.length}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-xl border border-slate-200/90 overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-extrabold text-navy-900 uppercase tracking-wider">
                      Health Notifications
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Live updates from your care ecosystem
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-trust-50 text-trust-700 text-[10px] font-bold">
                    {notifications.length} Active
                  </span>
                </div>

                {notifications.length === 0 ? (
                  <div className="p-6 text-center space-y-1.5">
                    <Bell className="w-7 h-7 text-slate-300 mx-auto" />
                    <p className="text-xs font-bold text-slate-700">All caught up</p>
                    <p className="text-[11px] text-slate-500">
                      No pending appointment reminders or local alerts right now.
                    </p>
                  </div>
                ) : (
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.map((n) => {
                      const Icon =
                        n.type === 'appointment'
                          ? Calendar
                          : n.type === 'alert'
                          ? Radio
                          : n.type === 'chat'
                          ? MessageSquare
                          : Sparkles;
                      const iconBadge =
                        n.type === 'appointment'
                          ? 'bg-sky-50 text-trust-600'
                          : n.type === 'alert'
                          ? 'bg-rose-50 text-rose-600'
                          : n.type === 'chat'
                          ? 'bg-emerald-50 text-emerald-600'
                          : 'bg-indigo-50 text-indigo-600';

                      return (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            if (n.to) navigate(n.to);
                          }}
                          className="w-full text-left px-4 py-3 hover:bg-slate-50 transition flex items-start gap-3"
                        >
                          <div
                            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${iconBadge}`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-bold text-navy-900 truncate">
                                {n.title}
                              </p>
                              {n.timeLabel && (
                                <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                                  {n.timeLabel}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">
                              {n.description}
                            </p>
                          </div>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0 mt-1" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
