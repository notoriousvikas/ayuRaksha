import { Emergency, EMERGENCY_TYPES } from './models/emergency.model.js';
import { EmergencyEvent } from './models/emergency-event.model.js';
import { NotificationLog } from './models/notification-log.model.js';
import { Ambulance } from '../providers/models/ambulance.model.js';
import { Driver } from '../providers/models/driver.model.js';
import { EmergencyProvider } from '../providers/models/emergency-provider.model.js';
import { User } from '../users/user.model.js';
import {
  EMERGENCY_TYPE_CONFIG,
  ACTIVE_STATUSES,
  canPatientCancel,
  generateEmergencyId,
  generateTrackingToken,
  validateCoordinates,
  recordEmergencyEvent,
} from './services/emergency-state.service.js';
import { findEligibleAmbulances } from './services/matching.service.js';
import { notifyEmergencyContacts, sendPushToUser } from './services/notification.service.js';
import {
  verifyEmergencyArrival,
  getEmergencyMedicalHandoff,
  revokeMedicalHandoff,
  isAuthorizedForProviderEmergency,
} from './services/handoff.service.js';
import { emitEmergencyEvent, emitProviderEvent } from '../../realtime/socket.js';
import { AppError, catchAsync } from '../../middleware/error.middleware.js';

const POST_ACCEPTANCE_STATUSES = [
  'ACCEPTED',
  'DISPATCHED',
  'ON_THE_WAY',
  'ARRIVED',
  'PICKED_UP',
  'COMPLETED',
];

function sanitizeText(value, maxLen = 1000) {
  if (typeof value !== 'string') return '';
  return value.replace(/[<>]/g, '').trim().slice(0, maxLen);
}

/**
 * POST /api/emergency/sos
 * Create a persistent emergency SOS request for the authenticated patient.
 */
const createSOS = catchAsync(async (req, res) => {
  const patientId = req.user.userId;
  const {
    emergencyType,
    description = '',
    location,
    manualAddress = '',
    locationAccuracy,
    source = 'MEDIVAULT_WEB',
    idempotencyKey: bodyIdempotencyKey,
    locationSharingConsent = true,
  } = req.body;

  // 1. Validate emergency category
  if (!emergencyType || !EMERGENCY_TYPES.includes(emergencyType)) {
    throw new AppError(
      `Invalid emergencyType. Allowed values: ${EMERGENCY_TYPES.join(', ')}`,
      400
    );
  }

  // 2. Idempotency check (header or body)
  const idempotencyKey =
    (req.headers['idempotency-key'] || bodyIdempotencyKey || '')
      .toString()
      .trim()
      .slice(0, 128) || undefined;

  if (idempotencyKey) {
    const existing = await Emergency.findOne({ patientId, idempotencyKey });
    if (existing) {
      return res.status(200).json({
        status: 'success',
        duplicate: true,
        message: 'Existing SOS request returned for idempotency key.',
        data: {
          emergencyId: existing.emergencyId,
          status: existing.status,
          emergency: existing,
        },
      });
    }
  }

  // 3. Validate GPS coordinates or safe manual address fallback
  let pickupLocation;
  let locationSource = 'MANUAL';
  const cleanedManualAddress = sanitizeText(manualAddress, 500);

  if (location !== undefined && location !== null) {
    if (location.type && location.type !== 'Point') {
      throw new AppError('location.type must be "Point".', 400);
    }
    const coordCheck = validateCoordinates(location.coordinates);
    if (!coordCheck.valid) {
      throw new AppError(coordCheck.error, 400);
    }
    if (
      locationAccuracy !== undefined &&
      (typeof locationAccuracy !== 'number' ||
        !Number.isFinite(locationAccuracy) ||
        locationAccuracy < 0 ||
        locationAccuracy > 50000)
    ) {
      throw new AppError('locationAccuracy must be a valid non-negative number in meters.', 400);
    }
    pickupLocation = {
      type: 'Point',
      coordinates: coordCheck.coordinates,
    };
    locationSource = cleanedManualAddress ? 'HYBRID' : 'GPS';
  } else if (!cleanedManualAddress) {
    throw new AppError(
      'Either valid GPS location coordinates or a manualAddress is required to request emergency assistance.',
      400
    );
  }

  // 4. Fetch authenticated patient identity
  const patient = await User.findById(patientId).select('name email age bloodGroup');
  if (!patient) {
    throw new AppError('Authenticated patient account not found.', 404);
  }

  const typeConfig = EMERGENCY_TYPE_CONFIG[emergencyType];
  const emergencyId = generateEmergencyId();
  const trackingToken = generateTrackingToken();

  // 5. Create persistent Emergency document
  let emergency;
  try {
    emergency = await Emergency.create({
      emergencyId,
      patientId,
      emergencyType,
      description: sanitizeText(description, 1000),
      source: ['MEDIVAULT_WEB', 'MEDIVAULT_MOBILE', 'MEDIVAULT_SOS_APK', 'API'].includes(source)
        ? source
        : 'MEDIVAULT_WEB',
      status: 'REQUESTED',
      priority: typeConfig.priority,
      requiredAmbulanceType: typeConfig.requiredAmbulanceType,
      pickupLocation,
      manualAddress: cleanedManualAddress || undefined,
      locationSource,
      locationAccuracy: typeof locationAccuracy === 'number' ? locationAccuracy : undefined,
      locationUpdatedAt: new Date(),
      locationSharingConsent: Boolean(locationSharingConsent),
      idempotencyKey,
      trackingToken,
    });
  } catch (err) {
    if (err.code === 11000 && idempotencyKey) {
      const existing = await Emergency.findOne({ patientId, idempotencyKey });
      if (existing) {
        return res.status(200).json({
          status: 'success',
          duplicate: true,
          message: 'Existing SOS request returned for idempotency key.',
          data: {
            emergencyId: existing.emergencyId,
            status: existing.status,
            emergency: existing,
          },
        });
      }
    }
    throw err;
  }

  // 6. Audit event: SOS_CREATED
  await recordEmergencyEvent({
    emergencyId: emergency.emergencyId,
    emergencyRef: emergency._id,
    eventType: 'SOS_CREATED',
    previousStatus: null,
    newStatus: 'REQUESTED',
    actorId: patientId,
    actorRole: req.user.role,
    metadata: {
      emergencyType,
      priority: typeConfig.priority,
      requiredAmbulanceType: typeConfig.requiredAmbulanceType,
      locationSource,
      locationAccuracy: emergency.locationAccuracy ?? null,
    },
  });

  // 7. Run nearby ambulance matching if GPS coordinates are available
  let matchedProvidersCount = 0;
  if (pickupLocation?.coordinates) {
    emergency.status = 'SEARCHING';
    await emergency.save();

    await recordEmergencyEvent({
      emergencyId: emergency.emergencyId,
      emergencyRef: emergency._id,
      eventType: 'MATCHING_STARTED',
      previousStatus: 'REQUESTED',
      newStatus: 'SEARCHING',
      actorRole: 'system',
    });

    const { matches, searchRadiusKm } = await findEligibleAmbulances({
      coordinates: pickupLocation.coordinates,
      requiredAmbulanceType: emergency.requiredAmbulanceType,
    });

    emergency.searchRadiusKm = searchRadiusKm;

    if (matches.length > 0) {
      // Deduplicate by provider (best ambulance per provider)
      const seenProviders = new Set();
      const offers = [];
      for (const m of matches) {
        const pid = m.provider._id.toString();
        if (seenProviders.has(pid)) continue;
        seenProviders.add(pid);
        offers.push({
          providerId: m.provider._id,
          ambulanceId: m.ambulance._id,
          distanceMeters: m.distanceMeters,
          notifiedAt: new Date(),
          status: 'PENDING',
        });
      }

      emergency.offeredProviders = offers;
      emergency.status = 'PROVIDER_NOTIFIED';
      await emergency.save();
      matchedProvidersCount = offers.length;

      await recordEmergencyEvent({
        emergencyId: emergency.emergencyId,
        emergencyRef: emergency._id,
        eventType: 'PROVIDERS_NOTIFIED',
        previousStatus: 'SEARCHING',
        newStatus: 'PROVIDER_NOTIFIED',
        actorRole: 'system',
        metadata: {
          notifiedCount: offers.length,
          searchRadiusKm,
        },
      });

      // Broadcast dispatch request to each verified provider room & send FCM push
      for (const offer of offers) {
        emitProviderEvent(offer.providerId, 'provider:emergency_request', {
          emergencyId: emergency.emergencyId,
          emergencyType: emergency.emergencyType,
          priority: emergency.priority,
          requiredAmbulanceType: emergency.requiredAmbulanceType,
          pickupLocation: emergency.pickupLocation,
          manualAddress: emergency.manualAddress,
          distanceMeters: offer.distanceMeters,
          requestedAt: emergency.createdAt,
        });

        const matchedEntry = matches.find(
          (m) => m.provider._id.toString() === offer.providerId.toString()
        );
        if (matchedEntry?.provider?.ownerUserId) {
          sendPushToUser(matchedEntry.provider.ownerUserId, {
            title: `🚨 New Emergency Dispatch (${emergency.emergencyType})`,
            body: `Emergency ${emergency.emergencyId} requires ${emergency.requiredAmbulanceType} ambulance.`,
            data: {
              emergencyId: emergency.emergencyId,
              type: 'PROVIDER_EMERGENCY_REQUEST',
            },
          }).catch(() => {});
        }
      }
    } else {
      emergency.status = 'NO_PROVIDER_AVAILABLE';
      await emergency.save();

      await recordEmergencyEvent({
        emergencyId: emergency.emergencyId,
        emergencyRef: emergency._id,
        eventType: 'NO_PROVIDER_FOUND',
        previousStatus: 'SEARCHING',
        newStatus: 'NO_PROVIDER_AVAILABLE',
        actorRole: 'system',
        metadata: { searchRadiusKm },
      });
    }
  } else {
    emergency.status = 'NO_PROVIDER_AVAILABLE';
    await emergency.save();
    await recordEmergencyEvent({
      emergencyId: emergency.emergencyId,
      emergencyRef: emergency._id,
      eventType: 'MANUAL_LOCATION_SOS',
      previousStatus: 'REQUESTED',
      newStatus: 'NO_PROVIDER_AVAILABLE',
      actorRole: 'system',
      metadata: {
        note: 'Manual address provided without GPS coordinates; geospatial auto-matching skipped.',
      },
    });
  }

  // 8. Notify consented family emergency contacts + send confirmation push to patient's registered devices
  const familyNotifications = await notifyEmergencyContacts({
    emergency,
    patient,
    eventTrigger: 'SOS_CREATED',
  });

  sendPushToUser(patientId, {
    title: `🚨 SOS Active (${emergency.emergencyId})`,
    body:
      matchedProvidersCount > 0
        ? `Emergency request logged. ${matchedProvidersCount} verified ambulance provider(s) notified.`
        : `Emergency request logged (${emergency.status}). Family contacts alerted.`,
    data: {
      emergencyId: emergency.emergencyId,
      status: emergency.status,
      trackingLink: `/emergency-sos/${emergency.emergencyId}`,
    },
  }).catch(() => {});

  emitEmergencyEvent(emergency.emergencyId, 'emergency:status_updated', {
    status: emergency.status,
    matchedProvidersCount,
  });

  res.status(201).json({
    status: 'success',
    message: 'Emergency SOS request created successfully.',
    data: {
      emergencyId: emergency.emergencyId,
      status: emergency.status,
      matchedProvidersCount,
      emergency,
      familyNotifications: familyNotifications.map((n) => ({
        id: n._id,
        recipientName: n.recipientName,
        channel: n.channel,
        status: n.status,
        trackingLink: n.trackingLink,
      })),
    },
  });
});

/**
 * GET /api/emergency/history
 * Patient's persistent emergency request history.
 */
const getEmergencyHistory = catchAsync(async (req, res) => {
  const { page = 1, limit = 20, status } = req.query;
  const query = { patientId: req.user.userId };
  if (status) query.status = status;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    Emergency.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .populate('assignedProviderId', 'providerId organizationName contactDetails.phone contactDetails.emergencyHotline')
      .populate('assignedAmbulanceId', 'vehicleNumber ambulanceType equipmentCapabilities location locationUpdatedAt')
      .populate('assignedDriverId', 'name phone dutyStatus')
      .lean(),
    Emergency.countDocuments(query),
  ]);

  res.status(200).json({
    status: 'success',
    results: items.length,
    pagination: {
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum),
      limit: limitNum,
    },
    data: items,
  });
});

/**
 * Helper to check object-level authorization for viewing an emergency.
 */
async function assertCanViewEmergency(emergency, user) {
  if (!user) throw new AppError('Authentication required.', 401);
  if (user.role === 'admin') return { roleLabel: 'admin' };
  if (emergency.patientId.toString() === user.userId) return { roleLabel: 'patient' };

  const providerCheck = await isAuthorizedForProviderEmergency(emergency, user);
  if (providerCheck.authorized) return providerCheck;

  // Also allow an offered provider (before acceptance) to inspect the dispatch request
  const provider = await EmergencyProvider.findOne({ ownerUserId: user.userId }).lean();
  if (
    provider &&
    emergency.offeredProviders?.some(
      (o) => o.providerId.toString() === provider._id.toString()
    )
  ) {
    return { roleLabel: 'offered_provider', provider };
  }

  throw new AppError(
    'Forbidden: You do not have permission to access this emergency record.',
    403
  );
}

/**
 * GET /api/emergency/:emergencyId
 * Fetch full details of a specific emergency (object-level authorized).
 */
const getEmergencyById = catchAsync(async (req, res) => {
  const { emergencyId } = req.params;

  const emergency = await Emergency.findOne({ emergencyId })
    .populate('assignedProviderId', 'providerId organizationName contactDetails.phone contactDetails.emergencyHotline verificationStatus')
    .populate('assignedAmbulanceId', 'vehicleNumber ambulanceType equipmentCapabilities location locationUpdatedAt availability')
    .populate('assignedDriverId', 'name phone dutyStatus');

  if (!emergency) {
    throw new AppError('Emergency record not found.', 404);
  }

  await assertCanViewEmergency(emergency, req.user);

  const [events, notifications] = await Promise.all([
    EmergencyEvent.find({ emergencyId: emergency.emergencyId })
      .sort({ timestamp: 1 })
      .lean(),
    emergency.patientId.toString() === req.user.userId || req.user.role === 'admin'
      ? NotificationLog.find({ emergencyId: emergency.emergencyId })
          .sort({ createdAt: -1 })
          .lean()
      : Promise.resolve([]),
  ]);

  const emergencyObj = emergency.toObject();
  // Only expose assigned ambulance details after confirmed acceptance
  if (!POST_ACCEPTANCE_STATUSES.includes(emergencyObj.status)) {
    emergencyObj.assignedProviderId = null;
    emergencyObj.assignedAmbulanceId = null;
    emergencyObj.assignedDriverId = null;
  }

  res.status(200).json({
    status: 'success',
    data: {
      emergency: emergencyObj,
      events,
      notifications,
    },
  });
});

/**
 * GET /api/emergency/track/:emergencyId?token=<trackingToken>
 * Family emergency contact authorized tracking endpoint (no full medical records exposed).
 */
const getEmergencyTrackingByToken = catchAsync(async (req, res) => {
  const { emergencyId } = req.params;
  const { token } = req.query;

  if (!token) {
    throw new AppError('Tracking token is required.', 401);
  }

  const emergency = await Emergency.findOne({ emergencyId, trackingToken: String(token) })
    .populate('assignedProviderId', 'organizationName contactDetails.phone contactDetails.emergencyHotline')
    .populate('assignedAmbulanceId', 'vehicleNumber ambulanceType location locationUpdatedAt')
    .populate('assignedDriverId', 'name phone')
    .lean();

  if (!emergency) {
    throw new AppError('Invalid or unauthorized emergency tracking link.', 403);
  }

  const showAssigned = POST_ACCEPTANCE_STATUSES.includes(emergency.status);

  res.status(200).json({
    status: 'success',
    data: {
      emergencyId: emergency.emergencyId,
      emergencyType: emergency.emergencyType,
      priority: emergency.priority,
      status: emergency.status,
      createdAt: emergency.createdAt,
      pickupLocation: emergency.locationSharingConsent ? emergency.pickupLocation : null,
      manualAddress: emergency.manualAddress || null,
      locationUpdatedAt: emergency.locationUpdatedAt,
      assignedProvider: showAssigned ? emergency.assignedProviderId : null,
      assignedAmbulance: showAssigned ? emergency.assignedAmbulanceId : null,
      assignedDriver: showAssigned ? emergency.assignedDriverId : null,
      acceptedAt: emergency.acceptedAt,
      arrivedAt: emergency.arrivedAt,
      completedAt: emergency.completedAt,
    },
  });
});

/**
 * POST /api/emergency/:emergencyId/cancel
 * Patient (owner) or Admin cancels an active emergency where permitted.
 */
const cancelEmergency = catchAsync(async (req, res) => {
  const { emergencyId } = req.params;
  const reason = sanitizeText(req.body?.reason || req.body?.cancellationReason || '', 500);

  const emergency = await Emergency.findOne({ emergencyId });
  if (!emergency) {
    throw new AppError('Emergency record not found.', 404);
  }

  const isOwner = emergency.patientId.toString() === req.user.userId;
  const isAdmin = req.user.role === 'admin';
  if (!isOwner && !isAdmin) {
    throw new AppError(
      'Forbidden: Only the patient who created this SOS or an administrator can cancel it.',
      403
    );
  }

  if (!canPatientCancel(emergency.status)) {
    throw new AppError(
      `Emergency cannot be cancelled in its current status (${emergency.status}).`,
      400
    );
  }

  const previousStatus = emergency.status;
  emergency.status = 'CANCELLED';
  emergency.cancelledAt = new Date();
  emergency.cancellationReason = reason || 'Cancelled by patient';
  await emergency.save();

  // Release assigned ambulance & driver if already assigned
  if (emergency.assignedAmbulanceId) {
    await Ambulance.updateOne(
      { _id: emergency.assignedAmbulanceId, currentBookingId: emergency._id },
      { $set: { availability: 'AVAILABLE', currentBookingId: null } }
    );
  }
  if (emergency.assignedDriverId) {
    await Driver.updateOne(
      { _id: emergency.assignedDriverId, dutyStatus: 'ON_TRIP' },
      { $set: { dutyStatus: 'ON_DUTY' } }
    );
  }

  await recordEmergencyEvent({
    emergencyId: emergency.emergencyId,
    emergencyRef: emergency._id,
    eventType: 'EMERGENCY_CANCELLED',
    previousStatus,
    newStatus: 'CANCELLED',
    actorId: req.user.userId,
    actorRole: req.user.role,
    metadata: { reason: emergency.cancellationReason },
  });

  emitEmergencyEvent(emergency.emergencyId, 'emergency:status_updated', {
    status: 'CANCELLED',
    cancellationReason: emergency.cancellationReason,
  });

  const patient = await User.findById(emergency.patientId).select('name').lean();
  await notifyEmergencyContacts({
    emergency,
    patient,
    eventTrigger: 'CANCELLED',
  });

  res.status(200).json({
    status: 'success',
    message: 'Emergency request cancelled successfully.',
    data: emergency,
  });
});

/**
 * POST /api/emergency/:emergencyId/location
 * Update patient's live GPS location during an active SOS.
 */
const updatePatientLocation = catchAsync(async (req, res) => {
  const { emergencyId } = req.params;
  const { location, coordinates, locationAccuracy, locationSharingConsent } = req.body;

  const emergency = await Emergency.findOne({ emergencyId });
  if (!emergency) {
    throw new AppError('Emergency record not found.', 404);
  }

  if (emergency.patientId.toString() !== req.user.userId) {
    throw new AppError(
      'Forbidden: Only the patient can update their live SOS location.',
      403
    );
  }

  if (!ACTIVE_STATUSES.includes(emergency.status)) {
    throw new AppError(
      `Cannot update location for an inactive emergency (${emergency.status}).`,
      400
    );
  }

  const coordsInput = location?.coordinates || coordinates;
  const coordCheck = validateCoordinates(coordsInput);
  if (!coordCheck.valid) {
    throw new AppError(coordCheck.error, 400);
  }

  emergency.pickupLocation = {
    type: 'Point',
    coordinates: coordCheck.coordinates,
  };
  if (typeof locationAccuracy === 'number' && Number.isFinite(locationAccuracy) && locationAccuracy >= 0) {
    emergency.locationAccuracy = locationAccuracy;
  }
  if (typeof locationSharingConsent === 'boolean') {
    emergency.locationSharingConsent = locationSharingConsent;
  }
  emergency.locationUpdatedAt = new Date();
  await emergency.save();

  emitEmergencyEvent(emergency.emergencyId, 'emergency:patient_location', {
    location: emergency.pickupLocation,
    locationAccuracy: emergency.locationAccuracy ?? null,
    locationUpdatedAt: emergency.locationUpdatedAt,
  });

  res.status(200).json({
    status: 'success',
    message: 'Patient live location updated.',
    data: {
      emergencyId: emergency.emergencyId,
      pickupLocation: emergency.pickupLocation,
      locationAccuracy: emergency.locationAccuracy,
      locationUpdatedAt: emergency.locationUpdatedAt,
    },
  });
});

/**
 * GET /api/emergency/:emergencyId/events
 */
const getEmergencyEvents = catchAsync(async (req, res) => {
  const { emergencyId } = req.params;
  const emergency = await Emergency.findOne({ emergencyId });
  if (!emergency) throw new AppError('Emergency record not found.', 404);

  await assertCanViewEmergency(emergency, req.user);

  const events = await EmergencyEvent.find({ emergencyId })
    .sort({ timestamp: 1 })
    .lean();

  res.status(200).json({
    status: 'success',
    results: events.length,
    data: events,
  });
});

/**
 * POST /api/emergency/:emergencyId/verify-arrival
 */
const verifyArrivalController = catchAsync(async (req, res) => {
  const { emergencyId } = req.params;
  const { ambulanceCoordinates, location, staffConfirmed, notes } = req.body;

  const emergency = await Emergency.findOne({ emergencyId });
  if (!emergency) throw new AppError('Emergency record not found.', 404);

  const coords = location?.coordinates || ambulanceCoordinates;
  const updated = await verifyEmergencyArrival({
    emergency,
    actorUser: req.user,
    ambulanceCoordinates: coords,
    staffConfirmed: Boolean(staffConfirmed),
    notes,
  });

  emitEmergencyEvent(updated.emergencyId, 'emergency:status_updated', {
    status: updated.status,
    arrivalVerification: updated.arrivalVerification,
  });

  const patient = await User.findById(updated.patientId).select('name').lean();
  await notifyEmergencyContacts({
    emergency: updated,
    patient,
    eventTrigger: 'AMBULANCE_ARRIVED',
  });

  sendPushToUser(updated.patientId, {
    title: '📍 Ambulance Arrival Verified',
    body: `Ambulance arrival has been verified on scene for ${updated.emergencyId}.`,
    data: {
      emergencyId: updated.emergencyId,
      status: updated.status,
      trackingLink: `/emergency-sos/${updated.emergencyId}`,
    },
  }).catch(() => {});

  res.status(200).json({
    status: 'success',
    message: 'Ambulance arrival verified. Medical handoff is now unlocked for authorized personnel.',
    data: updated,
  });
});

/**
 * GET /api/emergency/:emergencyId/medical-handoff
 */
const getMedicalHandoffController = catchAsync(async (req, res) => {
  const { emergencyId } = req.params;
  const emergency = await Emergency.findOne({ emergencyId });
  if (!emergency) throw new AppError('Emergency record not found.', 404);

  const summary = await getEmergencyMedicalHandoff({
    emergency,
    actorUser: req.user,
  });

  res.status(200).json({
    status: 'success',
    data: summary,
  });
});

/**
 * POST /api/emergency/:emergencyId/medical-handoff/revoke
 */
const revokeHandoffController = catchAsync(async (req, res) => {
  const { emergencyId } = req.params;
  const emergency = await Emergency.findOne({ emergencyId });
  if (!emergency) throw new AppError('Emergency record not found.', 404);

  await revokeMedicalHandoff({
    emergency,
    actorUser: req.user,
    reason: sanitizeText(req.body?.reason || '', 300),
  });

  res.status(200).json({
    status: 'success',
    message: 'Emergency medical handoff access has been revoked.',
  });
});

/**
 * POST /api/emergency/fcm-token
 * Register a device FCM push token for the authenticated user (patient, family, provider, driver).
 */
const registerFcmToken = catchAsync(async (req, res) => {
  const token = String(req.body?.token || '').trim();
  if (!token || token.length < 20) {
    throw new AppError('A valid FCM registration token is required.', 400);
  }

  await User.updateOne(
    { _id: req.user.userId },
    { $addToSet: { fcmTokens: token } }
  );

  res.status(200).json({
    status: 'success',
    message: 'FCM push notification token registered.',
  });
});

/**
 * DELETE /api/emergency/fcm-token
 * Unregister a device FCM push token (e.g. on logout).
 */
const unregisterFcmToken = catchAsync(async (req, res) => {
  const token = String(req.body?.token || '').trim();
  if (!token) {
    throw new AppError('FCM token is required.', 400);
  }

  await User.updateOne(
    { _id: req.user.userId },
    { $pull: { fcmTokens: token } }
  );

  res.status(200).json({
    status: 'success',
    message: 'FCM push notification token removed.',
  });
});

/**
 * POST /api/emergency/fcm-test
 * Send a test FCM push notification to the authenticated user's registered browser/device tokens.
 */
const sendTestFcmPush = catchAsync(async (req, res) => {
  const result = await sendPushToUser(req.user.userId, {
    title: '🔔 AyuRaksha FCM Push Connected',
    body: 'Your browser is successfully receiving real Firebase Cloud Messaging emergency alerts.',
    data: {
      type: 'FCM_TEST',
      trackingLink: '/emergency-sos',
    },
  });

  if (result.skipped) {
    throw new AppError(
      `Test push skipped (${result.reason}). Make sure you clicked "Enable Push Alerts" first.`,
      400
    );
  }

  if (result.successCount === 0) {
    throw new AppError(
      'Firebase rejected all registered device tokens for this account. Click "Enable Push Alerts" to refresh your token.',
      502
    );
  }

  res.status(200).json({
    status: 'success',
    message: `Test push sent to ${result.successCount} registered device(s).`,
    data: result,
  });
});

export {
  createSOS,
  getEmergencyHistory,
  getEmergencyById,
  getEmergencyTrackingByToken,
  cancelEmergency,
  updatePatientLocation,
  getEmergencyEvents,
  verifyArrivalController,
  getMedicalHandoffController,
  revokeHandoffController,
  registerFcmToken,
  unregisterFcmToken,
  sendTestFcmPush,
};
