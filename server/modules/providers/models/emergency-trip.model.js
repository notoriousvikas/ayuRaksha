import mongoose from 'mongoose';
import crypto from 'node:crypto';

const TRIP_STATUSES = [
  'ASSIGNED',
  'ACCEPTED',
  'EN_ROUTE_TO_PICKUP',
  'ARRIVED_AT_PICKUP',
  'PATIENT_PICKED_UP',
  'EN_ROUTE_TO_HOSPITAL',
  'COMPLETED',
  'CANCELLED',
];

const ACTIVE_TRIP_STATUSES = [
  'ASSIGNED',
  'ACCEPTED',
  'EN_ROUTE_TO_PICKUP',
  'ARRIVED_AT_PICKUP',
  'PATIENT_PICKED_UP',
  'EN_ROUTE_TO_HOSPITAL',
];

const TRIP_ALLOWED_TRANSITIONS = {
  ASSIGNED: ['ACCEPTED', 'EN_ROUTE_TO_PICKUP', 'CANCELLED'],
  ACCEPTED: ['EN_ROUTE_TO_PICKUP', 'CANCELLED'],
  EN_ROUTE_TO_PICKUP: ['ARRIVED_AT_PICKUP', 'CANCELLED'],
  ARRIVED_AT_PICKUP: ['PATIENT_PICKED_UP', 'COMPLETED', 'CANCELLED'],
  PATIENT_PICKED_UP: ['EN_ROUTE_TO_HOSPITAL', 'COMPLETED'],
  EN_ROUTE_TO_HOSPITAL: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
};

const geoPointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
    },
  },
  { _id: false }
);

const emergencyTripSchema = new mongoose.Schema(
  {
    tripId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    emergencyRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Emergency',
      default: null,
      index: true,
    },
    emergencyId: {
      type: String,
      trim: true,
      index: true,
      default: null,
    },
    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EmergencyProvider',
      required: true,
      index: true,
    },
    ambulanceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ambulance',
      required: true,
      index: true,
    },
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Driver',
      default: null,
      index: true,
    },
    emergencyType: {
      type: String,
      trim: true,
      default: 'OTHER_MEDICAL_EMERGENCY',
    },
    priority: {
      type: String,
      enum: ['CRITICAL', 'HIGH', 'MEDIUM'],
      default: 'HIGH',
    },
    // Minimal response-relevant info (never full medical vault)
    patientSummary: {
      displayName: { type: String, trim: true, default: 'Emergency Patient' },
      contactPhone: { type: String, trim: true, default: '' },
      notes: { type: String, trim: true, maxlength: 400, default: '' },
    },
    pickupLocation: {
      type: geoPointSchema,
      default: undefined,
    },
    pickupAddress: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    destinationHospital: {
      name: { type: String, trim: true, maxlength: 200, default: '' },
      address: { type: String, trim: true, maxlength: 500, default: '' },
      phone: { type: String, trim: true, maxlength: 30, default: '' },
      location: {
        type: geoPointSchema,
        default: undefined,
      },
    },
    status: {
      type: String,
      enum: TRIP_STATUSES,
      default: 'ASSIGNED',
      index: true,
    },
    assignedAt: { type: Date, default: Date.now },
    acceptedAt: { type: Date, default: null },
    enRouteToPickupAt: { type: Date, default: null },
    arrivedAtPickupAt: { type: Date, default: null },
    patientPickedUpAt: { type: Date, default: null },
    enRouteToHospitalAt: { type: Date, default: null },
    arrivedAtHospitalAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    cancellationReason: { type: String, trim: true, maxlength: 500, default: '' },
  },
  {
    timestamps: true,
  }
);

emergencyTripSchema.pre('validate', function ensureTripId() {
  if (!this.tripId) {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
    this.tripId = `TRP-${datePart}-${randomPart}`;
  }
});

emergencyTripSchema.index({ providerId: 1, status: 1, createdAt: -1 });
emergencyTripSchema.index({ driverId: 1, status: 1, createdAt: -1 });
emergencyTripSchema.index({ ambulanceId: 1, createdAt: -1 });

function isValidTripTransition(fromStatus, toStatus) {
  const allowed = TRIP_ALLOWED_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
}

const EmergencyTrip =
  mongoose.models.EmergencyTrip ||
  mongoose.model('EmergencyTrip', emergencyTripSchema);

export {
  EmergencyTrip,
  TRIP_STATUSES,
  ACTIVE_TRIP_STATUSES,
  TRIP_ALLOWED_TRANSITIONS,
  isValidTripTransition,
};
