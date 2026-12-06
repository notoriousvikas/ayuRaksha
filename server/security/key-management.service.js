import { KeyVaultMetadata } from './key-metadata.model.js';
import { isValidX25519PublicKey } from './key-exchange.service.js';
import { AppError } from '../middleware/error.middleware.js';

/**
 * Key Management Service (Application-Managed, Zero-Knowledge Metadata)
 *
 * Manages user X25519 public keys, client-encrypted private key backups,
 * device registrations, and key version rotation without ever holding
 * plaintext private keys, DEKs, or recovery phrases.
 */

function validateEncryptedEnvelope(envelope, label) {
  if (!envelope || typeof envelope !== 'object') {
    throw new AppError(`${label} must be an encrypted key envelope object.`, 400);
  }
  const { ciphertext, iv, authTag, salt } = envelope;
  if (!ciphertext || !iv || !authTag || !salt) {
    throw new AppError(`${label} is missing required cryptographic fields (ciphertext, iv, authTag, salt).`, 400);
  }
}

/**
 * Initialize or update a user's zero-knowledge key vault metadata.
 * Only accepts public keys and client-encrypted private key envelopes.
 */
async function registerUserKeyVault(userId, payload) {
  const {
    identityPublicKey,
    encryptedPrivateKey,
    recoveryEncryptedPrivateKey = null,
    recoveryVerifierHash = null,
    deviceId = 'default-device',
    deviceName = 'Primary Browser',
  } = payload || {};

  if (!isValidX25519PublicKey(identityPublicKey)) {
    throw new AppError('Invalid X25519 identityPublicKey (expected 32-byte base64url).', 400);
  }
  validateEncryptedEnvelope(encryptedPrivateKey, 'encryptedPrivateKey');
  if (recoveryEncryptedPrivateKey) {
    validateEncryptedEnvelope(recoveryEncryptedPrivateKey, 'recoveryEncryptedPrivateKey');
  }

  const existing = await KeyVaultMetadata.findOne({ userId });
  if (existing) {
    throw new AppError('Key vault already initialized. Use key rotation endpoint to update keys.', 409);
  }

  const vault = await KeyVaultMetadata.create({
    userId,
    keyVersion: 1,
    identityPublicKey,
    encryptedPrivateKey,
    recoveryEncryptedPrivateKey,
    recoveryVerifierHash,
    devices: [
      {
        deviceId: String(deviceId).slice(0, 128),
        deviceName: String(deviceName).slice(0, 128),
        publicKey: identityPublicKey,
        registeredAt: new Date(),
        lastSeenAt: new Date(),
      },
    ],
  });

  return vault;
}

/**
 * Retrieve the authenticated user's own encrypted key vault metadata.
 */
async function getUserKeyVault(userId) {
  const vault = await KeyVaultMetadata.findOne({ userId }).lean();
  return vault;
}

/**
 * Retrieve ONLY the public X25519 identity key (and active device public keys)
 * for another user (e.g., a patient looking up an authorised doctor's public key
 * to wrap a document DEK).
 */
async function getPublicIdentityKey(targetUserId) {
  const vault = await KeyVaultMetadata.findOne({ userId: targetUserId })
    .select('userId keyVersion identityPublicKey devices')
    .lean();

  if (!vault) {
    return null;
  }

  return {
    userId: vault.userId,
    keyVersion: vault.keyVersion,
    identityPublicKey: vault.identityPublicKey,
    activeDevices: (vault.devices || [])
      .filter((d) => !d.revokedAt)
      .map((d) => ({
        deviceId: d.deviceId,
        deviceName: d.deviceName,
        publicKey: d.publicKey,
      })),
  };
}

/**
 * Rotate a user's X25519 identity keypair (client-side generated) and increment keyVersion.
 * Preserves previous keyVersion public key history for auditability.
 */
async function rotateUserKeyVault(userId, payload) {
  const {
    identityPublicKey,
    encryptedPrivateKey,
    recoveryEncryptedPrivateKey = null,
    recoveryVerifierHash = null,
  } = payload || {};

  if (!isValidX25519PublicKey(identityPublicKey)) {
    throw new AppError('Invalid X25519 identityPublicKey.', 400);
  }
  validateEncryptedEnvelope(encryptedPrivateKey, 'encryptedPrivateKey');
  if (recoveryEncryptedPrivateKey) {
    validateEncryptedEnvelope(recoveryEncryptedPrivateKey, 'recoveryEncryptedPrivateKey');
  }

  const vault = await KeyVaultMetadata.findOne({ userId });
  if (!vault) {
    throw new AppError('Key vault not initialized for this user.', 404);
  }

  vault.previousKeyVersions.push({
    keyVersion: vault.keyVersion,
    identityPublicKey: vault.identityPublicKey,
    rotatedAt: new Date(),
  });

  vault.keyVersion += 1;
  vault.identityPublicKey = identityPublicKey;
  vault.encryptedPrivateKey = encryptedPrivateKey;
  if (recoveryEncryptedPrivateKey) {
    vault.recoveryEncryptedPrivateKey = recoveryEncryptedPrivateKey;
  }
  if (recoveryVerifierHash) {
    vault.recoveryVerifierHash = recoveryVerifierHash;
  }
  vault.rotatedAt = new Date();

  await vault.save();
  return vault;
}

/**
 * Register an additional authorised device public key for a user.
 */
async function registerDeviceKey(userId, { deviceId, deviceName, publicKey }) {
  if (!deviceId || !isValidX25519PublicKey(publicKey)) {
    throw new AppError('Valid deviceId and X25519 publicKey are required.', 400);
  }

  const vault = await KeyVaultMetadata.findOne({ userId });
  if (!vault) {
    throw new AppError('Key vault not initialized.', 404);
  }

  const existingIdx = vault.devices.findIndex((d) => d.deviceId === deviceId);
  if (existingIdx >= 0) {
    vault.devices[existingIdx].publicKey = publicKey;
    vault.devices[existingIdx].deviceName = deviceName || vault.devices[existingIdx].deviceName;
    vault.devices[existingIdx].lastSeenAt = new Date();
    vault.devices[existingIdx].revokedAt = null;
  } else {
    vault.devices.push({
      deviceId: String(deviceId).slice(0, 128),
      deviceName: String(deviceName || 'Authorised Device').slice(0, 128),
      publicKey,
      registeredAt: new Date(),
      lastSeenAt: new Date(),
    });
  }

  await vault.save();
  return vault;
}

export {
  registerUserKeyVault,
  getUserKeyVault,
  getPublicIdentityKey,
  rotateUserKeyVault,
  registerDeviceKey,
};
