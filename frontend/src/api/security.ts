import api from './client';
import {
  generateDEK,
  encryptAES256GCM,
  packEncryptedBlob,
  unpackEncryptedBlob,
  decryptAES256GCM,
  wrapDEKForPublicKey,
  unwrapDEKWithPrivateKey,
} from '../security/crypto';

export const securityApi = {
  initKeyVault: async (payload: {
    identityPublicKey: string;
    encryptedPrivateKey: Record<string, any>;
    recoveryEncryptedPrivateKey?: Record<string, any>;
    recoveryVerifierHash?: string;
    deviceId?: string;
    deviceName?: string;
  }) => {
    const res = await api.post('/security/keys/vault', payload);
    return res.data;
  },

  getKeyVault: async () => {
    const res = await api.get('/security/keys/vault');
    return res.data;
  },

  rotateKeyVault: async (payload: {
    identityPublicKey: string;
    encryptedPrivateKey: Record<string, any>;
    recoveryEncryptedPrivateKey?: Record<string, any>;
    recoveryVerifierHash?: string;
  }) => {
    const res = await api.post('/security/keys/rotate', payload);
    return res.data;
  },

  getPublicKey: async (userId: string) => {
    const res = await api.get(`/security/keys/public/${userId}`);
    return res.data;
  },

  uploadEncryptedRecord: async (
    file: File,
    metadata: { title: string; category: string },
    ownerPublicKey: string,
    keyVersion = 1
  ) => {
    const plainBytes = new Uint8Array(await file.arrayBuffer());
    const dek = generateDEK();
    const encrypted = await encryptAES256GCM(plainBytes, dek);
    const ayuBlob = packEncryptedBlob(encrypted);
    const wrappedOwnerKey = await wrapDEKForPublicKey(dek, ownerPublicKey);

    const formData = new FormData();
    formData.append(
      'file',
      new Blob([ayuBlob as BlobPart], { type: 'application/x-ayuraksha-encrypted' }),
      'encrypted.enc'
    );
    formData.append('title', metadata.title);
    formData.append('category', metadata.category);
    formData.append(
      'wrappedOwnerKey',
      JSON.stringify({ ...wrappedOwnerKey, keyVersion })
    );
    formData.append(
      'encryptionMetadata',
      JSON.stringify({
        keyVersion,
        originalMimeType: file.type || 'application/octet-stream',
        originalSize: file.size,
      })
    );

    const res = await api.post('/records/encrypted', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  downloadAndDecryptRecord: async (
    recordId: string,
    myPrivateKey: string,
    myPublicKey: string
  ): Promise<{ bytes: Uint8Array; mimeType: string }> => {
    const res = await api.get(`/records/${recordId}/download`, {
      responseType: 'arraybuffer',
    });

    const wrappedHeader = res.headers['x-wrapped-key'];
    if (!wrappedHeader) {
      throw new Error('Missing wrapped decryption key from server response.');
    }

    const b64 = wrappedHeader.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const wrappedKey = JSON.parse(atob(b64 + pad));

    const dek = await unwrapDEKWithPrivateKey(wrappedKey, myPrivateKey, myPublicKey);
    const envelope = unpackEncryptedBlob(new Uint8Array(res.data));
    const plainBytes = await decryptAES256GCM(envelope, dek);
    const mimeType = res.headers['x-original-mime-type'] || 'application/octet-stream';

    return { bytes: plainBytes, mimeType };
  },

  requestDoctorConsent: async (payload: {
    patientId: string;
    recordIds?: string[];
    reason?: string;
    durationMinutes?: number;
  }) => {
    const res = await api.post('/consent/request', payload);
    return res.data;
  },

  getMyConsentGrants: async () => {
    const res = await api.get('/consent/my-grants');
    return res.data;
  },

  getDoctorConsentGrants: async () => {
    const res = await api.get('/consent/doctor-grants');
    return res.data;
  },

  approveConsent: async (
    consentId: string,
    payload: {
      approvedRecordIds: string[];
      wrappedKeys: Array<Record<string, any>>;
      durationMinutes?: number;
    }
  ) => {
    const res = await api.post(`/consent/${consentId}/approve`, payload);
    return res.data;
  },

  rejectConsent: async (consentId: string) => {
    const res = await api.post(`/consent/${consentId}/reject`);
    return res.data;
  },

  revokeConsent: async (consentId: string, reason?: string) => {
    const res = await api.post(`/consent/${consentId}/revoke`, { reason });
    return res.data;
  },

  getMyAuditLogs: async (limit = 50) => {
    const res = await api.get(`/audit/my-logs?limit=${limit}`);
    return res.data;
  },
};
