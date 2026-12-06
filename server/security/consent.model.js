import mongoose from 'mongoose';

/**
 * ConsentGrant models zero-knowledge, time-limited document sharing
 * between a Patient and an Authorised Doctor.
 *
 * Workflow:
 * 1. Doctor creates a consent request (`status: 'pending'`).
 * 2. Patient approves (`status: 'approved'`) for specific `recordIds` and `durationMinutes`.
 * 3. Patient's browser wraps each selected document's DEK using X25519 ECDH with the
 *    doctor's public key and stores ONLY `wrappedKeys` here.
 * 4. Doctor fetches wrapped DEK + encrypted blob and decrypts locally in browser.
 * 5. Patient can revoke (`status: 'revoked'`) at any time, blocking all future access.
 *    (Note: previously downloaded plaintext on the doctor's device cannot be remotely recalled.)
 */

const wrappedDocumentKeySchema = new mongoose.Schema(
  {
    recordId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Record',
      required: true,
    },
    wrappedKey: { type: String, required: true }, // base64url AES-256-GCM ciphertext of DEK
    ephemeralPublicKey: { type: String, required: true }, // 32-byte X25519 base64url
    iv: { type: String, required: true }, // 12-byte base64url
    authTag: { type: String, required: true }, // 16-byte base64url
    doctorKeyVersion: { type: Number, default: 1 },
    algorithm: { type: String, default: 'X25519-HKDF-SHA256-AES256GCM' },
  },
  { _id: false }
);

const consentGrantSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'revoked', 'expired'],
      default: 'pending',
      index: true,
    },
    reason: { type: String, trim: true, maxlength: 500, default: '' },
    requestedRecordIds: [
      { type: mongoose.Schema.Types.ObjectId, ref: 'Record' },
    ],
    approvedRecordIds: [
      { type: mongoose.Schema.Types.ObjectId, ref: 'Record' },
    ],
    wrappedKeys: { type: [wrappedDocumentKeySchema], default: [] },
    durationMinutes: { type: Number, default: 60, min: 5, max: 43200 },
    approvedAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null, index: true },
    revokedAt: { type: Date, default: null },
    revokedReason: { type: String, trim: true, maxlength: 500, default: null },
  },
  { timestamps: true }
);

consentGrantSchema.index({ patientId: 1, doctorId: 1, status: 1 });

const ConsentGrant =
  mongoose.models.ConsentGrant ||
  mongoose.model('ConsentGrant', consentGrantSchema);

export { ConsentGrant };
