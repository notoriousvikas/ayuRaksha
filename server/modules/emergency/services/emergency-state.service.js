import crypto from 'node:crypto';
import { EmergencyEvent } from '../models/emergency-event.model.js';

const EMERGENCY_TYPE_CONFIG = {
  ROAD_ACCIDENT: { priority: 'CRITICAL', requiredAmbulanceType: 'ALS', label: 'Road Accident' },
  HEART_ATTACK_CHEST_PAIN: { priority: 'CRITICAL', requiredAmbulanceType: 'ALS', label: 'Heart Attack / Chest Pain' },
  BREATHING_DIFFICULTY: { priority: 'CRITICAL', requiredAmbulanceType: 'ALS', label: 'Breathing Difficulty' },
  INJURY_BLEEDING: { priority: 'HIGH', requiredAmbulanceType: 'BLS', label: 'Injury / Bleeding' },
  UNCONSCIOUSNESS: { priority: 'CRITICAL', requiredAmbulanceType: 'ALS', label: 'Unconsciousness' },
  OTHER_MEDICAL_EMERGENCY: { priority: 'HIGH', requiredAmbulanceType: 'BLS', label: 'Other Medical Emergency' },
};

const ALLOWED_TRANSITIONS = {
  REQUESTED: ['SEARCHING', 'PROVIDER_NOTIFIED', 'NO_PROVIDER_AVAILABLE', 'CANCELLED', 'EXPIRED'],
  SEARCHING: ['PROVIDER_NOTIFIED', 'NO_PROVIDER_AVAILABLE', 'ACCEPTED', 'CANCELLED', 'EXPIRED'],
  PROVIDER_NOTIFIED: ['ACCEPTED', 'SEARCHING', 'NO_PROVIDER_AVAILABLE', 'CANCELLED', 'EXPIRED'],
  ACCEPTED: ['DISPATCHED', 'CANCELLED'],
  DISPATCHED: ['ON_THE_WAY', 'ARRIVED', 'CANCELLED'],
  ON_THE_WAY: ['ARRIVED', 'CANCELLED'],
  ARRIVED: ['PICKED_UP', 'COMPLETED'],
  PICKED_UP: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
  EXPIRED: [],
  NO_PROVIDER_AVAILABLE: ['SEARCHING', 'CANCELLED', 'EXPIRED'],
};

const CANCELLABLE_STATUSES = [
  'REQUESTED',
  'SEARCHING',
  'PROVIDER_NOTIFIED',
  'NO_PROVIDER_AVAILABLE',
  'ACCEPTED',
  'DISPATCHED',
  'ON_THE_WAY',
];

const ACTIVE_STATUSES = [
  'REQUESTED',
  'SEARCHING',
  'PROVIDER_NOTIFIED',
  'ACCEPTED',
  'DISPATCHED',
  'ON_THE_WAY',
  'ARRIVED',
  'PICKED_UP',
];

function isValidTransition(fromStatus, toStatus) {
  const allowed = ALLOWED_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
}

function canPatientCancel(status) {
  return CANCELLABLE_STATUSES.includes(status);
}

function generateEmergencyId() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `EMG-${datePart}-${randomPart}`;
}

function generateProviderId() {
  const randomPart = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `PRV-${randomPart}`;
}

function generateTrackingToken() {
  return crypto.randomBytes(24).toString('hex');
}

function validateCoordinates(coordinates) {
  if (!Array.isArray(coordinates) || coordinates.length !== 2) {
    return { valid: false, error: 'Coordinates must be an array of [longitude, latitude].' };
  }
  const [lng, lat] = coordinates;
  if (
    typeof lng !== 'number' ||
    typeof lat !== 'number' ||
    !Number.isFinite(lng) ||
    !Number.isFinite(lat)
  ) {
    return { valid: false, error: 'Longitude and latitude must be valid finite numbers.' };
  }
  if (lng < -180 || lng > 180 || lat < -90 || lat > 90) {
    return { valid: false, error: 'Coordinates out of range. Longitude must be [-180, 180] and latitude [-90, 90].' };
  }
  if (lng === 0 && lat === 0) {
    return { valid: false, error: 'Null-island coordinates [0, 0] are not accepted.' };
  }
  return { valid: true, coordinates: [lng, lat] };
}

function haversineDistanceMeters(coord1, coord2) {
  if (!Array.isArray(coord1) || !Array.isArray(coord2)) return null;
  const [lng1, lat1] = coord1;
  const [lng2, lat2] = coord2;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

async function recordEmergencyEvent({
  emergencyId,
  emergencyRef = null,
  eventType,
  previousStatus = null,
  newStatus = null,
  actorId = null,
  actorRole = 'system',
  metadata = {},
}) {
  return EmergencyEvent.create({
    emergencyId,
    emergencyRef,
    eventType,
    previousStatus,
    newStatus,
    actorId,
    actorRole,
    timestamp: new Date(),
    metadata,
  });
}

export {
  EMERGENCY_TYPE_CONFIG,
  ALLOWED_TRANSITIONS,
  CANCELLABLE_STATUSES,
  ACTIVE_STATUSES,
  isValidTransition,
  canPatientCancel,
  generateEmergencyId,
  generateProviderId,
  generateTrackingToken,
  validateCoordinates,
  haversineDistanceMeters,
  recordEmergencyEvent,
};
