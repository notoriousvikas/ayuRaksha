import mongoose from 'mongoose';

const DRIVER_DUTY_STATUSES = ['ON_DUTY', 'OFF_DUTY', 'ON_TRIP'];

const driverSchema = new mongoose.Schema(
  {
    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EmergencyProvider',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      sparse: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 30,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
    },
    licenseDetails: {
      licenseNumber: { type: String, required: true, trim: true },
      issuingState: { type: String, trim: true },
      expiryDate: { type: Date },
      vehicleClass: { type: String, trim: true, default: 'COMMERCIAL_AMBULANCE' },
    },
    verificationStatus: {
      type: String,
      enum: ['PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED'],
      default: 'PENDING',
      index: true,
    },
    assignedAmbulanceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ambulance',
      default: null,
    },
    dutyStatus: {
      type: String,
      enum: DRIVER_DUTY_STATUSES,
      default: 'OFF_DUTY',
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    isAvailable: {
      type: Boolean,
      default: false,
      index: true,
    },
    locationSharingEnabled: {
      type: Boolean,
      default: false,
    },
    currentTripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EmergencyTrip',
      default: null,
    },
    completedTripsCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastSeenAt: {
      type: Date,
      default: null,
    },
    lastDutyStartedAt: {
      type: Date,
      default: null,
    },
    lastDutyEndedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

driverSchema.index({ providerId: 1, dutyStatus: 1 });
driverSchema.index({ providerId: 1, isActive: 1 });

const Driver = mongoose.models.Driver || mongoose.model('Driver', driverSchema);

export { Driver, DRIVER_DUTY_STATUSES };
