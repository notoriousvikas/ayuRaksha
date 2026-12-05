import mongoose from 'mongoose';

const notificationLogSchema = new mongoose.Schema(
  {
    emergencyId: {
      type: String,
      required: true,
      index: true,
    },
    emergencyRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Emergency',
      index: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    contactId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EmergencyContact',
      default: null,
    },
    recipientName: { type: String, trim: true },
    recipientPhone: { type: String, trim: true },
    recipientEmail: { type: String, trim: true },
    eventTrigger: {
      type: String,
      enum: [
        'SOS_CREATED',
        'PROVIDER_ACCEPTED',
        'AMBULANCE_ARRIVED',
        'TRIP_COMPLETED',
        'CANCELLED',
      ],
      required: true,
    },
    channel: {
      type: String,
      enum: ['DEV_SIMULATED', 'FCM', 'SMS', 'EMAIL'],
      required: true,
    },
    status: {
      type: String,
      enum: ['PENDING', 'SENT', 'DELIVERED', 'FAILED', 'SIMULATED'],
      default: 'PENDING',
      index: true,
    },
    providerMessageId: { type: String, trim: true },
    errorMessage: { type: String, trim: true },
    retryCount: { type: Number, default: 0 },
    trackingLink: { type: String, trim: true },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    sentAt: { type: Date },
    deliveredAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

notificationLogSchema.index({ status: 1, createdAt: -1 });

const NotificationLog =
  mongoose.models.NotificationLog ||
  mongoose.model('NotificationLog', notificationLogSchema);

export { NotificationLog };
