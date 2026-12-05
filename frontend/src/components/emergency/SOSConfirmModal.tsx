import React, { useState, useEffect, useRef } from 'react';
import {
  AlertTriangle,
  X,
  MapPin,
  Loader2,
  ShieldAlert,
  Navigation,
  PhoneCall,
} from 'lucide-react';
import { emergencySosApi, EmergencyCategory } from '../../api/emergencySos';
import { useToast } from '../../context/ToastContext';

interface SOSConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSOSCreated: (emergencyId: string) => void;
}

const EMERGENCY_CATEGORIES: Array<{
  value: EmergencyCategory;
  label: string;
  subtitle: string;
}> = [
  {
    value: 'ROAD_ACCIDENT',
    label: 'Road Accident',
    subtitle: 'Collision, trauma, or vehicle crash',
  },
  {
    value: 'HEART_ATTACK_CHEST_PAIN',
    label: 'Heart Attack / Chest Pain',
    subtitle: 'Severe chest pressure or cardiac distress',
  },
  {
    value: 'BREATHING_DIFFICULTY',
    label: 'Breathing Difficulty',
    subtitle: 'Severe shortness of breath or asthma attack',
  },
  {
    value: 'INJURY_BLEEDING',
    label: 'Injury / Bleeding',
    subtitle: 'Severe wound, fracture, or active bleeding',
  },
  {
    value: 'UNCONSCIOUSNESS',
    label: 'Unconsciousness',
    subtitle: 'Fainting, unresponsive, or seizure',
  },
  {
    value: 'OTHER_MEDICAL_EMERGENCY',
    label: 'Other Medical Emergency',
    subtitle: 'Urgent medical assistance required',
  },
];

function generateIdempotencyKey() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `sos-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function SOSConfirmModal({
  isOpen,
  onClose,
  onSOSCreated,
}: SOSConfirmModalProps) {
  const toast = useToast();
  const [selectedCategory, setSelectedCategory] = useState<EmergencyCategory>('ROAD_ACCIDENT');
  const [description, setDescription] = useState('');
  const [manualAddress, setManualAddress] = useState('');

  const [geoState, setGeoState] = useState<'idle' | 'requesting' | 'granted' | 'denied' | 'unavailable'>('idle');
  const [coords, setCoords] = useState<[number, number] | null>(null); // [lng, lat]
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const idempotencyKeyRef = useRef<string>(generateIdempotencyKey());

  const requestLocation = () => {
    if (!('geolocation' in navigator)) {
      setGeoState('unavailable');
      setGeoError('Browser geolocation is not supported on this device. Please enter your location manually below.');
      return;
    }

    setGeoState('requesting');
    setGeoError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords([position.coords.longitude, position.coords.latitude]);
        setAccuracy(Math.round(position.coords.accuracy));
        setGeoState('granted');
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGeoState('denied');
          setGeoError(
            'Location permission was denied. We will NOT guess your GPS coordinates — please enter your exact address or landmark below so help can reach you.'
          );
        } else {
          setGeoState('unavailable');
          setGeoError(
            'Unable to obtain GPS fix right now. Please enter your exact address or landmark below.'
          );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 15000,
      }
    );
  };

  useEffect(() => {
    if (isOpen) {
      idempotencyKeyRef.current = generateIdempotencyKey();
      setDescription('');
      setManualAddress('');
      setCoords(null);
      setAccuracy(null);
      setGeoError(null);
      requestLocation();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const canSubmit = Boolean(coords || manualAddress.trim().length >= 5) && !submitting;

  const handleConfirmSOS = async () => {
    if (!coords && manualAddress.trim().length < 5) {
      toast.error(
        'Location Required',
        'Please allow GPS access or provide your manual address / landmark (at least 5 characters).'
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload: any = {
        emergencyType: selectedCategory,
        description: description.trim() || undefined,
        source: 'MEDIVAULT_WEB',
        locationSharingConsent: true,
      };

      if (coords) {
        payload.location = {
          type: 'Point',
          coordinates: coords,
        };
        if (accuracy !== null) {
          payload.locationAccuracy = accuracy;
        }
      }

      if (manualAddress.trim()) {
        payload.manualAddress = manualAddress.trim();
      }

      const res = await emergencySosApi.createSOS(payload, idempotencyKeyRef.current);
      const createdId = res?.data?.emergencyId;

      toast.success(
        'SOS Request Created',
        `Emergency ${createdId} logged with status: ${res?.data?.status}.`
      );
      onClose();
      if (createdId) {
        onSOSCreated(createdId);
      }
    } catch (err: any) {
      toast.error('SOS Request Failed', err.message || 'Could not create emergency request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sos-modal-title"
    >
      <div className="bg-white rounded-3xl max-w-xl w-full shadow-2xl border-2 border-red-500 overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-red-600 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h2 id="sos-modal-title" className="text-lg font-extrabold tracking-tight">
                Confirm Emergency SOS
              </h2>
              <p className="text-xs text-red-100">
                Select emergency type and confirm to alert verified responders & family
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-2 rounded-xl hover:bg-white/20 transition"
            aria-label="Cancel SOS"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {/* Emergency Category Selector */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              1. Emergency Category
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {EMERGENCY_CATEGORIES.map((cat) => {
                const active = selectedCategory === cat.value;
                return (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setSelectedCategory(cat.value)}
                    className={`text-left p-3 rounded-2xl border-2 transition ${
                      active
                        ? 'border-red-600 bg-red-50/80 shadow-sm'
                        : 'border-slate-200 hover:border-red-300 bg-white'
                    }`}
                  >
                    <div className={`text-sm font-bold ${active ? 'text-red-800' : 'text-slate-900'}`}>
                      {cat.label}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{cat.subtitle}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Real Geolocation Status */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                <MapPin className="w-4 h-4 text-red-600" />
                <span>2. Pickup Location (Real GPS)</span>
              </div>
              <button
                type="button"
                onClick={requestLocation}
                disabled={geoState === 'requesting'}
                className="inline-flex items-center gap-1 text-xs font-semibold text-trust-600 hover:text-trust-700"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>{geoState === 'requesting' ? 'Locating...' : 'Retry GPS'}</span>
              </button>
            </div>

            {geoState === 'requesting' && (
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <Loader2 className="w-4 h-4 animate-spin text-red-600" />
                <span>Requesting browser GPS permission...</span>
              </div>
            )}

            {geoState === 'granted' && coords && (
              <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 font-medium">
                GPS locked: {coords[1].toFixed(5)}, {coords[0].toFixed(5)}
                {accuracy !== null ? ` (±${accuracy}m accuracy)` : ''}
              </div>
            )}

            {(geoState === 'denied' || geoState === 'unavailable') && (
              <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>GPS Location Unavailable</span>
                </div>
                <p>{geoError}</p>
              </div>
            )}

            <div>
              <input
                type="text"
                value={manualAddress}
                onChange={(e) => setManualAddress(e.target.value)}
                placeholder={
                  coords
                    ? 'Optional: Floor, apartment, or nearby landmark...'
                    : 'Required: Enter street address, landmark, or city...'
                }
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-red-500 bg-white"
              />
            </div>
          </div>

          {/* Optional Short Note */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Optional Note (Not Required)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={300}
              placeholder="e.g., Patient conscious, near main gate..."
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>

          {/* Safety reminder */}
          <div className="flex items-start gap-2.5 text-xs text-slate-500 bg-slate-50 rounded-xl p-3 border border-slate-200">
            <PhoneCall className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>
              In life-threatening emergencies, you can also dial local emergency services (e.g. <strong>108 / 112</strong>) directly while MediVault dispatches verified network ambulances.
            </span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 font-semibold text-sm hover:bg-slate-100 transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmSOS}
            disabled={!canSubmit}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-red-600 text-white font-extrabold text-sm hover:bg-red-700 active:scale-95 transition shadow-lg shadow-red-600/30 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Sending SOS...</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-4 h-4" />
                <span>Confirm &amp; Send SOS</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
