import mongoose from 'mongoose';

/**
 * KeyVaultMetadata stores ONLY public keys and client-encrypted private key
 * envelopes. Plaintext DEKs, plaintext X25519 private keys, and plaintext
 * recovery phrases are NEVER stored in MongoDB.
 */

const encryptedKeyEnvelopeSchema = new mongoose.Schema(
  {
    ciphertext: { type: String, required: true }, // base64url
    iv: { type: String, required: true }, // base64url (12 bytes)
    authTag: { type: String, required: true }, // base64url (16 bytes)
    salt: { type: String, required: true }, // base64url (16+ bytes)
    kdf: { type: String, enum: ['argon2id', 'hkdf-sha256'], default: 'argon2id' },
    kdfParams: {
      memoryCost: { type: Number, default: 65536 },
      timeCost: { type: Number, default: 3 },
      parallelism: { type: Number, default: 1 },
    },
  },
  { _id: false }
);

const deviceKeySchema = new mongoose.Schema(
  {
    deviceId: { type: String, required: true },
    deviceName: { type: String, trim: true, default: 'Primary Browser' },
    publicKey: { type: String, required: true }, // 32-byte X25519 base64url
    registeredAt: { type: Date, default: Date.now },
    lastSeenAt: { type: Date, default: Date.now },
    revokedAt: { type: Date, default: null },
  },
  { _id: false }
);

const keyHistorySchema = new mongoose.Schema(
  {
    keyVersion: { type: Number, required: true },
    identityPublicKey: { type: String, required: true },
    rotatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const keyVaultMetadataSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    keyVersion: { type: Number, default: 1, min: 1 },
    identityPublicKey: { type: String, required: true }, // X25519 public key (base64url)
    encryptedPrivateKey: { type: encryptedKeyEnvelopeSchema, required: true },
    recoveryEncryptedPrivateKey: { type: encryptedKeyEnvelopeSchema, default: null },
    // SHA-256 commitment of recovery public/verification tag (never the phrase itself)
    recoveryVerifierHash: { type: String, default: null },
    devices: { type: [deviceKeySchema], default: [] },
    previousKeyVersions: { type: [keyHistorySchema], default: [] },
    rotatedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const KeyVaultMetadata =
  mongoose.models.KeyVaultMetadata ||
  mongoose.model('KeyVaultMetadata', keyVaultMetadataSchema);

export { KeyVaultMetadata };
