import mongoose from 'mongoose';

/**
 * SecurityAuditLog (Append-Only, Tamper-Evident)
 *
 * Records security-relevant events across MediVault–AyuRaksha without ever
 * storing medical document contents, passwords, tokens, encryption keys,
 * or recovery phrases.
 */

const securityAuditLogSchema = new mongoose.Schema(
  {
    eventType: {
      type: String,
      required: true,
      index: true,
      enum: [
        'LOGIN_SUCCESS',
        'LOGIN_FAILURE',
        'LOGOUT',
        'TOKEN_REFRESH',
        'SESSION_REVOKED',
        'PASSWORD_CHANGED',
        'KEY_VAULT_INITIALIZED',
        'KEY_ROTATED',
        'DEVICE_KEY_REGISTERED',
        'DOCUMENT_UPLOADED',
        'DOCUMENT_DOWNLOADED',
        'DOCUMENT_DELETED',
        'CONSENT_REQUESTED',
        'CONSENT_APPROVED',
        'CONSENT_REJECTED',
        'CONSENT_REVOKED',
        'CONSENT_ACCESSED',
        'EMERGENCY_ACCESS',
        'EMERGENCY_OVERRIDE',
        'ADMIN_ACTION',
        'UNAUTHORIZED_ACCESS',
      ],
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    actorRole: { type: String, default: 'anonymous' },
    targetUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    resourceType: { type: String, default: null },
    resourceId: { type: String, default: null, index: true },
    outcome: {
      type: String,
      enum: ['SUCCESS', 'DENIED', 'FAILURE'],
      default: 'SUCCESS',
      index: true,
    },
    ipAddress: { type: String, default: null },
    userAgent: { type: String, default: null },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    previousHash: { type: String, required: true },
    entryHash: { type: String, required: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

// Prevent modification or deletion of audit logs
function blockAuditMutation() {
  throw new Error('SecurityAuditLog is append-only and cannot be modified or deleted.');
}

securityAuditLogSchema.pre('updateOne', blockAuditMutation);
securityAuditLogSchema.pre('updateMany', blockAuditMutation);
securityAuditLogSchema.pre('findOneAndUpdate', blockAuditMutation);
securityAuditLogSchema.pre('deleteOne', blockAuditMutation);
securityAuditLogSchema.pre('deleteMany', blockAuditMutation);
securityAuditLogSchema.pre('findOneAndDelete', blockAuditMutation);

const SecurityAuditLog =
  mongoose.models.SecurityAuditLog ||
  mongoose.model('SecurityAuditLog', securityAuditLogSchema);

export { SecurityAuditLog };
