import { x25519 } from '@noble/curves/ed25519.js';
import { argon2id } from '@noble/hashes/argon2.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';

/**
 * MediVault–AyuRaksha Client-Side Zero-Knowledge Cryptography
 *
 * - AES-256-GCM (WebCrypto SubtleCrypto) for file & DEK encryption
 * - X25519 (@noble/curves) for key wrapping / doctor-patient key exchange
 * - HKDF-SHA-256 (@noble/hashes) for purpose-specific wrapping keys
 * - Argon2id (@noble/hashes) for passphrase & recovery phrase key derivation
 * - SHA-256 (@noble/hashes) for integrity verification
 *
 * Plaintext DEKs, private keys, and recovery phrases NEVER leave the browser.
 */

const ENVELOPE_MAGIC = new Uint8Array([0x41, 0x59, 0x55, 0x31]); // "AYU1"
const ENVELOPE_VERSION = 1;
const NONCE_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

export function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64Url(b64url: string): Uint8Array {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const binary = atob(b64 + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function randomBytes(length: number): Uint8Array {
  const out = new Uint8Array(length);
  crypto.getRandomValues(out);
  return out;
}

export function generateDEK(): Uint8Array {
  return randomBytes(32);
}

export function generateX25519KeyPair(): { publicKey: string; privateKey: string } {
  const priv = x25519.utils.randomSecretKey();
  const pub = x25519.getPublicKey(priv);
  return {
    publicKey: toBase64Url(pub),
    privateKey: toBase64Url(priv),
  };
}

export function sha256Hex(data: Uint8Array | string): string {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  return toHex(sha256(bytes));
}

export function deriveKEKArgon2id(
  passphrase: string,
  salt: Uint8Array,
  params = { m: 65536, t: 3, p: 1 }
): Uint8Array {
  return argon2id(new TextEncoder().encode(passphrase), salt, {
    t: params.t,
    m: params.m,
    p: params.p,
    dkLen: 32,
  });
}

async function importAesGcmKey(keyBytes: Uint8Array, usages: KeyUsage[]): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    keyBytes.buffer.slice(keyBytes.byteOffset, keyBytes.byteOffset + keyBytes.byteLength) as ArrayBuffer,
    { name: 'AES-GCM', length: 256 },
    false,
    usages
  );
}

export async function encryptAES256GCM(
  plaintext: Uint8Array,
  keyBytes: Uint8Array,
  aad?: string
): Promise<{
  ciphertext: Uint8Array;
  iv: Uint8Array;
  authTag: Uint8Array;
  ciphertextSha256: string;
}> {
  const iv = randomBytes(NONCE_LENGTH);
  const cryptoKey = await importAesGcmKey(keyBytes, ['encrypt']);
  const params: AesGcmParams = {
    name: 'AES-GCM',
    iv: iv as BufferSource,
    tagLength: AUTH_TAG_LENGTH * 8,
  };
  if (aad) {
    params.additionalData = new TextEncoder().encode(aad);
  }

  const sealed = new Uint8Array(
    await crypto.subtle.encrypt(params, cryptoKey, plaintext as BufferSource)
  );
  const ciphertext = sealed.slice(0, sealed.length - AUTH_TAG_LENGTH);
  const authTag = sealed.slice(sealed.length - AUTH_TAG_LENGTH);

  return {
    ciphertext,
    iv,
    authTag,
    ciphertextSha256: sha256Hex(ciphertext),
  };
}

export async function decryptAES256GCM(
  payload: { ciphertext: Uint8Array; iv: Uint8Array; authTag: Uint8Array },
  keyBytes: Uint8Array,
  aad?: string
): Promise<Uint8Array> {
  const combined = new Uint8Array(payload.ciphertext.length + payload.authTag.length);
  combined.set(payload.ciphertext, 0);
  combined.set(payload.authTag, payload.ciphertext.length);

  const cryptoKey = await importAesGcmKey(keyBytes, ['decrypt']);
  const params: AesGcmParams = {
    name: 'AES-GCM',
    iv: payload.iv as BufferSource,
    tagLength: AUTH_TAG_LENGTH * 8,
  };
  if (aad) {
    params.additionalData = new TextEncoder().encode(aad);
  }

  const plain = await crypto.subtle.decrypt(params, cryptoKey, combined as BufferSource);
  return new Uint8Array(plain);
}

export function packEncryptedBlob(payload: {
  iv: Uint8Array;
  authTag: Uint8Array;
  ciphertext: Uint8Array;
}): Uint8Array {
  const out = new Uint8Array(
    ENVELOPE_MAGIC.length + 1 + NONCE_LENGTH + AUTH_TAG_LENGTH + payload.ciphertext.length
  );
  let offset = 0;
  out.set(ENVELOPE_MAGIC, offset);
  offset += ENVELOPE_MAGIC.length;
  out[offset++] = ENVELOPE_VERSION;
  out.set(payload.iv, offset);
  offset += NONCE_LENGTH;
  out.set(payload.authTag, offset);
  offset += AUTH_TAG_LENGTH;
  out.set(payload.ciphertext, offset);
  return out;
}

export function unpackEncryptedBlob(blob: Uint8Array): {
  version: number;
  iv: Uint8Array;
  authTag: Uint8Array;
  ciphertext: Uint8Array;
} {
  if (blob.length < 34) {
    throw new Error('Encrypted blob too short.');
  }
  for (let i = 0; i < 4; i++) {
    if (blob[i] !== ENVELOPE_MAGIC[i]) {
      throw new Error('Invalid AYU1 encrypted envelope magic.');
    }
  }
  const version = blob[4];
  const iv = blob.slice(5, 17);
  const authTag = blob.slice(17, 33);
  const ciphertext = blob.slice(33);
  return { version, iv, authTag, ciphertext };
}

export async function wrapDEKForPublicKey(
  dekBytes: Uint8Array,
  recipientPublicKeyB64Url: string,
  contextInfo = 'ayuraksha:dek-wrap:v1'
) {
  const ephemeral = generateX25519KeyPair();
  const shared = x25519.getSharedSecret(
    fromBase64Url(ephemeral.privateKey),
    fromBase64Url(recipientPublicKeyB64Url)
  );
  const salt = new Uint8Array(64);
  salt.set(fromBase64Url(ephemeral.publicKey), 0);
  salt.set(fromBase64Url(recipientPublicKeyB64Url), 32);

  const wrappingKey = hkdf(sha256, shared, salt, new TextEncoder().encode(contextInfo), 32);
  const encrypted = await encryptAES256GCM(dekBytes, wrappingKey, contextInfo);

  return {
    ephemeralPublicKey: ephemeral.publicKey,
    wrappedKey: toBase64Url(encrypted.ciphertext),
    iv: toBase64Url(encrypted.iv),
    authTag: toBase64Url(encrypted.authTag),
    algorithm: 'X25519-HKDF-SHA256-AES256GCM',
  };
}

export async function unwrapDEKWithPrivateKey(
  wrappedPayload: {
    ephemeralPublicKey: string;
    wrappedKey: string;
    iv: string;
    authTag: string;
  },
  recipientPrivateKeyB64Url: string,
  recipientPublicKeyB64Url: string,
  contextInfo = 'ayuraksha:dek-wrap:v1'
): Promise<Uint8Array> {
  const shared = x25519.getSharedSecret(
    fromBase64Url(recipientPrivateKeyB64Url),
    fromBase64Url(wrappedPayload.ephemeralPublicKey)
  );
  const salt = new Uint8Array(64);
  salt.set(fromBase64Url(wrappedPayload.ephemeralPublicKey), 0);
  salt.set(fromBase64Url(recipientPublicKeyB64Url), 32);

  const wrappingKey = hkdf(sha256, shared, salt, new TextEncoder().encode(contextInfo), 32);

  return decryptAES256GCM(
    {
      ciphertext: fromBase64Url(wrappedPayload.wrappedKey),
      iv: fromBase64Url(wrappedPayload.iv),
      authTag: fromBase64Url(wrappedPayload.authTag),
    },
    wrappingKey,
    contextInfo
  );
}

export async function wrapPrivateKeyWithPassphrase(
  privateKeyB64Url: string,
  passphrase: string
) {
  const salt = randomBytes(16);
  const kdfParams = { memoryCost: 65536, timeCost: 3, parallelism: 1 };
  const kek = deriveKEKArgon2id(passphrase, salt, {
    m: kdfParams.memoryCost,
    t: kdfParams.timeCost,
    p: kdfParams.parallelism,
  });
  const encrypted = await encryptAES256GCM(
    fromBase64Url(privateKeyB64Url),
    kek,
    'ayuraksha:private-key-wrap:v1'
  );
  return {
    ciphertext: toBase64Url(encrypted.ciphertext),
    iv: toBase64Url(encrypted.iv),
    authTag: toBase64Url(encrypted.authTag),
    salt: toBase64Url(salt),
    kdf: 'argon2id',
    kdfParams,
  };
}

export async function unwrapPrivateKeyWithPassphrase(
  envelope: {
    ciphertext: string;
    iv: string;
    authTag: string;
    salt: string;
    kdfParams?: { memoryCost: number; timeCost: number; parallelism: number };
  },
  passphrase: string
): Promise<string> {
  const params = envelope.kdfParams || { memoryCost: 65536, timeCost: 3, parallelism: 1 };
  const kek = deriveKEKArgon2id(passphrase, fromBase64Url(envelope.salt), {
    m: params.memoryCost,
    t: params.timeCost,
    p: params.parallelism,
  });
  const plainPriv = await decryptAES256GCM(
    {
      ciphertext: fromBase64Url(envelope.ciphertext),
      iv: fromBase64Url(envelope.iv),
      authTag: fromBase64Url(envelope.authTag),
    },
    kek,
    'ayuraksha:private-key-wrap:v1'
  );
  return toBase64Url(plainPriv);
}

/**
 * Generate a 128-bit CSPRNG recovery secret formatted as 8 dash-separated
 * 4-hex-char groups (never transmitted to the backend).
 */
export function generateRecoverySecret(): string {
  const bytes = randomBytes(16);
  const hex = toHex(bytes);
  return hex.match(/.{1,4}/g)!.join('-').toUpperCase();
}
