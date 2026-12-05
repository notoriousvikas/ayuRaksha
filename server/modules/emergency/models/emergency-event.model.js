import mongoose from 'mongoose';

const emergencyEventSchema = new mongoose.Schema(
  {
    emergencyId: {
      type: String,
      required: true,
      index: true,
      immutable: true,
    },
    emergencyRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Emergency',
      index: true,
      immutable: true,
    },
    eventType: {
      type: String,
      required: true,
      trim: true,
      immutable: true,
    },
    previousStatus: {
      type: String,
      trim: true,
      default: null,
      immutable: true,
    },
    newStatus: {
      type: String,
      trim: true,
      default: null,
      immutable: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      immutable: true,
    },
    actorRole: {
      type: String,
      trim: true,
      default: 'system',
      immutable: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      immutable: true,
      index: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
      immutable: true,
    },
  },
  {
    versionKey: false,
  }
);

emergencyEventSchema.index({ emergencyId: 1, timestamp: 1 });

// Enforce immutability at schema level
for (const hook of ['updateOne', 'updateMany', 'findOneAndUpdate', 'deleteOne', 'deleteMany', 'findOneAndDelete']) {
  emergencyEventSchema.pre(hook, function blockMutation() {
    throw new Error('EmergencyEvent records are immutable and cannot be modified or deleted.');
  });
}

const EmergencyEvent =
  mongoose.models.EmergencyEvent ||
  mongoose.model('EmergencyEvent', emergencyEventSchema);

export { EmergencyEvent };
