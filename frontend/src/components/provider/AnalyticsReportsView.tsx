import React, { useEffect, useState } from 'react';
import { BarChart3, Clock, CheckCircle2, Activity, Users, Ambulance } from 'lucide-react';
import { providerApi } from '../../api/providers';
import { useToast } from '../../context/ToastContext';

export default function AnalyticsReportsView() {
  const toast = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    providerApi
      .getAnalytics()
      .then((res) => setData(res.data))
      .catch((err) => toast.error('Analytics Error', err.message))
      .finally(() => setLoading(false));
  }, [toast]);

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500">
        Loading operational analytics...
      </div>
    );
  }

  if (!data) return null;

  const summary = data.summary || {};
  const maxDaily = Math.max(1, ...(data.dailyVolume || []).map((d: any) => d.count));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Reports & Fleet Analytics</h2>
        <p className="text-sm text-slate-500">
          Real operational performance metrics across the last {data.periodDays || 30} days.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase">
            <span>Total Trips (30d)</span>
            <BarChart3 className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-2">
            {summary.totalTrips ?? 0}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {summary.activeTrips ?? 0} active &bull; {summary.cancelledTrips ?? 0} cancelled
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase">
            <span>Completion Rate</span>
            <CheckCircle2 className="w-4 h-4 text-green-600" />
          </div>
          <div className="text-3xl font-extrabold text-green-700 mt-2">
            {summary.completionRate ?? 0}%
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {summary.completedTrips ?? 0} completed successfully
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase">
            <span>Avg Pickup Arrival</span>
            <Clock className="w-4 h-4 text-orange-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-2">
            {summary.avgPickupResponseMinutes != null
              ? `${summary.avgPickupResponseMinutes}m`
              : '—'}
          </div>
          <div className="text-xs text-slate-500 mt-1">From dispatch to pickup arrival</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase">
            <span>Avg Trip Duration</span>
            <Activity className="w-4 h-4 text-red-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-2">
            {summary.avgTripDurationMinutes != null
              ? `${summary.avgTripDurationMinutes}m`
              : '—'}
          </div>
          <div className="text-xs text-slate-500 mt-1">End-to-end emergency response</div>
        </div>
      </div>

      {/* Daily Volume Chart */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <h3 className="text-sm font-bold text-slate-900 mb-4">Daily Trip Volume</h3>
        {(data.dailyVolume || []).length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            No trip activity recorded in the last 30 days.
          </p>
        ) : (
          <div className="flex items-end gap-2 h-40 overflow-x-auto pb-2">
            {data.dailyVolume.map((d: any) => (
              <div key={d.date} className="flex flex-col items-center min-w-[44px] flex-1">
                <span className="text-[11px] font-bold text-slate-700 mb-1">{d.count}</span>
                <div
                  className="w-full max-w-[32px] bg-red-600 rounded-t-lg transition-all"
                  style={{ height: `${Math.max(8, Math.round((d.count / maxDaily) * 110))}px` }}
                />
                <span className="text-[10px] text-slate-400 mt-1.5 font-mono">
                  {d.date.slice(5)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Driver & Ambulance Performance Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
            <Users className="w-4 h-4 text-slate-500" /> Driver Performance
          </h3>
          {(data.driverPerformance || []).length === 0 ? (
            <p className="text-xs text-slate-500">No drivers registered yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {data.driverPerformance.map((d: any) => (
                <div key={d.driverId} className="py-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-900">{d.name}</div>
                    <div className="text-slate-500">{d.dutyStatus?.replace(/_/g, ' ')}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-slate-900">
                      {d.completedLast30Days} completed (30d)
                    </div>
                    <div className="text-slate-500">{d.totalCompletedTrips} lifetime</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
            <Ambulance className="w-4 h-4 text-slate-500" /> Ambulance Utilization
          </h3>
          {(data.ambulanceUtilization || []).length === 0 ? (
            <p className="text-xs text-slate-500">No ambulances registered yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {data.ambulanceUtilization.map((a: any) => (
                <div key={a.ambulanceId} className="py-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-900">
                      {a.vehicleNumber} ({a.ambulanceType})
                    </div>
                    <div className="text-slate-500">
                      {a.availability} &bull; {a.maintenanceStatus?.replace(/_/g, ' ')}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-slate-900">{a.tripsLast30Days} trips (30d)</div>
                    <div className="text-green-700">{a.completedLast30Days} completed</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
