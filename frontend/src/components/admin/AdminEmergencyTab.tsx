import React, { useState, useEffect, useCallback } from 'react';
import {
  Ambulance,
  CheckCircle2,
  XCircle,
  Ban,
  ShieldAlert,
  BellOff,
  FileSearch,
  RefreshCw,
} from 'lucide-react';
import { adminApi } from '../../api/admin';
import { useToast } from '../../context/ToastContext';

export default function AdminEmergencyTab() {
  const toast = useToast();
  const [providers, setProviders] = useState<any[]>([]);
  const [emergencies, setEmergencies] = useState<any[]>([]);
  const [failedNotifications, setFailedNotifications] = useState<any[]>([]);
  const [auditEvents, setAuditEvents] = useState<any[]>([]);
  const [selectedEvents, setSelectedEvents] = useState<{ id: string; events: any[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState<'providers' | 'emergencies' | 'notifications' | 'audit'>('providers');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [provRes, emgRes, failRes, auditRes] = await Promise.allSettled([
        adminApi.getProviders(),
        adminApi.getEmergencies(),
        adminApi.getFailedNotifications(),
        adminApi.getEmergencyAudit(),
      ]);
      if (provRes.status === 'fulfilled') setProviders(provRes.value?.data || []);
      if (emgRes.status === 'fulfilled') setEmergencies(emgRes.value?.data || []);
      if (failRes.status === 'fulfilled') setFailedNotifications(failRes.value?.data || []);
      if (auditRes.status === 'fulfilled') setAuditEvents(auditRes.value?.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleProviderAction = async (
    id: string,
    action: 'verify' | 'reject' | 'suspend'
  ) => {
    try {
      if (action === 'verify') await adminApi.verifyProvider(id, 'Verified by admin');
      if (action === 'reject') await adminApi.rejectProvider(id, 'Rejected during credential audit');
      if (action === 'suspend') await adminApi.suspendProvider(id, 'Suspended by admin');
      toast.success('Provider Updated', `Provider ${action} action completed.`);
      loadAll();
    } catch (err: any) {
      toast.error('Action Failed', err.message);
    }
  };

  const handleInspectHistory = async (emergencyId: string) => {
    try {
      const res = await adminApi.getEmergencyEvents(emergencyId);
      setSelectedEvents({ id: emergencyId, events: res?.data || [] });
    } catch (err: any) {
      toast.error('Error', err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubTab('providers')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
              subTab === 'providers'
                ? 'bg-trust-600 text-white'
                : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            Ambulance Providers ({providers.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('emergencies')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
              subTab === 'emergencies'
                ? 'bg-red-600 text-white'
                : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            Emergencies ({emergencies.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('notifications')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
              subTab === 'notifications'
                ? 'bg-amber-600 text-white'
                : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            Failed Notifications ({failedNotifications.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('audit')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
              subTab === 'audit'
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            Emergency Audit Log ({auditEvents.length})
          </button>
        </div>

        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Sync
        </button>
      </div>

      {subTab === 'providers' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Ambulance className="w-4 h-4 text-trust-600" />
            Ambulance Provider Registrations &amp; Verification
          </h3>
          {providers.length === 0 ? (
            <p className="text-xs text-slate-500">No ambulance provider organizations registered yet.</p>
          ) : (
            <div className="space-y-3">
              {providers.map((p) => (
                <div
                  key={p._id}
                  className="p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{p.organizationName}</span>
                      <span className="font-mono bg-slate-100 px-2 py-0.5 rounded">{p.providerId}</span>
                      <span className="px-2 py-0.5 rounded-full font-bold bg-slate-100 text-slate-700">
                        {p.verificationStatus}
                      </span>
                    </div>
                    <div className="text-slate-500">
                      Reg #: {p.registrationDetails?.registrationNumber} &bull;{' '}
                      {p.contactDetails?.email} &bull; {p.contactDetails?.phone}
                    </div>
                    {p.documents?.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {p.documents.map((doc: any, idx: number) => (
                          <a
                            key={idx}
                            href={doc.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-trust-600 underline font-semibold"
                          >
                            Inspect {doc.label || doc.docType}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleProviderAction(p._id, 'verify')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Verify
                    </button>
                    <button
                      type="button"
                      onClick={() => handleProviderAction(p._id, 'reject')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => handleProviderAction(p._id, 'suspend')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-700 text-white text-xs font-bold hover:bg-slate-800"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      Suspend
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'emergencies' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-red-600" />
            Platform Emergency Requests
          </h3>
          {emergencies.length === 0 ? (
            <p className="text-xs text-slate-500">No emergency requests recorded.</p>
          ) : (
            <div className="space-y-2.5">
              {emergencies.map((em) => (
                <div
                  key={em._id}
                  className="p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-slate-900">{em.emergencyId}</span>
                      <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-800 font-bold">
                        {em.status}
                      </span>
                      <span className="text-slate-500">{em.emergencyType}</span>
                    </div>
                    <div className="text-slate-500 mt-1">
                      Patient: {em.patientId?.name || 'Unknown'} &bull; Provider:{' '}
                      {em.assignedProviderId?.organizationName || 'Unassigned'} &bull;{' '}
                      {new Date(em.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleInspectHistory(em.emergencyId)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 font-bold hover:bg-slate-200"
                  >
                    <FileSearch className="w-3.5 h-3.5" />
                    Inspect History
                  </button>
                </div>
              ))}
            </div>
          )}

          {selectedEvents && (
            <div className="mt-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>Event History for {selectedEvents.id}</span>
                <button
                  type="button"
                  onClick={() => setSelectedEvents(null)}
                  className="text-slate-500 underline"
                >
                  Close
                </button>
              </div>
              {selectedEvents.events.map((ev) => (
                <div key={ev._id} className="text-xs text-slate-700 flex justify-between border-b border-slate-200/60 py-1">
                  <span>
                    <strong>{ev.eventType}</strong> ({ev.previousStatus || '—'} → {ev.newStatus || '—'}) by {ev.actorRole}
                  </span>
                  <span className="text-slate-400">{new Date(ev.timestamp).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'notifications' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <BellOff className="w-4 h-4 text-amber-600" />
            Failed Notification Deliveries
          </h3>
          {failedNotifications.length === 0 ? (
            <p className="text-xs text-slate-500">No failed notification deliveries.</p>
          ) : (
            <div className="space-y-2">
              {failedNotifications.map((n) => (
                <div key={n._id} className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs">
                  <strong>{n.emergencyId}</strong> &bull; {n.recipientName} ({n.recipientPhone}) &bull; {n.channel} &bull;{' '}
                  <span className="text-rose-700">{n.errorMessage}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'audit' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900">
            Recent Emergency Access &amp; Audit Events
          </h3>
          {auditEvents.length === 0 ? (
            <p className="text-xs text-slate-500">No audit events recorded yet.</p>
          ) : (
            <div className="space-y-1.5 max-h-96 overflow-y-auto">
              {auditEvents.map((ev) => (
                <div
                  key={ev._id}
                  className="flex flex-wrap items-center justify-between text-xs py-2 border-b border-slate-100"
                >
                  <div>
                    <span className="font-mono font-bold text-slate-800">{ev.emergencyId}</span>{' '}
                    <span className="font-semibold text-trust-700">{ev.eventType}</span>{' '}
                    <span className="text-slate-500">({ev.actorRole})</span>
                  </div>
                  <span className="text-slate-400">{new Date(ev.timestamp).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
