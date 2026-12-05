import mongoose from 'mongoose';

const LOCATION_HISTORY_RETENTION_DAYS = Number(
  process.env.LOCATION_HISTORY_RETENTION_DAYS || 30
);

const ambulanceLocationHistorySchema = new mongoose.Schema(
  {
    ambulanceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ambulance',
      required: true,
      index: true,
    },
    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EmergencyProvider',
      required: true,
      index: true,
    },
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Driver',
      default: null,
      index: true,
    },
    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EmergencyTrip',
      default: null,
      index: true,
    },
    emergencyId: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true,
      },
    },
    latitude: {
      type: Number,
      required: true,
      min: -90,
      max: 90,
    },
    longitude: {
      type: Number,
      required: true,
      min: -180,
      max: 180,
    },
    accuracy: {
      type: Number,
      min: 0,
      default: null,
    },
    speed: {
      type: Number,
      default: null,
    },
    heading: {
      type: Number,
      default: null,
    },
    recordedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  {
    timestamps: false,
  }
);

ambulanceLocationHistorySchema.index({ ambulanceId: 1, recordedAt: -1 });
ambulanceLocationHistorySchema.index({ tripId: 1, recordedAt: 1 });
ambulanceLocationHistorySchema.index({ providerId: 1, recordedAt: -1 });
ambulanceLocationHistorySchema.index(
  { recordedAt: 1 },
  { expireAfterSeconds: LOCATION_HISTORY_RETENTION_DAYS * 24 * 60 * 60 }
);

const AmbulanceLocation =
  mongoose.models.AmbulanceLocation ||
  mongoose.model('AmbulanceLocation', ambulanceLocationHistorySchema);

export { AmbulanceLocation, LOCATION_HISTORY_RETENTION_DAYS };
