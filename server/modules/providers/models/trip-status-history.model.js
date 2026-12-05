import mongoose from 'mongoose';

const tripStatusHistorySchema = new mongoose.Schema(
  {
    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EmergencyTrip',
      required: true,
      index: true,
    },
    tripCode: {
      type: String,
      required: true,
      index: true,
    },
    emergencyId: {
      type: String,
      default: null,
      index: true,
    },
    fromStatus: {
      type: String,
      default: null,
    },
    toStatus: {
      type: String,
      required: true,
    },
    changedByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    changedByRole: {
      type: String,
      default: 'system',
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
      },
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    timestamp: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  {
    timestamps: false,
  }
);

tripStatusHistorySchema.index({ tripId: 1, timestamp: 1 });

const TripStatusHistory =
  mongoose.models.TripStatusHistory ||
  mongoose.model('TripStatusHistory', tripStatusHistorySchema);

export { TripStatusHistory };
