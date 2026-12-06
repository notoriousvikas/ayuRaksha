import {
  validateFileSignature,
  uploadEncryptedAsset,
} from '../security/file-security.service.js';

/**
 * Secure document upload wrapper.
 * Validates file signature & MIME type, then uploads to authenticated
 * Cloudinary storage (or local `.vault-storage/` fallback, never public static).
 */
async function uploadDocument(file, { folder = 'ayuraksha/private-records' } = {}) {
  if (!file?.buffer) {
    throw new TypeError('A Multer file with a buffer is required.');
  }

  const validation = validateFileSignature(file.buffer, file.mimetype);
  const uploadResult = await uploadEncryptedAsset(file.buffer, { folder });

  return {
    url: `/api/records/asset/${encodeURIComponent(uploadResult.assetId)}`,
    publicId: uploadResult.assetId,
    assetId: uploadResult.assetId,
    storage: uploadResult.storageProvider,
    ciphertextSha256: uploadResult.ciphertextSha256,
    isEncryptedEnvelope: validation.isEncryptedEnvelope,
    bytes: uploadResult.bytes,
  };
}

export default uploadDocument;
