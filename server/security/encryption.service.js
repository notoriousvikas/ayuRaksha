import crypto from 'node:crypto';

/**
 * MediVault–AyuRaksha Core Encryption Service
 *
 * Cryptographic choices:
 * - AES-256-GCM: Authenticated Encryption with Associated Data (AEAD), providing
 *   confidentiality and integrity/authenticity in a single primitive.
 * - 96-bit (12-byte) random nonces: NIST SP 800-38D recommended IV size for GCM.
 *   Each encryption operation generates a fresh CSPRNG nonce; nonces are never reused.
 * - HKDF-SHA-256: RFC 5869 key derivation for purpose-specific operational subkeys
 *   (e.g., audit-chain HMAC, token hashing) — NEVER used to derive a master key for
 *   patient E2EE medical documents.
 * - SHA-256: Integrity verification of ciphertext blobs and canonical payloads.
 */

const AES_ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH_BYTES = 32; // 256 bits
const NONCE_LENGTH_BYTES = 12; // 96 bits (NIST SP 800-38D)
const AUTH_TAG_LENGTH_BYTES = 16; // 128 bits
const ENVELOPE_MAGIC = Buffer.from('AYU1', 'ascii'); // 4-byte magic header
const ENVELOPE_VERSION = 1;

/**
 * Generate a cryptographically secure random 256-bit Data Encryption Key (DEK).
 * @returns {Buffer} 32-byte key
 */
function generateDEK() {
  return crypto.randomBytes(KEY_LENGTH_BYTES);
}

/**
 * Generate a cryptographically secure random 96-bit AES-GCM nonce/IV.
 * @returns {Buffer} 12-byte nonce
 */
function generateNonce() {
  return crypto.randomBytes(NONCE_LENGTH_BYTES);
}

/**
 * Compute SHA-256 hex digest for integrity verification.
 * @param {Buffer|string} data
 * @returns {string} 64-char hex digest
 */
function sha256Hex(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

/**
 * Derive a purpose-specific 256-bit key using HKDF-SHA-256.
 * @param {Buffer|string} ikm Input keying material
 * @param {Buffer|string} salt Salt (use random salt or domain-specific fixed salt)
 * @param {string} info Purpose/context string (e.g., "ayuraksha:audit:v1")
 * @param {number} length Output length in bytes (default 32)
 * @returns {Buffer}
 */
function derivePurposeKey(ikm, salt, info, length = KEY_LENGTH_BYTES) {
  const ikmBuf = Buffer.isBuffer(ikm) ? ikm : Buffer.from(ikm, 'utf8');
  const saltBuf = Buffer.isBuffer(salt) ? salt : Buffer.from(salt || '', 'utf8');
  const infoBuf = Buffer.from(info, 'utf8');
  return Buffer.from(crypto.hkdfSync('sha256', ikmBuf, saltBuf, infoBuf, length));
}

/**
 * Encrypt plaintext buffer with AES-256-GCM.
 * Generates a fresh 96-bit nonce on every call.
 *
 * @param {Buffer|string} plaintext
 * @param {Buffer} key 32-byte AES-256 key
 * @param {Buffer|string} [aad] Optional Additional Authenticated Data
 * @returns {{ ciphertext: Buffer, iv: Buffer, authTag: Buffer, algorithm: string, ciphertextSha256: string }}
 */
function encryptAES256GCM(plaintext, key, aad = undefined) {
  if (!Buffer.isBuffer(key) || key.length !== KEY_LENGTH_BYTES) {
    throw new Error('Invalid AES-256-GCM key: expected 32-byte Buffer.');
  }

  const plaintextBuf = Buffer.isBuffer(plaintext)
    ? plaintext
    : Buffer.from(String(plaintext), 'utf8');
  const iv = generateNonce();

  const cipher = crypto.createCipheriv(AES_ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH_BYTES,
  });

  if (aad !== undefined && aad !== null) {
    const aadBuf = Buffer.isBuffer(aad) ? aad : Buffer.from(String(aad), 'utf8');
    cipher.setAAD(aadBuf);
  }

  const ciphertext = Buffer.concat([cipher.update(plaintextBuf), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertext,
    iv,
    authTag,
    algorithm: AES_ALGORITHM,
    ciphertextSha256: sha256Hex(ciphertext),
  };
}

/**
 * Decrypt ciphertext with AES-256-GCM and verify authentication tag.
 * Throws if ciphertext, IV, authTag, AAD, or key is tampered or incorrect.
 *
 * @param {{ ciphertext: Buffer, iv: Buffer, authTag: Buffer }} payload
 * @param {Buffer} key 32-byte AES-256 key
 * @param {Buffer|string} [aad] Optional Additional Authenticated Data
 * @returns {Buffer} Decrypted plaintext buffer
 */
function decryptAES256GCM({ ciphertext, iv, authTag }, key, aad = undefined) {
  if (!Buffer.isBuffer(key) || key.length !== KEY_LENGTH_BYTES) {
    throw new Error('Invalid AES-256-GCM key: expected 32-byte Buffer.');
  }
  if (!Buffer.isBuffer(iv) || iv.length !== NONCE_LENGTH_BYTES) {
    throw new Error('Invalid AES-256-GCM IV: expected 12-byte Buffer.');
  }
  if (!Buffer.isBuffer(authTag) || authTag.length !== AUTH_TAG_LENGTH_BYTES) {
    throw new Error('Invalid AES-256-GCM authTag: expected 16-byte Buffer.');
  }
  if (!Buffer.isBuffer(ciphertext)) {
    throw new Error('Invalid AES-256-GCM ciphertext: expected Buffer.');
  }

  const decipher = crypto.createDecipheriv(AES_ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH_BYTES,
  });

  if (aad !== undefined && aad !== null) {
    const aadBuf = Buffer.isBuffer(aad) ? aad : Buffer.from(String(aad), 'utf8');
    decipher.setAAD(aadBuf);
  }

  decipher.setAuthTag(authTag);

  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

/**
 * Pack an encrypted payload into a self-describing binary envelope:
 * [4B Magic "AYU1"][1B Version][12B IV][16B AuthTag][...Ciphertext]
 *
 * Used for storing encrypted medical documents on Cloudinary/vault storage
 * without exposing plaintext filenames, extensions, or headers.
 */
function packEncryptedBlob({ iv, authTag, ciphertext, version = ENVELOPE_VERSION }) {
  if (!Buffer.isBuffer(iv) || iv.length !== NONCE_LENGTH_BYTES) {
    throw new Error('packEncryptedBlob: invalid IV length.');
  }
  if (!Buffer.isBuffer(authTag) || authTag.length !== AUTH_TAG_LENGTH_BYTES) {
    throw new Error('packEncryptedBlob: invalid authTag length.');
  }
  if (!Buffer.isBuffer(ciphertext) || ciphertext.length === 0) {
    throw new Error('packEncryptedBlob: ciphertext must be a non-empty Buffer.');
  }

  const versionBuf = Buffer.from([version & 0xff]);
  return Buffer.concat([ENVELOPE_MAGIC, versionBuf, iv, authTag, ciphertext]);
}

/**
 * Unpack a binary AYU1 encrypted envelope back into { version, iv, authTag, ciphertext }.
 */
function unpackEncryptedBlob(blob) {
  const minLength = ENVELOPE_MAGIC.length + 1 + NONCE_LENGTH_BYTES + AUTH_TAG_LENGTH_BYTES + 1;
  if (!Buffer.isBuffer(blob) || blob.length < minLength) {
    throw new Error('Invalid encrypted blob: buffer too short.');
  }

  const magic = blob.subarray(0, 4);
  if (!magic.equals(ENVELOPE_MAGIC)) {
    throw new Error('Invalid encrypted blob: unrecognized envelope magic.');
  }

  const version = blob[4];
  if (version !== ENVELOPE_VERSION) {
    throw new Error(`Unsupported encrypted blob version: ${version}`);
  }

  const ivStart = 5;
  const tagStart = ivStart + NONCE_LENGTH_BYTES;
  const ctStart = tagStart + AUTH_TAG_LENGTH_BYTES;

  return {
    version,
    iv: blob.subarray(ivStart, tagStart),
    authTag: blob.subarray(tagStart, ctStart),
    ciphertext: blob.subarray(ctStart),
  };
}

/**
 * Derive a server-side operational key for non-E2EE operational tasks ONLY
 * (e.g., HMAC signing of audit log chain entries or opaque token hashing).
 *
 * IMPORTANT: This key is NEVER used to encrypt or decrypt patient E2EE medical
 * documents. It cannot bypass client-side zero-knowledge encryption.
 *
 * @param {string} purpose Purpose domain string
 * @returns {Buffer} 32-byte derived key
 */
function getOperationalKey(purpose) {
  const rootSecret =
    process.env.APP_OPERATIONAL_SECRET ||
    process.env.JWT_SECRET;

  if (!rootSecret) {
    throw new Error('APP_OPERATIONAL_SECRET (or JWT_SECRET) is not configured.');
  }

  return derivePurposeKey(
    rootSecret,
    'ayuraksha-operational-salt-v1',
    `ayuraksha:operational:${purpose}`
  );
}

export {
  AES_ALGORITHM,
  KEY_LENGTH_BYTES,
  NONCE_LENGTH_BYTES,
  AUTH_TAG_LENGTH_BYTES,
  ENVELOPE_MAGIC,
  ENVELOPE_VERSION,
  generateDEK,
  generateNonce,
  sha256Hex,
  derivePurposeKey,
  encryptAES256GCM,
  decryptAES256GCM,
  packEncryptedBlob,
  unpackEncryptedBlob,
  getOperationalKey,
};
