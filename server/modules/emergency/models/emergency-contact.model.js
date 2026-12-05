import mongoose from 'mongoose';

const emergencyContactSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    contactName: {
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
      maxlength: 160,
    },
    relationship: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    isPrimary: {
      type: Boolean,
      default: false,
    },
    notificationConsent: {
      type: Boolean,
      default: true,
    },
    channels: {
      sms: { type: Boolean, default: true },
      email: { type: Boolean, default: true },
      push: { type: Boolean, default: true },
    },
    fcmToken: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

emergencyContactSchema.index({ patientId: 1, isPrimary: -1, createdAt: -1 });

const EmergencyContact =
  mongoose.models.EmergencyContact ||
  mongoose.model('EmergencyContact', emergencyContactSchema);

export { EmergencyContact };
