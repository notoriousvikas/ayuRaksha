import mongoose from 'mongoose';

const medicationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    dosage: { type: String, required: true, trim: true },
    duration: { type: String, required: true, trim: true },
    frequency: { type: String, required: true, trim: true },
    instructions: { type: String, trim: true },
  },
  { _id: false }
);

const prescriptionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    doctorName: { type: String, required: true, trim: true },
    diagnosis: { type: String, trim: true },
    notes: { type: String, trim: true },
    status: {
      type: String,
      enum: ['active', 'completed'],
      default: 'active',
    },
    medications: { type: [medicationSchema], default: [] },
    date: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const Prescription =
  mongoose.models.Prescription ||
  mongoose.model('Prescription', prescriptionSchema);

export { Prescription };
