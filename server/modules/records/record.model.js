import mongoose from 'mongoose';

const wrappedOwnerKeySchema = new mongoose.Schema(
  {
    wrappedKey: { type: String, required: true },
    ephemeralPublicKey: { type: String, required: true },
    iv: { type: String, required: true },
    authTag: { type: String, required: true },
    keyVersion: { type: Number, default: 1 },
    algorithm: { type: String, default: 'X25519-HKDF-SHA256-AES256GCM' },
  },
  { _id: false }
);

const encryptionMetadataSchema = new mongoose.Schema(
  {
    algorithm: { type: String, default: 'AES-256-GCM' },
    version: { type: Number, default: 1 },
    keyVersion: { type: Number, default: 1 },
    ciphertextSha256: { type: String, required: true },
    iv: { type: String, default: null },
    authTag: { type: String, default: null },
    assetId: { type: String, required: true },
    storageProvider: {
      type: String,
      enum: ['cloudinary_authenticated', 'local_encrypted_vault'],
      required: true,
    },
    originalMimeType: { type: String, default: 'application/octet-stream' },
    originalSize: { type: Number, default: 0 },
  },
  { _id: false }
);

const recordSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    fileUrl: { type: String, required: true, trim: true },
    uploadDate: { type: Date, default: Date.now },
    parsedData: { type: mongoose.Schema.Types.Mixed, default: {} },
    isEncrypted: { type: Boolean, default: false, index: true },
    encryption: { type: encryptionMetadataSchema, default: null },
    wrappedOwnerKey: { type: wrappedOwnerKeySchema, default: null },
  },
  { timestamps: true }
);

const Record = mongoose.models.Record || mongoose.model('Record', recordSchema);

export { Record };
