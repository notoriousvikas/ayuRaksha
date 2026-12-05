import crypto from 'node:crypto';
import { User } from '../../users/user.model.js';
import { Prescription } from '../../prescriptions/prescription.model.js';
import { Record } from '../../records/record.model.js';
import { EmergencyContact } from '../models/emergency-contact.model.js';
import { EmergencyProvider } from '../../providers/models/emergency-provider.model.js';
import { Driver } from '../../providers/models/driver.model.js';
import {
  haversineDistanceMeters,
  recordEmergencyEvent,
} from './emergency-state.service.js';
import { AppError } from '../../../middleware/error.middleware.js';

const ARRIVAL_PROXIMITY_METERS = Number(
  process.env.ARRIVAL_PROXIMITY_METERS || 500
);
const HANDOFF_TTL_MINUTES = Number(process.env.HANDOFF_TTL_MINUTES || 120);

async function isAuthorizedForProviderEmergency(emergency, user) {
  if (!user) return { authorized: false, roleLabel: null };
  if (user.role === 'admin') {
    return { authorized: true, roleLabel: 'admin' };
  }
  if (!emergency.assignedProviderId) {
    return { authorized: false, roleLabel: null };
  }

  const provider = await EmergencyProvider.findById(emergency.assignedProviderId);
  if (!provider) return { authorized: false, roleLabel: null };

  if (provider.ownerUserId.toString() === user.userId) {
    return { authorized: true, roleLabel: 'provider_owner', provider };
  }

  const staffMember = provider.medicalStaff?.find(
    (s) => s.userId && s.userId.toString() === user.userId
  );
  if (staffMember) {
    return { authorized: true, roleLabel: `medical_staff:${staffMember.role}`, provider };
  }

  if (emergency.assignedDriverId) {
    const driver = await Driver.findById(emergency.assignedDriverId);
    if (driver?.userId && driver.userId.toString() === user.userId) {
      return { authorized: true, roleLabel: 'assigned_driver', provider };
    }
  }

  return { authorized: false, roleLabel: null };
}

/**
 * Verify ambulance arrival using BOTH GPS proximity (when pickup GPS exists) and explicit staff confirmation.
 */
async function verifyEmergencyArrival({
  emergency,
  actorUser,
  ambulanceCoordinates,
  staffConfirmed,
  notes = '',
}) {
  if (!['ON_THE_WAY', 'DISPATCHED', 'ARRIVED'].includes(emergency.status)) {
    throw new AppError(
      `Arrival verification is only permitted when ambulance is dispatched, on the way, or arrived (current: ${emergency.status}).`,
      400
    );
  }

  const authCheck = await isAuthorizedForProviderEmergency(emergency, actorUser);
  if (!authCheck.authorized) {
    throw new AppError(
      'Forbidden: Only the assigned provider, driver, or medical team can verify arrival.',
      403
    );
  }

  if (staffConfirmed !== true) {
    throw new AppError(
      'Explicit driver or medical-team confirmation (staffConfirmed: true) is required. GPS alone is insufficient.',
      400
    );
  }

  let gpsDistanceMeters = null;
  const pickupCoords = emergency.pickupLocation?.coordinates;

  if (Array.isArray(pickupCoords) && pickupCoords.length === 2) {
    if (!Array.isArray(ambulanceCoordinates) || ambulanceCoordinates.length !== 2) {
      throw new AppError(
        'Ambulance GPS coordinates [longitude, latitude] are required to verify proximity to pickup location.',
        400
      );
    }
    gpsDistanceMeters = haversineDistanceMeters(pickupCoords, ambulanceCoordinates);
    if (gpsDistanceMeters === null || gpsDistanceMeters > ARRIVAL_PROXIMITY_METERS) {
      throw new AppError(
        `Arrival proximity check failed. Distance is ${gpsDistanceMeters}m (maximum allowed: ${ARRIVAL_PROXIMITY_METERS}m).`,
        400
      );
    }
  }

  const previousStatus = emergency.status;
  const now = new Date();

  emergency.arrivalVerification = {
    isVerified: true,
    verifiedAt: now,
    verifiedByUserId: actorUser.userId,
    verifiedByRole: authCheck.roleLabel,
    gpsDistanceMeters,
    staffConfirmed: true,
    notes: String(notes || '').slice(0, 500),
  };

  if (emergency.status !== 'ARRIVED') {
    emergency.status = 'ARRIVED';
    emergency.arrivedAt = now;
  }

  await emergency.save();

  await recordEmergencyEvent({
    emergencyId: emergency.emergencyId,
    emergencyRef: emergency._id,
    eventType: 'ARRIVAL_VERIFIED',
    previousStatus,
    newStatus: emergency.status,
    actorId: actorUser.userId,
    actorRole: authCheck.roleLabel,
    metadata: {
      gpsDistanceMeters,
      staffConfirmed: true,
      notes: emergency.arrivalVerification.notes,
    },
  });

  return emergency;
}

/**
 * Compile time-limited Emergency Medical Summary ONLY after arrival is verified.
 * Clearly distinguishes VERIFIED, PATIENT_REPORTED, AI_OBSERVATION, and UNAVAILABLE data.
 */
async function getEmergencyMedicalHandoff({ emergency, actorUser }) {
  const isPatient = emergency.patientId.toString() === actorUser.userId;
  const authCheck = isPatient
    ? { authorized: true, roleLabel: 'patient' }
    : await isAuthorizedForProviderEmergency(emergency, actorUser);

  if (!authCheck.authorized) {
    throw new AppError(
      'Forbidden: You are not authorized to access this emergency medical handoff.',
      403
    );
  }

  // Non-patients (ambulance medical personnel / provider) may ONLY access after verified arrival
  if (!isPatient && actorUser.role !== 'admin') {
    if (!emergency.arrivalVerification?.isVerified) {
      throw new AppError(
        'Medical handoff is locked until ambulance arrival is verified (GPS proximity + staff confirmation).',
        403
      );
    }
    if (!['ARRIVED', 'PICKED_UP'].includes(emergency.status)) {
      throw new AppError(
        'Medical handoff is only accessible during active on-scene or transport phases (ARRIVED or PICKED_UP).',
        403
      );
    }
    if (emergency.handoffAccess?.revokedAt) {
      throw new AppError('Medical handoff access has been revoked.', 403);
    }
    if (
      emergency.handoffAccess?.expiresAt &&
      new Date() > new Date(emergency.handoffAccess.expiresAt)
    ) {
      throw new AppError('Medical handoff access has expired.', 403);
    }
  }

  const now = new Date();
  if (!emergency.handoffAccess?.active && !emergency.handoffAccess?.revokedAt) {
    const rawToken = crypto.randomBytes(24).toString('hex');
    emergency.handoffAccess = {
      active: true,
      tokenHash: crypto.createHash('sha256').update(rawToken).digest('hex'),
      grantedToUserId: actorUser.userId,
      grantedAt: now,
      expiresAt: new Date(now.getTime() + HANDOFF_TTL_MINUTES * 60 * 1000),
    };
    await emergency.save();
  }

  const [patient, prescriptions, records, dedicatedContacts] = await Promise.all([
    User.findById(emergency.patientId).lean(),
    Prescription.find({ userId: emergency.patientId }).sort({ date: -1 }).limit(10).lean(),
    Record.find({ userId: emergency.patientId }).sort({ uploadDate: -1 }).limit(10).lean(),
    EmergencyContact.find({ patientId: emergency.patientId }).sort({ isPrimary: -1 }).lean(),
  ]);

  if (!patient) {
    throw new AppError('Patient record not found.', 404);
  }

  const currentMedications = [];
  const seenMeds = new Set();
  for (const p of prescriptions) {
    for (const m of p.medications || []) {
      const key = m.name?.toLowerCase().trim();
      if (key && !seenMeds.has(key)) {
        seenMeds.add(key);
        currentMedications.push({
          name: m.name,
          dosage: m.dosage,
          frequency: m.frequency,
          duration: m.duration,
          prescribedBy: p.doctorName || 'Unknown',
          date: p.date,
          provenance: p.doctorName ? 'VERIFIED' : 'PATIENT_REPORTED',
        });
      }
    }
  }

  const relevantReports = records.map((r) => ({
    recordId: r._id,
    title: r.title,
    category: r.category,
    uploadDate: r.uploadDate,
    aiSummary: r.parsedData?.summary || r.parsedData?.aiSummary || null,
    provenance: r.parsedData?.summary ? 'AI_OBSERVATION' : 'PATIENT_REPORTED',
  }));

  const surgicalRecords = records
    .filter((r) => /surg|operat|procedure/i.test(`${r.title} ${r.category}`))
    .map((r) => ({
      title: r.title,
      date: r.uploadDate,
      provenance: 'PATIENT_REPORTED',
    }));

  const contacts =
    dedicatedContacts.length > 0
      ? dedicatedContacts.map((c) => ({
          name: c.contactName,
          phone: c.phone,
          relationship: c.relationship,
          isPrimary: c.isPrimary,
        }))
      : (patient.emergencyContacts || []).map((c) => ({
          name: c.name,
          phone: c.phone,
          relationship: c.relationship,
          isPrimary: false,
        }));

  await recordEmergencyEvent({
    emergencyId: emergency.emergencyId,
    emergencyRef: emergency._id,
    eventType: 'MEDICAL_HANDOFF_ACCESSED',
    previousStatus: emergency.status,
    newStatus: emergency.status,
    actorId: actorUser.userId,
    actorRole: authCheck.roleLabel,
    metadata: {
      expiresAt: emergency.handoffAccess?.expiresAt,
    },
  });

  return {
    emergencyId: emergency.emergencyId,
    accessMetadata: {
      grantedAt: emergency.handoffAccess?.grantedAt || now,
      expiresAt: emergency.handoffAccess?.expiresAt || null,
      accessedByRole: authCheck.roleLabel,
      clinicalDisclaimer:
        'Fields marked UNAVAILABLE mean no data is on file; never interpret missing data as a negative medical history.',
    },
    patientIdentity: {
      name: patient.name,
      age: patient.age ?? null,
      ageProvenance: patient.age != null ? 'PATIENT_REPORTED' : 'UNAVAILABLE',
      bloodGroup: patient.bloodGroup || null,
      bloodGroupProvenance: patient.bloodGroup ? 'PATIENT_REPORTED' : 'UNAVAILABLE',
      organDonor: Boolean(patient.emergencyInfo?.organDonor),
    },
    knownAllergies: {
      items: patient.allergies || [],
      provenance: patient.allergies?.length ? 'PATIENT_REPORTED' : 'UNAVAILABLE',
    },
    existingConditions: {
      items: patient.emergencyInfo?.criticalConditions || [],
      notes: patient.emergencyInfo?.notes || null,
      provenance: patient.emergencyInfo?.criticalConditions?.length
        ? 'PATIENT_REPORTED'
        : 'UNAVAILABLE',
    },
    currentMedications: {
      items: currentMedications,
      provenance: currentMedications.length ? 'VERIFIED' : 'UNAVAILABLE',
    },
    previousSurgeries: {
      items: surgicalRecords,
      provenance: surgicalRecords.length ? 'PATIENT_REPORTED' : 'UNAVAILABLE',
    },
    relevantReports: {
      items: relevantReports,
      provenance: relevantReports.length ? 'AI_OBSERVATION' : 'UNAVAILABLE',
    },
    emergencyContacts: contacts,
  };
}

async function revokeMedicalHandoff({ emergency, actorUser, reason = '' }) {
  const isPatient = emergency.patientId.toString() === actorUser.userId;
  const authCheck = isPatient
    ? { authorized: true, roleLabel: 'patient' }
    : await isAuthorizedForProviderEmergency(emergency, actorUser);

  if (!authCheck.authorized) {
    throw new AppError('Forbidden: Not authorized to revoke handoff access.', 403);
  }

  emergency.handoffAccess = {
    ...(emergency.handoffAccess?.toObject?.() || emergency.handoffAccess || {}),
    active: false,
    revokedAt: new Date(),
    revokedBy: actorUser.userId,
  };
  await emergency.save();

  await recordEmergencyEvent({
    emergencyId: emergency.emergencyId,
    emergencyRef: emergency._id,
    eventType: 'MEDICAL_HANDOFF_REVOKED',
    previousStatus: emergency.status,
    newStatus: emergency.status,
    actorId: actorUser.userId,
    actorRole: authCheck.roleLabel,
    metadata: { reason },
  });

  return emergency;
}

export {
  verifyEmergencyArrival,
  getEmergencyMedicalHandoff,
  revokeMedicalHandoff,
  isAuthorizedForProviderEmergency,
  ARRIVAL_PROXIMITY_METERS,
};
