import mongoose from 'mongoose';
import { AMBULANCE_TYPES } from '../../emergency/models/emergency.model.js';

const AMBULANCE_AVAILABILITIES = ['AVAILABLE', 'BUSY', 'OFFLINE', 'MAINTENANCE'];

const ambulanceLocationSchema = new mongoose.Schema(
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
        message: 'Invalid ambulance GeoJSON coordinates.',
      },
    },
  },
  { _id: false }
);

const ambulanceSchema = new mongoose.Schema(
  {
    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EmergencyProvider',
      required: true,
      index: true,
    },
    vehicleNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    ambulanceType: {
      type: String,
      enum: AMBULANCE_TYPES,
      required: true,
      default: 'BLS',
    },
    equipmentCapabilities: {
      type: [String],
      default: [],
    },
    location: {
      type: ambulanceLocationSchema,
      default: undefined,
    },
    locationAccuracy: { type: Number, min: 0 },
    locationUpdatedAt: { type: Date, default: null },
    availability: {
      type: String,
      enum: AMBULANCE_AVAILABILITIES,
      default: 'OFFLINE',
      index: true,
    },
    currentBookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Emergency',
      default: null,
    },
    assignedDriverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Driver',
      default: null,
    },
    verificationStatus: {
      type: String,
      enum: ['PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED'],
      default: 'PENDING',
      index: true,
    },
    insuranceExpiry: { type: Date },
    fitnessCertificateExpiry: { type: Date },
  },
  {
    timestamps: true,
  }
);

ambulanceSchema.index({ location: '2dsphere' }, { sparse: true });
ambulanceSchema.index({ providerId: 1, availability: 1 });
ambulanceSchema.index({ verificationStatus: 1, availability: 1, ambulanceType: 1 });

const Ambulance =
  mongoose.models.Ambulance || mongoose.model('Ambulance', ambulanceSchema);

export { Ambulance, AMBULANCE_AVAILABILITIES };
