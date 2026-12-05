import mongoose from 'mongoose';

const PROVIDER_VERIFICATION_STATUSES = [
  'PENDING',
  'UNDER_REVIEW',
  'VERIFIED',
  'REJECTED',
  'SUSPENDED',
];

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

const serviceAreaSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, required: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    radiusKm: { type: Number, default: 25, min: 1, max: 500 },
    center: {
      type: geoPointSchema,
      default: undefined,
    },
  },
  { _id: false }
);

const providerDocumentSchema = new mongoose.Schema(
  {
    docType: { type: String, required: true, trim: true },
    label: { type: String, trim: true },
    fileUrl: { type: String, required: true, trim: true },
    uploadedAt: { type: Date, default: Date.now },
    expiryDate: { type: Date },
    verified: { type: Boolean, default: false },
  },
  { _id: true }
);

const medicalStaffSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    name: { type: String, required: true, trim: true },
    role: {
      type: String,
      enum: ['DOCTOR', 'PARAMEDIC', 'EMT', 'NURSE'],
      default: 'PARAMEDIC',
    },
    qualification: { type: String, trim: true },
    licenseNumber: { type: String, trim: true },
    phone: { type: String, trim: true },
    verified: { type: Boolean, default: false },
  },
  { _id: true }
);

const emergencyProviderSchema = new mongoose.Schema(
  {
    providerId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    ownerUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    organizationName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    registrationDetails: {
      registrationNumber: { type: String, required: true, trim: true },
      licenseAuthority: { type: String, trim: true },
      licenseNumber: { type: String, trim: true },
      taxId: { type: String, trim: true },
    },
    contactDetails: {
      phone: { type: String, required: true, trim: true },
      emergencyHotline: { type: String, trim: true },
      email: { type: String, required: true, trim: true, lowercase: true },
      address: { type: String, trim: true },
      city: { type: String, trim: true },
      state: { type: String, trim: true },
      postalCode: { type: String, trim: true },
    },
    baseLocation: {
      type: geoPointSchema,
      default: undefined,
    },
    serviceAreas: {
      type: [serviceAreaSchema],
      default: [],
    },
    operatingHours: {
      is24x7: { type: Boolean, default: true },
      open: { type: String, default: '00:00' },
      close: { type: String, default: '23:59' },
      days: {
        type: [String],
        default: [
          'Monday',
          'Tuesday',
          'Wednesday',
          'Thursday',
          'Friday',
          'Saturday',
          'Sunday',
        ],
      },
    },
    verificationStatus: {
      type: String,
      enum: PROVIDER_VERIFICATION_STATUSES,
      default: 'PENDING',
      index: true,
    },
    verificationNotes: { type: String, trim: true, maxlength: 1000 },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedAt: { type: Date, default: null },
    documents: {
      type: [providerDocumentSchema],
      default: [],
    },
    documentExpiryDates: {
      registrationExpiry: { type: Date },
      licenseExpiry: { type: Date },
      insuranceExpiry: { type: Date },
    },
    medicalStaff: {
      type: [medicalStaffSchema],
      default: [],
    },
    isAvailable: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

emergencyProviderSchema.index({ baseLocation: '2dsphere' }, { sparse: true });
emergencyProviderSchema.index({ verificationStatus: 1, isAvailable: 1 });

const EmergencyProvider =
  mongoose.models.EmergencyProvider ||
  mongoose.model('EmergencyProvider', emergencyProviderSchema);

export { EmergencyProvider, PROVIDER_VERIFICATION_STATUSES };
