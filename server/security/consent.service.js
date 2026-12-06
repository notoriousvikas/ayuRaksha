import { ConsentGrant } from './consent.model.js';
import { User } from '../modules/users/user.model.js';
import { Record } from '../modules/records/record.model.js';
import { logSecurityEvent } from './audit.service.js';
import { AppError } from '../middleware/error.middleware.js';

/**
 * Consent Service
 *
 * Enforces strict patient-controlled, time-limited, revocable access to
 * encrypted medical documents. Never exposes a patient's master key.
 */

async function requestDoctorAccess({ doctorId, patientId, recordIds = [], reason = '', durationMinutes = 60, req = null }) {
  const [doctor, patient] = await Promise.all([
    User.findById(doctorId).select('role isVerified verificationStatus').lean(),
    User.findById(patientId).select('role').lean(),
  ]);

  if (!doctor || doctor.role !== 'doctor') {
    throw new AppError('Only doctor accounts can request medical record access.', 403);
  }
  if (!doctor.isVerified || doctor.verificationStatus !== 'verified') {
    throw new AppError('Doctor account must be verified before requesting patient records.', 403);
  }
  if (!patient || patient.role !== 'patient') {
    throw new AppError('Target patient not found.', 404);
  }

  const grant = await ConsentGrant.create({
    patientId,
    doctorId,
    status: 'pending',
    reason: String(reason || '').slice(0, 500),
    requestedRecordIds: Array.isArray(recordIds) ? recordIds : [],
    durationMinutes: Math.min(43200, Math.max(5, Number(durationMinutes) || 60)),
  });

  await logSecurityEvent({
    eventType: 'CONSENT_REQUESTED',
    actorId: doctorId,
    actorRole: 'doctor',
    targetUserId: patientId,
    resourceType: 'consent_grant',
    resourceId: grant._id,
    outcome: 'SUCCESS',
    req,
    metadata: { requestedRecordCount: grant.requestedRecordIds.length },
  });

  return grant;
}

async function approveConsentRequest({
  consentId,
  patientId,
  approvedRecordIds = [],
  wrappedKeys = [],
  durationMinutes,
  req = null,
}) {
  const grant = await ConsentGrant.findById(consentId);
  if (!grant) {
    throw new AppError('Consent request not found.', 404);
  }
  if (grant.patientId.toString() !== patientId) {
    throw new AppError('Forbidden: Only the patient can approve this consent request.', 403);
  }
  if (grant.status !== 'pending') {
    throw new AppError(`Consent request is already ${grant.status}.`, 400);
  }

  // Verify all approved records actually belong to this patient
  if (approvedRecordIds.length > 0) {
    const ownedCount = await Record.countDocuments({
      _id: { $in: approvedRecordIds },
      userId: patientId,
    });
    if (ownedCount !== approvedRecordIds.length) {
      throw new AppError('Forbidden: One or more selected records do not belong to you.', 403);
    }
  }

  const effectiveDuration = Math.min(
    43200,
    Math.max(5, Number(durationMinutes || grant.durationMinutes) || 60)
  );
  const now = new Date();
  const expiresAt = new Date(now.getTime() + effectiveDuration * 60 * 1000);

  grant.status = 'approved';
  grant.approvedRecordIds = approvedRecordIds;
  grant.wrappedKeys = wrappedKeys;
  grant.durationMinutes = effectiveDuration;
  grant.approvedAt = now;
  grant.expiresAt = expiresAt;
  await grant.save();

  await logSecurityEvent({
    eventType: 'CONSENT_APPROVED',
    actorId: patientId,
    actorRole: 'patient',
    targetUserId: grant.doctorId,
    resourceType: 'consent_grant',
    resourceId: grant._id,
    outcome: 'SUCCESS',
    req,
    metadata: {
      approvedRecordCount: approvedRecordIds.length,
      expiresAt,
    },
  });

  return grant;
}

async function rejectConsentRequest({ consentId, patientId, req = null }) {
  const grant = await ConsentGrant.findById(consentId);
  if (!grant) throw new AppError('Consent request not found.', 404);
  if (grant.patientId.toString() !== patientId) {
    throw new AppError('Forbidden: Only the patient can reject this consent request.', 403);
  }
  if (grant.status !== 'pending') {
    throw new AppError(`Consent request is already ${grant.status}.`, 400);
  }

  grant.status = 'rejected';
  await grant.save();

  await logSecurityEvent({
    eventType: 'CONSENT_REJECTED',
    actorId: patientId,
    actorRole: 'patient',
    targetUserId: grant.doctorId,
    resourceType: 'consent_grant',
    resourceId: grant._id,
    outcome: 'SUCCESS',
    req,
  });

  return grant;
}

async function revokeConsent({ consentId, patientId, reason = '', req = null }) {
  const grant = await ConsentGrant.findById(consentId);
  if (!grant) throw new AppError('Consent grant not found.', 404);
  if (grant.patientId.toString() !== patientId) {
    throw new AppError('Forbidden: Only the patient can revoke this consent.', 403);
  }

  grant.status = 'revoked';
  grant.revokedAt = new Date();
  grant.revokedReason = String(reason || '').slice(0, 500);
  // Clear wrappedKeys so future fetches cannot even retrieve wrapped DEKs
  grant.wrappedKeys = [];
  await grant.save();

  await logSecurityEvent({
    eventType: 'CONSENT_REVOKED',
    actorId: patientId,
    actorRole: 'patient',
    targetUserId: grant.doctorId,
    resourceType: 'consent_grant',
    resourceId: grant._id,
    outcome: 'SUCCESS',
    req,
    metadata: {
      note: 'Future access blocked; previously downloaded plaintext cannot be remotely recalled.',
    },
  });

  return grant;
}

/**
 * Verify if a doctor currently has active, non-expired, non-revoked consent
 * for a specific patient record.
 */
async function verifyDoctorRecordConsent(doctorId, recordId) {
  const now = new Date();
  const grant = await ConsentGrant.findOne({
    doctorId,
    status: 'approved',
    revokedAt: null,
    expiresAt: { $gt: now },
    approvedRecordIds: recordId,
  }).lean();

  if (!grant) return null;

  const wrappedKeyEntry = (grant.wrappedKeys || []).find(
    (wk) => wk.recordId.toString() === recordId.toString()
  );

  return {
    grant,
    wrappedKey: wrappedKeyEntry || null,
  };
}

export {
  requestDoctorAccess,
  approveConsentRequest,
  rejectConsentRequest,
  revokeConsent,
  verifyDoctorRecordConsent,
};
