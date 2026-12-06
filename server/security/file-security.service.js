import { randomUUID } from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import cloudinary from '../config/cloudinary.js';
import { sha256Hex, ENVELOPE_MAGIC } from './encryption.service.js';
import { AppError } from '../middleware/error.middleware.js';

/**
 * File Security Service
 *
 * - Validates file magic-byte signatures, MIME types, and sizes.
 * - Rejects executables/scripts and spoofed MIME types.
 * - Uploads ONLY ciphertext (or validated non-public assets) to Cloudinary using
 *   authenticated delivery (`type: 'authenticated'`, `resource_type: 'raw'`)
 *   and random opaque UUID asset IDs (never patient names, phones, or PII).
 * - Falls back to non-public `.vault-storage/` (never served statically).
 */

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MiB
const VAULT_STORAGE_DIR = path.join(process.cwd(), '.vault-storage');

const MAGIC_SIGNATURES = {
  'application/pdf': (buf) => buf.subarray(0, 5).equals(Buffer.from('%PDF-')),
  'image/png': (buf) =>
    buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/jpeg': (buf) =>
    buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff,
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': (buf) =>
    buf.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04])),
  'application/msword': (buf) =>
    buf.subarray(0, 4).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0])),
  'text/plain': (buf) => !buf.includes(0x00),
  'application/octet-stream': (buf) =>
    buf.length >= 34 && buf.subarray(0, 4).equals(ENVELOPE_MAGIC),
  'application/x-ayuraksha-encrypted': (buf) =>
    buf.length >= 34 && buf.subarray(0, 4).equals(ENVELOPE_MAGIC),
};

function hasExecutableSignature(buf) {
  if (!buf || buf.length < 2) return false;
  // Windows PE (MZ), ELF, Mach-O, Shebang
  if (buf[0] === 0x4d && buf[1] === 0x5a) return true;
  if (buf.length >= 4 && buf.subarray(0, 4).equals(Buffer.from([0x7f, 0x45, 0x4c, 0x46]))) return true;
  if (buf[0] === 0x23 && buf[1] === 0x21) return true;
  return false;
}

/**
 * Validate file buffer size, MIME type, and magic-byte signature.
 */
function validateFileSignature(buffer, mimetype, { allowEncryptedOnly = false } = {}) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new AppError('File buffer is empty or missing.', 400);
  }
  if (buffer.length > MAX_FILE_SIZE_BYTES) {
    throw new AppError('File exceeds maximum allowed size of 10 MB.', 400);
  }

  const isEncryptedEnvelope =
    buffer.length >= 34 && buffer.subarray(0, 4).equals(ENVELOPE_MAGIC);

  if (allowEncryptedOnly && !isEncryptedEnvelope) {
    throw new AppError(
      'Only client-side AES-256-GCM encrypted (AYU1) payloads are accepted for private medical records.',
      400
    );
  }

  if (!isEncryptedEnvelope && hasExecutableSignature(buffer)) {
    throw new AppError('Executable or script files are strictly prohibited.', 400);
  }

  const validator = MAGIC_SIGNATURES[mimetype];
  if (!validator) {
    throw new AppError(`Unsupported file MIME type: ${mimetype}`, 400);
  }

  if (!validator(buffer)) {
    throw new AppError(
      'File signature does not match declared MIME type (possible spoofed file).',
      400
    );
  }

  return { isEncryptedEnvelope, sha256: sha256Hex(buffer), bytes: buffer.length };
}

/**
 * Upload an encrypted medical document blob to Cloudinary using authenticated
 * delivery and an opaque random UUID asset ID. Falls back to `.vault-storage/`
 * if Cloudinary is not configured or unreachable.
 */
async function uploadEncryptedAsset(
  encryptedBuffer,
  { folder = 'ayuraksha/private-records' } = {}
) {
  if (!Buffer.isBuffer(encryptedBuffer) || encryptedBuffer.length === 0) {
    throw new AppError('Encrypted buffer is required.', 400);
  }

  const opaqueId = `${randomUUID()}.enc`;
  const ciphertextSha256 = sha256Hex(encryptedBuffer);

  const hasCloudinaryConfig =
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET &&
    process.env.NODE_ENV !== 'test';

  if (hasCloudinaryConfig) {
    const cloudinaryPromise = new Promise((resolve, reject) => {
      const upload = cloudinary.uploader.upload_stream(
        {
          folder,
          public_id: opaqueId,
          resource_type: 'raw',
          type: 'authenticated', // Never public URL!
          overwrite: false,
        },
        (error, result) => {
          if (error) return reject(error);
          resolve({
            assetId: result.public_id,
            storageProvider: 'cloudinary_authenticated',
            ciphertextSha256,
            bytes: result.bytes || encryptedBuffer.length,
          });
        }
      );
      upload.end(encryptedBuffer);
    });

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Cloudinary upload timeout (5s)')), 5000)
    );

    try {
      return await Promise.race([cloudinaryPromise, timeoutPromise]);
    } catch (err) {
      console.warn(
        `[FileSecurity] Cloudinary authenticated upload failed (${err.message}). Using local encrypted vault.`
      );
    }
  }

  // Secure local encrypted vault fallback (NOT exposed via express.static)
  if (!fs.existsSync(VAULT_STORAGE_DIR)) {
    fs.mkdirSync(VAULT_STORAGE_DIR, { recursive: true });
  }
  const safeName = path.basename(opaqueId);
  fs.writeFileSync(path.join(VAULT_STORAGE_DIR, safeName), encryptedBuffer);

  return {
    assetId: safeName,
    storageProvider: 'local_encrypted_vault',
    ciphertextSha256,
    bytes: encryptedBuffer.length,
  };
}

/**
 * Generate a short-lived signed Cloudinary URL for an authenticated asset,
 * or read the encrypted buffer from `.vault-storage/` for authorized streaming.
 */
function getSignedCloudinaryDownloadUrl(assetId, ttlSeconds = 60) {
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
  return cloudinary.utils.private_download_url(assetId, 'enc', {
    resource_type: 'raw',
    type: 'authenticated',
    expires_at: expiresAt,
  });
}

async function fetchEncryptedAssetBuffer(assetId, storageProvider) {
  if (storageProvider === 'local_encrypted_vault' || !storageProvider) {
    const safeName = path.basename(assetId);
    const fullPath = path.join(VAULT_STORAGE_DIR, safeName);
    if (!fs.existsSync(fullPath)) {
      throw new AppError('Encrypted asset not found in vault storage.', 404);
    }
    return fs.readFileSync(fullPath);
  }

  if (storageProvider === 'cloudinary_authenticated') {
    const signedUrl = getSignedCloudinaryDownloadUrl(assetId, 60);
    const resp = await fetch(signedUrl);
    if (!resp.ok) {
      throw new AppError('Failed to retrieve encrypted asset from Cloudinary.', 502);
    }
    const arr = await resp.arrayBuffer();
    return Buffer.from(arr);
  }

  throw new AppError('Unsupported storage provider.', 500);
}

async function deleteEncryptedAsset(assetId, storageProvider) {
  if (!assetId) return;

  if (storageProvider === 'local_encrypted_vault') {
    const safeName = path.basename(assetId);
    const fullPath = path.join(VAULT_STORAGE_DIR, safeName);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
    return;
  }

  if (storageProvider === 'cloudinary_authenticated') {
    try {
      await cloudinary.uploader.destroy(assetId, {
        resource_type: 'raw',
        type: 'authenticated',
      });
    } catch (err) {
      console.warn('[FileSecurity] Failed to delete Cloudinary asset:', err.message);
    }
  }
}

export {
  MAX_FILE_SIZE_BYTES,
  VAULT_STORAGE_DIR,
  validateFileSignature,
  uploadEncryptedAsset,
  getSignedCloudinaryDownloadUrl,
  fetchEncryptedAssetBuffer,
  deleteEncryptedAsset,
};
