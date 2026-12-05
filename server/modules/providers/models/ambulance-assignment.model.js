import mongoose from 'mongoose';

const ambulanceAssignmentSchema = new mongoose.Schema(
  {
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
      required: true,
      index: true,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    assignedAt: {
      type: Date,
      default: Date.now,
    },
    unassignedAt: {
      type: Date,
      default: null,
    },
    unassignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 300,
    },
  },
  {
    timestamps: true,
  }
);

ambulanceAssignmentSchema.index({ ambulanceId: 1, isActive: 1 });
ambulanceAssignmentSchema.index({ driverId: 1, isActive: 1 });
ambulanceAssignmentSchema.index({ providerId: 1, assignedAt: -1 });

const AmbulanceAssignment =
  mongoose.models.AmbulanceAssignment ||
  mongoose.model('AmbulanceAssignment', ambulanceAssignmentSchema);

export { AmbulanceAssignment };
