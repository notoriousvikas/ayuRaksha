import mongoose from 'mongoose';

const EMERGENCY_TYPES = [
  'ROAD_ACCIDENT',
  'HEART_ATTACK_CHEST_PAIN',
  'BREATHING_DIFFICULTY',
  'INJURY_BLEEDING',
  'UNCONSCIOUSNESS',
  'OTHER_MEDICAL_EMERGENCY',
];

const EMERGENCY_STATUSES = [
  'REQUESTED',
  'SEARCHING',
  'PROVIDER_NOTIFIED',
  'ACCEPTED',
  'DISPATCHED',
  'ON_THE_WAY',
  'ARRIVED',
  'PICKED_UP',
  'COMPLETED',
  'CANCELLED',
  'EXPIRED',
  'NO_PROVIDER_AVAILABLE',
];

const AMBULANCE_TYPES = ['BLS', 'ALS', 'ICU', 'NEONATAL', 'PATIENT_TRANSPORT'];

const geoPointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      validate: {
        validator(coords) {
          if (!coords || coords.length === 0) return true;
          return (
            Array.isArray(coords) &&
            coords.length === 2 &&
            typeof coords[0] === 'number' &&
            typeof coords[1] === 'number' &&
            !Number.isNaN(coords[0]) &&
            !Number.isNaN(coords[1]) &&
            coords[0] >= -180 &&
            coords[0] <= 180 &&
            coords[1] >= -90 &&
            coords[1] <= 90
          );
        },
        message: 'Invalid GeoJSON coordinates. Expected [longitude, latitude].',
      },
    },
  },
  { _id: false }
);

const offeredProviderSchema = new mongoose.Schema(
  {
    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EmergencyProvider',
      required: true,
    },
    ambulanceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ambulance',
      required: true,
    },
    distanceMeters: { type: Number, min: 0 },
    notifiedAt: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'EXPIRED'],
      default: 'PENDING',
    },
    respondedAt: { type: Date },
    rejectionReason: { type: String, trim: true },
  },
  { _id: false }
);

const arrivalVerificationSchema = new mongoose.Schema(
  {
    isVerified: { type: Boolean, default: false },
    verifiedAt: { type: Date },
    verifiedByUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verifiedByRole: { type: String, trim: true },
    gpsDistanceMeters: { type: Number, min: 0 },
    staffConfirmed: { type: Boolean, default: false },
    notes: { type: String, trim: true, maxlength: 500 },
  },
  { _id: false }
);

const handoffAccessSchema = new mongoose.Schema(
  {
    active: { type: Boolean, default: false },
    tokenHash: { type: String, select: false },
    grantedToUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    grantedAt: { type: Date },
    expiresAt: { type: Date },
    revokedAt: { type: Date },
    revokedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { _id: false }
);

const emergencySchema = new mongoose.Schema(
  {
    emergencyId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    emergencyType: {
      type: String,
      enum: EMERGENCY_TYPES,
      required: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    source: {
      type: String,
      enum: ['MEDIVAULT_WEB', 'MEDIVAULT_MOBILE', 'MEDIVAULT_SOS_APK', 'API'],
      default: 'MEDIVAULT_WEB',
    },
    status: {
      type: String,
      enum: EMERGENCY_STATUSES,
      default: 'REQUESTED',
      index: true,
    },
    priority: {
      type: String,
      enum: ['CRITICAL', 'HIGH', 'MEDIUM'],
      default: 'HIGH',
    },
    requiredAmbulanceType: {
      type: String,
      enum: AMBULANCE_TYPES,
      default: 'BLS',
    },
    pickupLocation: {
      type: geoPointSchema,
      default: undefined,
    },
    manualAddress: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    locationSource: {
      type: String,
      enum: ['GPS', 'MANUAL', 'HYBRID'],
      default: 'GPS',
    },
    locationAccuracy: {
      type: Number,
      min: 0,
    },
    locationUpdatedAt: {
      type: Date,
      default: Date.now,
    },
    locationSharingConsent: {
      type: Boolean,
      default: true,
    },
    idempotencyKey: {
      type: String,
      trim: true,
    },
    trackingToken: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
    },
    assignedProviderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EmergencyProvider',
      default: null,
      index: true,
    },
    assignedAmbulanceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ambulance',
      default: null,
    },
    assignedDriverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Driver',
      default: null,
    },
    offeredProviders: {
      type: [offeredProviderSchema],
      default: [],
    },
    searchRadiusKm: {
      type: Number,
      default: 0,
    },
    arrivalVerification: {
      type: arrivalVerificationSchema,
      default: () => ({ isVerified: false, staffConfirmed: false }),
    },
    handoffAccess: {
      type: handoffAccessSchema,
      default: () => ({ active: false }),
    },
    isSimulated: {
      type: Boolean,
      default: false,
    },
    acceptedAt: { type: Date },
    dispatchedAt: { type: Date },
    arrivedAt: { type: Date },
    pickedUpAt: { type: Date },
    completedAt: { type: Date },
    cancelledAt: { type: Date },
    cancellationReason: { type: String, trim: true, maxlength: 500 },
  },
  {
    timestamps: true,
  }
);

emergencySchema.index({ pickupLocation: '2dsphere' }, { sparse: true });
emergencySchema.index({ patientId: 1, createdAt: -1 });
emergencySchema.index({ status: 1, createdAt: -1 });
emergencySchema.index(
  { patientId: 1, idempotencyKey: 1 },
  { unique: true, sparse: true }
);

const Emergency =
  mongoose.models.Emergency || mongoose.model('Emergency', emergencySchema);

export {
  Emergency,
  EMERGENCY_TYPES,
  EMERGENCY_STATUSES,
  AMBULANCE_TYPES,
};
