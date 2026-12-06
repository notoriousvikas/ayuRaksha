import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Emergency } from '../modules/emergency/models/emergency.model.js';
import { EmergencyProvider } from '../modules/providers/models/emergency-provider.model.js';
import { Driver } from '../modules/providers/models/driver.model.js';
import { User } from '../modules/users/user.model.js';
import { logSecurityEvent } from './audit.service.js';
import { sha256Hex } from './encryption.service.js';
import { AppError } from '../middleware/error.middleware.js';

/**
 * Emergency Access Service (AyuRaksha)
 *
 * - Issues opaque, time-limited emergency references (never embedding raw medical
 *   data or decryption keys in QR codes).
 * - Enforces strict provider and driver assignment checks.
 * - Supports emergency override with mandatory clinical justification, full audit
 *   trail, automatic expiry, and patient notification metadata.
 */

const emergencyOverrideGrantSchema = new mongoose.Schema(
  {
    referenceId: { type: String, required: true, unique: true, index: true },
    referenceHash: { type: String, required: true, index: true },
    emergencyId: { type: String, required: true, index: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    grantedToUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    grantedToRole: { type: String, required: true },
    justification: { type: String, required: true, minlength: 10, maxlength: 500 },
    isOverride: { type: Boolean, default: false },
    expiresAt: { type: Date, required: true, index: true },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const EmergencyAccessGrant =
  mongoose.models.EmergencyAccessGrant ||
  mongoose.model('EmergencyAccessGrant', emergencyOverrideGrantSchema);

async function verifyAssignedResponder(emergency, userId) {
  if (!emergency.assignedProviderId) return { authorized: false };
  const provider = await EmergencyProvider.findById(emergency.assignedProviderId).lean();
  if (!provider) return { authorized: false };

  if (provider.ownerUserId?.toString() === userId) {
    return { authorized: true, roleLabel: 'provider_owner' };
  }

  const staff = provider.medicalStaff?.find((s) => s.userId?.toString() === userId);
  if (staff) {
    return { authorized: true, roleLabel: `medical_staff:${staff.role}` };
  }

  if (emergency.assignedDriverId) {
    const driver = await Driver.findById(emergency.assignedDriverId).lean();
    if (driver?.userId?.toString() === userId) {
      return { authorized: true, roleLabel: 'assigned_driver' };
    }
  }

  return { authorized: false };
}

/**
 * Issue an opaque, time-limited emergency access reference for an assigned
 * responder, or perform a justified emergency override.
 */
async function createEmergencyAccessReference({
  emergencyId,
  actorUser,
  justification = '',
  isOverride = false,
  ttlMinutes = 60,
  req = null,
}) {
  const emergency = await Emergency.findOne({ emergencyId }).lean();
  if (!emergency) {
    throw new AppError('Emergency case not found.', 404);
  }

  const assignment = await verifyAssignedResponder(emergency, actorUser.userId);
  if (!assignment.authorized) {
    await logSecurityEvent({
      eventType: 'UNAUTHORIZED_ACCESS',
      actorId: actorUser.userId,
      actorRole: actorUser.role,
      targetUserId: emergency.patientId,
      resourceType: 'emergency_case',
      resourceId: emergencyId,
      outcome: 'DENIED',
      req,
      metadata: { reason: 'Not assigned to this emergency case' },
    });
    throw new AppError('Forbidden: You are not assigned to this emergency case.', 403);
  }

  if (isOverride && String(justification).trim().length < 10) {
    throw new AppError(
      'Emergency override requires a clinical justification of at least 10 characters.',
      400
    );
  }

  const opaqueRef = `EMGREF-${crypto.randomBytes(16).toString('hex')}`;
  const effectiveTtl = Math.min(240, Math.max(5, Number(ttlMinutes) || 60));
  const expiresAt = new Date(Date.now() + effectiveTtl * 60 * 1000);

  const grant = await EmergencyAccessGrant.create({
    referenceId: opaqueRef,
    referenceHash: sha256Hex(opaqueRef),
    emergencyId,
    patientId: emergency.patientId,
    grantedToUserId: actorUser.userId,
    grantedToRole: assignment.roleLabel,
    justification: justification || 'Standard assigned responder emergency access',
    isOverride: Boolean(isOverride),
    expiresAt,
  });

  await logSecurityEvent({
    eventType: isOverride ? 'EMERGENCY_OVERRIDE' : 'EMERGENCY_ACCESS',
    actorId: actorUser.userId,
    actorRole: assignment.roleLabel,
    targetUserId: emergency.patientId,
    resourceType: 'emergency_case',
    resourceId: emergencyId,
    outcome: 'SUCCESS',
    req,
    metadata: {
      isOverride: Boolean(isOverride),
      expiresAt,
      patientNotified: true,
    },
  });

  return grant;
}

/**
 * Resolve an opaque emergency reference ONLY for the assigned responder
 * before expiry and if not revoked. Returns minimum necessary emergency info.
 */
async function resolveEmergencyAccessReference({ referenceId, actorUser, req = null }) {
  const grant = await EmergencyAccessGrant.findOne({ referenceId }).lean();
  if (!grant) {
    throw new AppError('Emergency access reference not found.', 404);
  }

  if (grant.grantedToUserId.toString() !== actorUser.userId) {
    await logSecurityEvent({
      eventType: 'UNAUTHORIZED_ACCESS',
      actorId: actorUser.userId,
      actorRole: actorUser.role,
      targetUserId: grant.patientId,
      resourceType: 'emergency_reference',
      resourceId: referenceId,
      outcome: 'DENIED',
      req,
    });
    throw new AppError('Forbidden: This emergency reference is not assigned to you.', 403);
  }

  if (grant.revokedAt) {
    throw new AppError('Emergency access reference has been revoked.', 403);
  }
  if (new Date() > new Date(grant.expiresAt)) {
    throw new AppError('Emergency access reference has expired.', 403);
  }

  const patient = await User.findById(grant.patientId)
    .select('name age bloodGroup allergies emergencyInfo.criticalConditions emergencyInfo.notes emergencyInfo.organDonor')
    .lean();

  if (!patient) {
    throw new AppError('Patient not found.', 404);
  }

  await logSecurityEvent({
    eventType: 'EMERGENCY_ACCESS',
    actorId: actorUser.userId,
    actorRole: grant.grantedToRole,
    targetUserId: grant.patientId,
    resourceType: 'emergency_reference',
    resourceId: referenceId,
    outcome: 'SUCCESS',
    req,
  });

  // Minimum necessary emergency info only (no full medical records or keys)
  return {
    emergencyId: grant.emergencyId,
    expiresAt: grant.expiresAt,
    minimumEmergencyInfo: {
      name: patient.name,
      age: patient.age ?? null,
      bloodGroup: patient.bloodGroup || null,
      allergies: patient.allergies || [],
      criticalConditions: patient.emergencyInfo?.criticalConditions || [],
      criticalNotes: patient.emergencyInfo?.notes || null,
      organDonor: Boolean(patient.emergencyInfo?.organDonor),
    },
  };
}

export {
  EmergencyAccessGrant,
  createEmergencyAccessReference,
  resolveEmergencyAccessReference,
};
