import crypto from 'node:crypto';
import {
  derivePurposeKey,
  encryptAES256GCM,
  decryptAES256GCM,
} from './encryption.service.js';

/**
 * MediVault–AyuRaksha X25519 Key Exchange Service
 *
 * Uses Curve25519 (X25519) ECDH + HKDF-SHA-256 + AES-256-GCM to establish
 * forward-secure wrapped Data Encryption Keys (DEKs) between authorised devices
 * (e.g., Patient device -> Authorised Doctor device).
 *
 * Raw 32-byte X25519 public/private keys are encoded as base64url strings for
 * interoperability with browser @noble/curves/ed25519 (x25519) and WebCrypto.
 */

// Standard ASN.1 SPKI & PKCS8 DER prefixes for raw 32-byte X25519 keys
const X25519_SPKI_PREFIX = Buffer.from('302a300506032b656e032100', 'hex');
const X25519_PKCS8_PREFIX = Buffer.from('302e020100300506032b656e04220420', 'hex');

function rawPublicKeyToKeyObject(rawPublicKeyB64Url) {
  const raw = Buffer.from(rawPublicKeyB64Url, 'base64url');
  if (raw.length !== 32) {
    throw new Error('Invalid X25519 public key: expected 32 bytes.');
  }
  const der = Buffer.concat([X25519_SPKI_PREFIX, raw]);
  return crypto.createPublicKey({ key: der, format: 'der', type: 'spki' });
}

function rawPrivateKeyToKeyObject(rawPrivateKeyB64Url) {
  const raw = Buffer.from(rawPrivateKeyB64Url, 'base64url');
  if (raw.length !== 32) {
    throw new Error('Invalid X25519 private key: expected 32 bytes.');
  }
  const der = Buffer.concat([X25519_PKCS8_PREFIX, raw]);
  return crypto.createPrivateKey({ key: der, format: 'der', type: 'pkcs8' });
}

/**
 * Generate an X25519 key pair returning raw 32-byte keys in base64url format.
 * @returns {{ publicKey: string, privateKey: string }}
 */
function generateX25519KeyPair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('x25519');
  const spki = publicKey.export({ format: 'der', type: 'spki' });
  const pkcs8 = privateKey.export({ format: 'der', type: 'pkcs8' });

  const rawPub = spki.subarray(X25519_SPKI_PREFIX.length);
  const rawPriv = pkcs8.subarray(X25519_PKCS8_PREFIX.length);

  return {
    publicKey: rawPub.toString('base64url'),
    privateKey: rawPriv.toString('base64url'),
  };
}

/**
 * Compute X25519 ECDH shared secret from raw base64url keys.
 * @param {string} myPrivateKeyB64Url
 * @param {string} theirPublicKeyB64Url
 * @returns {Buffer} 32-byte shared secret
 */
function computeSharedSecret(myPrivateKeyB64Url, theirPublicKeyB64Url) {
  const privObj = rawPrivateKeyToKeyObject(myPrivateKeyB64Url);
  const pubObj = rawPublicKeyToKeyObject(theirPublicKeyB64Url);
  return crypto.diffieHellman({
    privateKey: privObj,
    publicKey: pubObj,
  });
}

/**
 * Wrap a 32-byte DEK for a recipient's X25519 public key using an ephemeral
 * X25519 keypair + HKDF-SHA-256 + AES-256-GCM.
 *
 * @param {Buffer} dekBuffer 32-byte DEK
 * @param {string} recipientPublicKeyB64Url Recipient's 32-byte X25519 public key (base64url)
 * @param {string} [contextInfo] Domain separation context
 */
function wrapDEKForPublicKey(
  dekBuffer,
  recipientPublicKeyB64Url,
  contextInfo = 'ayuraksha:dek-wrap:v1'
) {
  if (!Buffer.isBuffer(dekBuffer) || dekBuffer.length !== 32) {
    throw new Error('wrapDEKForPublicKey: DEK must be a 32-byte Buffer.');
  }

  const ephemeral = generateX25519KeyPair();
  const sharedSecret = computeSharedSecret(ephemeral.privateKey, recipientPublicKeyB64Url);

  // Derive a single-use wrapping key bound to both ephemeral & recipient public keys
  const salt = Buffer.concat([
    Buffer.from(ephemeral.publicKey, 'base64url'),
    Buffer.from(recipientPublicKeyB64Url, 'base64url'),
  ]);
  const wrappingKey = derivePurposeKey(sharedSecret, salt, contextInfo, 32);

  const encrypted = encryptAES256GCM(dekBuffer, wrappingKey, contextInfo);

  return {
    ephemeralPublicKey: ephemeral.publicKey,
    wrappedKey: encrypted.ciphertext.toString('base64url'),
    iv: encrypted.iv.toString('base64url'),
    authTag: encrypted.authTag.toString('base64url'),
    algorithm: 'X25519-HKDF-SHA256-AES256GCM',
  };
}

/**
 * Unwrap a DEK wrapped with wrapDEKForPublicKey using the recipient's X25519 private key.
 *
 * @param {{ ephemeralPublicKey: string, wrappedKey: string, iv: string, authTag: string }} wrappedPayload
 * @param {string} recipientPrivateKeyB64Url
 * @param {string} recipientPublicKeyB64Url
 * @param {string} [contextInfo]
 * @returns {Buffer} 32-byte unwrapped DEK
 */
function unwrapDEKWithPrivateKey(
  wrappedPayload,
  recipientPrivateKeyB64Url,
  recipientPublicKeyB64Url,
  contextInfo = 'ayuraksha:dek-wrap:v1'
) {
  const { ephemeralPublicKey, wrappedKey, iv, authTag } = wrappedPayload;
  const sharedSecret = computeSharedSecret(recipientPrivateKeyB64Url, ephemeralPublicKey);

  const salt = Buffer.concat([
    Buffer.from(ephemeralPublicKey, 'base64url'),
    Buffer.from(recipientPublicKeyB64Url, 'base64url'),
  ]);
  const wrappingKey = derivePurposeKey(sharedSecret, salt, contextInfo, 32);

  return decryptAES256GCM(
    {
      ciphertext: Buffer.from(wrappedKey, 'base64url'),
      iv: Buffer.from(iv, 'base64url'),
      authTag: Buffer.from(authTag, 'base64url'),
    },
    wrappingKey,
    contextInfo
  );
}

/**
 * Validate that a string is a valid 32-byte base64url-encoded X25519 public key.
 */
function isValidX25519PublicKey(keyB64Url) {
  if (typeof keyB64Url !== 'string' || !keyB64Url) return false;
  try {
    const buf = Buffer.from(keyB64Url, 'base64url');
    return buf.length === 32;
  } catch {
    return false;
  }
}

export {
  generateX25519KeyPair,
  computeSharedSecret,
  wrapDEKForPublicKey,
  unwrapDEKWithPrivateKey,
  isValidX25519PublicKey,
};
