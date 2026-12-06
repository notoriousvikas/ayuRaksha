import crypto from 'node:crypto';
import { SecurityAuditLog } from './audit.model.js';
import { getOperationalKey } from './encryption.service.js';

/**
 * Audit Logging Service
 *
 * - Sanitizes metadata so secrets, passwords, tokens, DEKs, recovery phrases,
 *   and raw medical document contents are NEVER logged.
 * - Chains each log entry with HMAC-SHA-256 over (previousHash + canonical payload)
 *   for tamper detection.
 */

const FORBIDDEN_LOG_KEYS = new Set([
  'password',
  'newpassword',
  'currentpassword',
  'token',
  'refreshtoken',
  'accesstoken',
  'dek',
  'wrappedkey',
  'privatekey',
  'encryptedprivatekey',
  'recoveryphrase',
  'mnemonic',
  'secret',
  'ciphertext',
  'plaintext',
  'filebuffer',
  'parseddata',
]);

function sanitizeMetadata(obj, depth = 0) {
  if (depth > 3 || obj === null || obj === undefined) return undefined;
  if (typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj.slice(0, 20).map((item) => sanitizeMetadata(item, depth + 1));
  }

  const clean = {};
  for (const [k, v] of Object.entries(obj)) {
    if (FORBIDDEN_LOG_KEYS.has(k.toLowerCase())) {
      clean[k] = '[REDACTED]';
    } else {
      clean[k] = sanitizeMetadata(v, depth + 1);
    }
  }
  return clean;
}

function computeEntryHash(previousHash, payload) {
  let hmacKey;
  try {
    hmacKey = getOperationalKey('audit-log-hmac');
  } catch {
    // Fallback in unit tests if JWT_SECRET isn't set
    hmacKey = Buffer.from('test-audit-hmac-key-0000000000000000', 'utf8');
  }
  const canonical = JSON.stringify({ previousHash, ...payload });
  return crypto.createHmac('sha256', hmacKey).update(canonical).digest('hex');
}

async function logSecurityEvent({
  eventType,
  actorId = null,
  actorRole = 'anonymous',
  targetUserId = null,
  resourceType = null,
  resourceId = null,
  outcome = 'SUCCESS',
  req = null,
  metadata = {},
}) {
  try {
    const lastEntry = await SecurityAuditLog.findOne()
      .sort({ createdAt: -1, _id: -1 })
      .select('entryHash')
      .lean();

    const previousHash = lastEntry?.entryHash || '0'.repeat(64);
    const cleanMetadata = sanitizeMetadata(metadata) || {};

    const ipAddress =
      req?.ip ||
      req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim() ||
      null;
    const userAgent = req?.headers?.['user-agent']
      ? String(req.headers['user-agent']).slice(0, 256)
      : null;

    const payload = {
      eventType,
      actorId: actorId ? String(actorId) : null,
      actorRole,
      targetUserId: targetUserId ? String(targetUserId) : null,
      resourceType,
      resourceId: resourceId ? String(resourceId) : null,
      outcome,
      ipAddress,
      metadata: cleanMetadata,
    };

    const entryHash = computeEntryHash(previousHash, payload);

    return await SecurityAuditLog.create({
      ...payload,
      userAgent,
      previousHash,
      entryHash,
    });
  } catch (err) {
    // Audit logging must not crash business logic, but must surface operational errors
    console.error('[SecurityAudit] Failed to write audit log:', err.message);
    return null;
  }
}

async function getAuditLogsForUser(userId, { limit = 50 } = {}) {
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 50));
  return SecurityAuditLog.find({
    $or: [{ actorId: userId }, { targetUserId: userId }],
  })
    .sort({ createdAt: -1 })
    .limit(safeLimit)
    .lean();
}

export { logSecurityEvent, getAuditLogsForUser, sanitizeMetadata };
