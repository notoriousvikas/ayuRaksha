import React, { useEffect, useState } from 'react';
import { X, Search, Stethoscope, Calendar, CheckCircle2, RefreshCw } from 'lucide-react';
import { consultationsApi } from '../../../api/consultations';
import { User } from '../../../types';
import BookAppointmentModal from '../../appointments/BookAppointmentModal';

interface QuickBookAppointmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBookingSuccess: () => void;
}

export default function QuickBookAppointmentModal({
  isOpen,
  onClose,
  onBookingSuccess,
}: QuickBookAppointmentModalProps) {
  const [doctors, setDoctors] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState<User | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedDoctor(null);
    setLoading(true);
    setError(null);
    consultationsApi
      .getDoctors()
      .then((res) => {
        setDoctors(Array.isArray(res?.data) ? res.data : []);
      })
      .catch((err: any) => {
        setError(err?.message || 'Could not load available doctors.');
      })
      .finally(() => setLoading(false));
  }, [isOpen]);

  if (!isOpen) return null;

  if (selectedDoctor) {
    return (
      <BookAppointmentModal
        isOpen={true}
        onClose={() => {
          setSelectedDoctor(null);
          onClose();
        }}
        doctor={selectedDoctor}
        onBookingSuccess={() => {
          onBookingSuccess();
          setSelectedDoctor(null);
          onClose();
        }}
      />
    );
  }

  const filteredDoctors = doctors.filter((d) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (d.name || '').toLowerCase().includes(q) ||
      (d.specialization || '').toLowerCase().includes(q) ||
      (d.hospitalOrClinic || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-900/60 backdrop-blur-sm">
      <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-trust-50 text-trust-600 border border-trust-100 flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-navy-900">
                Select a Doctor to Book
              </h3>
              <p className="text-xs text-slate-500">
                Choose a verified specialist from AyuRaksha&apos;s medical directory
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by doctor name, specialization, or hospital..."
            className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-trust-500/20 focus:border-trust-600"
          />
        </div>

        <div className="max-h-80 overflow-y-auto space-y-2.5 pr-1">
          {loading ? (
            <div className="py-10 flex flex-col items-center gap-2 text-xs text-slate-500">
              <RefreshCw className="w-5 h-5 animate-spin text-trust-600" />
              <span>Loading verified doctors...</span>
            </div>
          ) : error ? (
            <div className="p-6 text-center text-xs text-rose-600 bg-rose-50 rounded-2xl border border-rose-200">
              {error}
            </div>
          ) : filteredDoctors.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
              <Stethoscope className="w-7 h-7 text-slate-300 mx-auto mb-2" />
              No doctors matched your search criteria.
            </div>
          ) : (
            filteredDoctors.map((doc) => {
              const docId = doc._id || doc.id || '';
              const initials = (doc.name || 'D')
                .split(/\s+/)
                .map((n) => n[0])
                .join('')
                .toUpperCase()
                .slice(0, 2);
              return (
                <button
                  key={docId}
                  type="button"
                  onClick={() => setSelectedDoctor(doc)}
                  className="w-full text-left p-3.5 rounded-2xl border border-slate-200 hover:border-trust-400 hover:bg-sky-50/40 transition flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-trust-600 to-teal-600 text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-navy-900 flex items-center gap-1.5 truncate">
                        <span>Dr. {doc.name}</span>
                        {doc.isVerified && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        )}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {doc.specialization || 'General Physician'} &bull;{' '}
                        {doc.hospitalOrClinic || 'AyuRaksha Medical Center'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="inline-block px-3 py-1 rounded-xl bg-trust-600 text-white text-xs font-bold">
                      Select
                    </span>
                    <p className="text-[10px] text-slate-400 mt-1 font-mono">
                      ₹{doc.consultationFee || 500}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
