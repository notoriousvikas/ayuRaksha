import { EmergencyProvider } from './models/emergency-provider.model.js';
import { Ambulance, AMBULANCE_AVAILABILITIES } from './models/ambulance.model.js';
import { Driver, DRIVER_DUTY_STATUSES } from './models/driver.model.js';
import { Emergency, AMBULANCE_TYPES } from '../emergency/models/emergency.model.js';
import { User } from '../users/user.model.js';
import {
  generateProviderId,
  validateCoordinates,
  isValidTransition,
  recordEmergencyEvent,
} from '../emergency/services/emergency-state.service.js';
import {
  atomicAcceptEmergency,
  findEligibleAmbulances,
} from '../emergency/services/matching.service.js';
import { notifyEmergencyContacts, sendPushToUser } from '../emergency/services/notification.service.js';
import { isAuthorizedForProviderEmergency } from '../emergency/services/handoff.service.js';
import { emitEmergencyEvent, emitProviderEvent } from '../../realtime/socket.js';
import { AppError, catchAsync } from '../../middleware/error.middleware.js';

const MAX_LOCATION_AGE_MS =
  Number(process.env.PROVIDER_GPS_STALE_SECONDS || 300) * 1000;

async function findProviderForUser(userId) {
  return EmergencyProvider.findOne({ ownerUserId: userId });
}

/**
 * POST /api/providers/register
 * Register a new ambulance provider organization. Always starts as PENDING verification.
 */
const registerProvider = catchAsync(async (req, res) => {
  const existing = await findProviderForUser(req.user.userId);
  if (existing) {
    throw new AppError(
      'An ambulance provider organization is already registered for this account.',
      409
    );
  }

  const {
    organizationName,
    registrationDetails,
    contactDetails,
    baseLocation,
    serviceAreas = [],
    operatingHours,
    documents = [],
    documentExpiryDates,
  } = req.body;

  if (!organizationName || !registrationDetails?.registrationNumber) {
    throw new AppError(
      'organizationName and registrationDetails.registrationNumber are required.',
      400
    );
  }

  if (!contactDetails?.phone || !contactDetails?.email) {
    throw new AppError('contactDetails.phone and contactDetails.email are required.', 400);
  }

  let validBaseLocation;
  if (baseLocation?.coordinates) {
    const check = validateCoordinates(baseLocation.coordinates);
    if (!check.valid) throw new AppError(check.error, 400);
    validBaseLocation = { type: 'Point', coordinates: check.coordinates };
  }

  const provider = await EmergencyProvider.create({
    providerId: generateProviderId(),
    ownerUserId: req.user.userId,
    organizationName: String(organizationName).trim(),
    registrationDetails,
    contactDetails,
    baseLocation: validBaseLocation,
    serviceAreas,
    operatingHours,
    documents,
    documentExpiryDates,
    verificationStatus: 'PENDING', // Never auto-trust newly registered providers
    isAvailable: false,
  });

  // Upgrade patient role to provider if applicable (never downgrade admin/doctor)
  if (req.user.role === 'patient') {
    await User.updateOne({ _id: req.user.userId }, { $set: { role: 'provider' } });
  }

  res.status(201).json({
    status: 'success',
    message:
      'Provider organization registered and submitted for administrator verification.',
    data: provider,
  });
});

/**
 * GET /api/providers/me
 */
const getMyProvider = catchAsync(async (req, res) => {
  const provider = await findProviderForUser(req.user.userId);
  if (!provider) {
    throw new AppError('No provider organization found for this account.', 404);
  }

  const [ambulances, drivers] = await Promise.all([
    Ambulance.find({ providerId: provider._id })
      .populate('assignedDriverId', 'name phone dutyStatus locationSharingEnabled')
      .sort({ createdAt: -1 }),
    Driver.find({ providerId: provider._id })
      .populate('assignedAmbulanceId', 'vehicleNumber ambulanceType availability')
      .sort({ createdAt: -1 }),
  ]);

  res.status(200).json({
    status: 'success',
    data: {
      provider,
      ambulances,
      drivers,
    },
  });
});

/**
 * PATCH /api/providers/availability
 */
const updateProviderAvailability = catchAsync(async (req, res) => {
  const provider = await findProviderForUser(req.user.userId);
  if (!provider) {
    throw new AppError('Provider organization not found.', 404);
  }

  const { isAvailable, operatingHours, serviceAreas, documents, documentExpiryDates } =
    req.body;

  if (isAvailable !== undefined) {
    if (Boolean(isAvailable) && provider.verificationStatus !== 'VERIFIED') {
      throw new AppError(
        'Unverified providers cannot go live for emergency dispatch.',
        403
      );
    }
    provider.isAvailable = Boolean(isAvailable);
  }
  if (operatingHours !== undefined) provider.operatingHours = operatingHours;
  if (Array.isArray(serviceAreas)) provider.serviceAreas = serviceAreas;
  if (Array.isArray(documents)) provider.documents = documents;
  if (documentExpiryDates !== undefined) provider.documentExpiryDates = documentExpiryDates;

  await provider.save();

  res.status(200).json({
    status: 'success',
    message: 'Provider availability and configuration updated.',
    data: provider,
  });
});

/**
 * POST /api/providers/ambulances
 */
const addAmbulance = catchAsync(async (req, res) => {
  const provider = await findProviderForUser(req.user.userId);
  if (!provider) {
    throw new AppError('Register your provider organization first.', 404);
  }

  const {
    vehicleNumber,
    ambulanceType = 'BLS',
    equipmentCapabilities = [],
    location,
    insuranceExpiry,
    fitnessCertificateExpiry,
  } = req.body;

  if (!vehicleNumber) {
    throw new AppError('vehicleNumber is required.', 400);
  }
  if (!AMBULANCE_TYPES.includes(ambulanceType)) {
    throw new AppError(
      `Invalid ambulanceType. Allowed: ${AMBULANCE_TYPES.join(', ')}`,
      400
    );
  }

  let validLocation;
  let locationUpdatedAt = null;
  if (location?.coordinates) {
    const check = validateCoordinates(location.coordinates);
    if (!check.valid) throw new AppError(check.error, 400);
    validLocation = { type: 'Point', coordinates: check.coordinates };
    locationUpdatedAt = new Date();
  }

  const ambulance = await Ambulance.create({
    providerId: provider._id,
    vehicleNumber: String(vehicleNumber).trim().toUpperCase(),
    ambulanceType,
    equipmentCapabilities: Array.isArray(equipmentCapabilities)
      ? equipmentCapabilities
      : [],
    location: validLocation,
    locationUpdatedAt,
    availability: 'OFFLINE',
    verificationStatus:
      provider.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'PENDING',
    insuranceExpiry: insuranceExpiry || undefined,
    fitnessCertificateExpiry: fitnessCertificateExpiry || undefined,
  });

  res.status(201).json({
    status: 'success',
    message: 'Ambulance registered successfully.',
    data: ambulance,
  });
});

/**
 * GET /api/providers/ambulances
 */
const listAmbulances = catchAsync(async (req, res) => {
  const provider = await findProviderForUser(req.user.userId);
  if (!provider) {
    throw new AppError('Provider organization not found.', 404);
  }

  const ambulances = await Ambulance.find({ providerId: provider._id })
    .populate('assignedDriverId', 'name phone dutyStatus locationSharingEnabled')
    .sort({ createdAt: -1 });

  res.status(200).json({
    status: 'success',
    results: ambulances.length,
    data: ambulances,
  });
});

/**
 * PATCH /api/providers/ambulances/:id
 */
const updateAmbulance = catchAsync(async (req, res) => {
  const provider = await findProviderForUser(req.user.userId);
  if (!provider) {
    throw new AppError('Provider organization not found.', 404);
  }

  const ambulance = await Ambulance.findOne({
    _id: req.params.id,
    providerId: provider._id,
  });
  if (!ambulance) {
    throw new AppError('Ambulance not found.', 404);
  }

  const { availability, equipmentCapabilities, assignedDriverId, ambulanceType } =
    req.body;

  if (availability !== undefined) {
    if (!AMBULANCE_AVAILABILITIES.includes(availability)) {
      throw new AppError(
        `Invalid availability. Allowed: ${AMBULANCE_AVAILABILITIES.join(', ')}`,
        400
      );
    }
    if (availability === 'AVAILABLE' && ambulance.currentBookingId) {
      throw new AppError(
        'Cannot mark ambulance AVAILABLE while it is assigned to an active emergency.',
        409
      );
    }
    if (
      availability === 'AVAILABLE' &&
      (provider.verificationStatus !== 'VERIFIED' ||
        ambulance.verificationStatus !== 'VERIFIED')
    ) {
      throw new AppError(
        'Unverified ambulance or provider cannot be set to AVAILABLE.',
        403
      );
    }
    ambulance.availability = availability;
  }

  if (Array.isArray(equipmentCapabilities)) {
    ambulance.equipmentCapabilities = equipmentCapabilities;
  }

  if (ambulanceType !== undefined) {
    if (!AMBULANCE_TYPES.includes(ambulanceType)) {
      throw new AppError('Invalid ambulanceType.', 400);
    }
    ambulance.ambulanceType = ambulanceType;
  }

  if (assignedDriverId !== undefined) {
    if (assignedDriverId === null) {
      ambulance.assignedDriverId = null;
    } else {
      const driver = await Driver.findOne({
        _id: assignedDriverId,
        providerId: provider._id,
      });
      if (!driver) {
        throw new AppError('Driver not found under your organization.', 404);
      }
      ambulance.assignedDriverId = driver._id;
      driver.assignedAmbulanceId = ambulance._id;
      await driver.save();
    }
  }

  await ambulance.save();

  res.status(200).json({
    status: 'success',
    message: 'Ambulance updated.',
    data: ambulance,
  });
});

/**
 * POST /api/providers/ambulances/:id/location
 * Live GPS location update from authorized on-duty driver or provider.
 */
const updateAmbulanceLocation = catchAsync(async (req, res) => {
  const ambulance = await Ambulance.findById(req.params.id);
  if (!ambulance) {
    throw new AppError('Ambulance not found.', 404);
  }

  const provider = await EmergencyProvider.findById(ambulance.providerId);
  if (!provider) {
    throw new AppError('Associated provider not found.', 404);
  }

  const isProviderOwner = provider.ownerUserId.toString() === req.user.userId;
  const isAdmin = req.user.role === 'admin';

  // Check if caller is the assigned driver
  let driver = null;
  if (ambulance.assignedDriverId) {
    driver = await Driver.findById(ambulance.assignedDriverId);
  }
  const isAssignedDriver =
    driver?.userId && driver.userId.toString() === req.user.userId;

  if (!isProviderOwner && !isAssignedDriver && !isAdmin) {
    throw new AppError(
      'Forbidden: You are not authorized to update location for this ambulance.',
      403
    );
  }

  // Enforce: Do not track drivers when they are off duty
  if (isAssignedDriver) {
    if (driver.dutyStatus === 'OFF_DUTY' || !driver.locationSharingEnabled) {
      throw new AppError(
        'Location updates are disabled while driver is OFF_DUTY or location sharing is disabled.',
        403
      );
    }
  } else if (driver && driver.dutyStatus === 'OFF_DUTY' && !isAdmin && !isProviderOwner) {
    throw new AppError('Cannot update location while assigned driver is OFF_DUTY.', 403);
  }

  const { location, coordinates, locationAccuracy, timestamp } = req.body;
  const coordCheck = validateCoordinates(location?.coordinates || coordinates);
  if (!coordCheck.valid) {
    throw new AppError(coordCheck.error, 400);
  }

  // Reject stale GPS timestamps
  const updateTime = timestamp ? new Date(timestamp) : new Date();
  if (Number.isNaN(updateTime.getTime())) {
    throw new AppError('Invalid timestamp format.', 400);
  }

  const now = Date.now();
  if (now - updateTime.getTime() > MAX_LOCATION_AGE_MS) {
    throw new AppError(
      `Stale GPS update rejected. Location timestamp is older than ${Math.round(
        MAX_LOCATION_AGE_MS / 1000
      )} seconds.`,
      400
    );
  }

  if (
    ambulance.locationUpdatedAt &&
    updateTime.getTime() < new Date(ambulance.locationUpdatedAt).getTime()
  ) {
    throw new AppError('Out-of-order stale GPS update rejected.', 400);
  }

  ambulance.location = {
    type: 'Point',
    coordinates: coordCheck.coordinates,
  };
  if (typeof locationAccuracy === 'number' && Number.isFinite(locationAccuracy) && locationAccuracy >= 0) {
    ambulance.locationAccuracy = locationAccuracy;
  }
  ambulance.locationUpdatedAt = updateTime;
  await ambulance.save();

  // If ambulance is currently assigned to an active emergency, broadcast to authorized Socket.IO room
  if (ambulance.currentBookingId) {
    const emergency = await Emergency.findById(ambulance.currentBookingId).select('emergencyId').lean();
    if (emergency) {
      emitEmergencyEvent(emergency.emergencyId, 'emergency:ambulance_location', {
        ambulanceId: ambulance._id,
        vehicleNumber: ambulance.vehicleNumber,
        driverId: ambulance.assignedDriverId,
        location: ambulance.location,
        locationAccuracy: ambulance.locationAccuracy ?? null,
        locationUpdatedAt: ambulance.locationUpdatedAt,
      });
    }
  }

  res.status(200).json({
    status: 'success',
    message: 'Ambulance location updated.',
    data: {
      ambulanceId: ambulance._id,
      location: ambulance.location,
      locationUpdatedAt: ambulance.locationUpdatedAt,
    },
  });
});

/**
 * POST /api/providers/drivers
 */
const addDriver = catchAsync(async (req, res) => {
  const provider = await findProviderForUser(req.user.userId);
  if (!provider) {
    throw new AppError('Register your provider organization first.', 404);
  }

  const { name, phone, email, licenseDetails, userId, assignedAmbulanceId } = req.body;
  if (!name || !phone || !licenseDetails?.licenseNumber) {
    throw new AppError('name, phone, and licenseDetails.licenseNumber are required.', 400);
  }

  const driver = await Driver.create({
    providerId: provider._id,
    userId: userId || null,
    name: String(name).trim(),
    phone: String(phone).trim(),
    email: email ? String(email).trim().toLowerCase() : undefined,
    licenseDetails,
    assignedAmbulanceId: assignedAmbulanceId || null,
    verificationStatus:
      provider.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'PENDING',
    dutyStatus: 'OFF_DUTY',
    locationSharingEnabled: false,
  });

  if (assignedAmbulanceId) {
    await Ambulance.updateOne(
      { _id: assignedAmbulanceId, providerId: provider._id },
      { $set: { assignedDriverId: driver._id } }
    );
  }

  res.status(201).json({
    status: 'success',
    message: 'Driver registered successfully.',
    data: driver,
  });
});

/**
 * PATCH /api/providers/drivers/:id/duty
 */
const updateDriverDuty = catchAsync(async (req, res) => {
  const driver = await Driver.findById(req.params.id);
  if (!driver) throw new AppError('Driver not found.', 404);

  const provider = await EmergencyProvider.findById(driver.providerId);
  const isOwner = provider?.ownerUserId.toString() === req.user.userId;
  const isDriverSelf = driver.userId && driver.userId.toString() === req.user.userId;
  if (!isOwner && !isDriverSelf && req.user.role !== 'admin') {
    throw new AppError('Forbidden: Not authorized to update driver duty status.', 403);
  }

  const { dutyStatus, locationSharingEnabled } = req.body;
  if (dutyStatus !== undefined) {
    if (!DRIVER_DUTY_STATUSES.includes(dutyStatus)) {
      throw new AppError(`Invalid dutyStatus. Allowed: ${DRIVER_DUTY_STATUSES.join(', ')}`, 400);
    }
    driver.dutyStatus = dutyStatus;
    if (dutyStatus === 'OFF_DUTY') {
      driver.locationSharingEnabled = false;
    }
  }
  if (locationSharingEnabled !== undefined && driver.dutyStatus !== 'OFF_DUTY') {
    driver.locationSharingEnabled = Boolean(locationSharingEnabled);
  }

  await driver.save();

  res.status(200).json({
    status: 'success',
    message: 'Driver duty status updated.',
    data: driver,
  });
});

/**
 * POST /api/providers/medical-staff
 */
const addMedicalStaff = catchAsync(async (req, res) => {
  const provider = await findProviderForUser(req.user.userId);
  if (!provider) {
    throw new AppError('Provider organization not found.', 404);
  }

  const { userId, name, role = 'PARAMEDIC', qualification, licenseNumber, phone } = req.body;
  if (!name) {
    throw new AppError('Staff member name is required.', 400);
  }

  provider.medicalStaff.push({
    userId: userId || null,
    name: String(name).trim(),
    role,
    qualification,
    licenseNumber,
    phone,
    verified: provider.verificationStatus === 'VERIFIED',
  });

  await provider.save();

  res.status(201).json({
    status: 'success',
    message: 'Medical staff member added.',
    data: provider.medicalStaff,
  });
});

/**
 * GET /api/providers/emergency-requests
 * Only VERIFIED providers may receive real emergency requests.
 */
const getProviderEmergencyRequests = catchAsync(async (req, res) => {
  const provider = await findProviderForUser(req.user.userId);
  if (!provider) {
    throw new AppError('Provider organization not found.', 404);
  }

  if (provider.verificationStatus !== 'VERIFIED') {
    throw new AppError(
      `Forbidden: Provider verification status is ${provider.verificationStatus}. Only VERIFIED providers may receive emergency requests.`,
      403
    );
  }

  const [pendingOffers, assignedEmergencies] = await Promise.all([
    Emergency.find({
      status: { $in: ['REQUESTED', 'SEARCHING', 'PROVIDER_NOTIFIED'] },
      offeredProviders: {
        $elemMatch: { providerId: provider._id, status: 'PENDING' },
      },
    })
      .select(
        'emergencyId emergencyType priority requiredAmbulanceType pickupLocation manualAddress status createdAt offeredProviders'
      )
      .sort({ createdAt: -1 })
      .lean(),
    Emergency.find({
      assignedProviderId: provider._id,
      status: { $in: ['ACCEPTED', 'DISPATCHED', 'ON_THE_WAY', 'ARRIVED', 'PICKED_UP'] },
    })
      .select(
        'emergencyId emergencyType priority requiredAmbulanceType pickupLocation manualAddress status acceptedAt dispatchedAt arrivedAt arrivalVerification assignedAmbulanceId assignedDriverId createdAt'
      )
      .populate('assignedAmbulanceId', 'vehicleNumber ambulanceType location locationUpdatedAt')
      .populate('assignedDriverId', 'name phone dutyStatus')
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  const formattedOffers = pendingOffers.map((e) => {
    const offer = e.offeredProviders.find(
      (o) => o.providerId.toString() === provider._id.toString()
    );
    return {
      emergencyId: e.emergencyId,
      emergencyType: e.emergencyType,
      priority: e.priority,
      requiredAmbulanceType: e.requiredAmbulanceType,
      pickupLocation: e.pickupLocation,
      manualAddress: e.manualAddress,
      status: e.status,
      distanceMeters: offer?.distanceMeters ?? null,
      suggestedAmbulanceId: offer?.ambulanceId ?? null,
      requestedAt: e.createdAt,
    };
  });

  res.status(200).json({
    status: 'success',
    data: {
      pendingOffers: formattedOffers,
      assignedEmergencies,
    },
  });
});

/**
 * POST /api/providers/emergency-requests/:id/accept
 */
const acceptEmergencyRequest = catchAsync(async (req, res) => {
  const provider = await findProviderForUser(req.user.userId);
  if (!provider) {
    throw new AppError('Provider organization not found.', 404);
  }

  const { ambulanceId, driverId } = req.body || {};
  const { emergency, ambulance } = await atomicAcceptEmergency({
    emergencyId: req.params.id,
    provider,
    ambulanceId,
    driverId,
    actorId: req.user.userId,
    actorRole: req.user.role,
  });

  emitEmergencyEvent(emergency.emergencyId, 'emergency:status_updated', {
    status: emergency.status,
    assignedProvider: {
      id: provider._id,
      organizationName: provider.organizationName,
      phone: provider.contactDetails?.emergencyHotline || provider.contactDetails?.phone,
    },
    assignedAmbulance: {
      id: ambulance._id,
      vehicleNumber: ambulance.vehicleNumber,
      ambulanceType: ambulance.ambulanceType,
      location: ambulance.location,
    },
  });

  const patient = await User.findById(emergency.patientId).select('name').lean();
  await notifyEmergencyContacts({
    emergency,
    patient,
    eventTrigger: 'PROVIDER_ACCEPTED',
    extraMessage: `${provider.organizationName} (Vehicle ${ambulance.vehicleNumber}) has accepted.`,
  });

  // Send live FCM push notification to the patient's browser/mobile devices
  sendPushToUser(emergency.patientId, {
    title: '🚑 Ambulance Confirmed!',
    body: `${provider.organizationName} (${ambulance.vehicleNumber}, ${ambulance.ambulanceType}) accepted your emergency ${emergency.emergencyId}.`,
    data: {
      emergencyId: emergency.emergencyId,
      status: 'ACCEPTED',
      trackingLink: `/emergency-sos/${emergency.emergencyId}`,
    },
  }).catch(() => {});

  res.status(200).json({
    status: 'success',
    message: 'Emergency request accepted and ambulance atomically assigned.',
    data: {
      emergency,
      ambulance,
    },
  });
});

/**
 * POST /api/providers/emergency-requests/:id/reject
 */
const rejectEmergencyRequest = catchAsync(async (req, res) => {
  const provider = await findProviderForUser(req.user.userId);
  if (!provider) {
    throw new AppError('Provider organization not found.', 404);
  }

  const emergency = await Emergency.findOne({ emergencyId: req.params.id });
  if (!emergency) {
    throw new AppError('Emergency request not found.', 404);
  }

  const offer = emergency.offeredProviders.find(
    (o) => o.providerId.toString() === provider._id.toString() && o.status === 'PENDING'
  );
  if (!offer) {
    throw new AppError('No pending offer found for your organization on this emergency.', 404);
  }

  offer.status = 'REJECTED';
  offer.respondedAt = new Date();
  offer.rejectionReason = String(req.body?.reason || '').slice(0, 300);
  await emergency.save();

  await recordEmergencyEvent({
    emergencyId: emergency.emergencyId,
    emergencyRef: emergency._id,
    eventType: 'PROVIDER_REJECTED',
    previousStatus: emergency.status,
    newStatus: emergency.status,
    actorId: req.user.userId,
    actorRole: req.user.role,
    metadata: {
      providerId: provider._id,
      reason: offer.rejectionReason,
    },
  });

  // If no other PENDING offers remain, re-run matching excluding rejected providers
  const hasOtherPending = emergency.offeredProviders.some((o) => o.status === 'PENDING');
  if (!hasOtherPending && emergency.status === 'PROVIDER_NOTIFIED') {
    const excludeIds = emergency.offeredProviders.map((o) => o.providerId);
    const { matches } = await findEligibleAmbulances({
      coordinates: emergency.pickupLocation?.coordinates,
      requiredAmbulanceType: emergency.requiredAmbulanceType,
      excludeProviderIds: excludeIds,
    });

    if (matches.length > 0) {
      const next = matches[0];
      emergency.offeredProviders.push({
        providerId: next.provider._id,
        ambulanceId: next.ambulance._id,
        distanceMeters: next.distanceMeters,
        notifiedAt: new Date(),
        status: 'PENDING',
      });
      await emergency.save();
      emitProviderEvent(next.provider._id, 'provider:emergency_request', {
        emergencyId: emergency.emergencyId,
        emergencyType: emergency.emergencyType,
        pickupLocation: emergency.pickupLocation,
        distanceMeters: next.distanceMeters,
      });
    } else {
      const prev = emergency.status;
      emergency.status = 'NO_PROVIDER_AVAILABLE';
      await emergency.save();
      await recordEmergencyEvent({
        emergencyId: emergency.emergencyId,
        emergencyRef: emergency._id,
        eventType: 'NO_PROVIDER_AVAILABLE',
        previousStatus: prev,
        newStatus: 'NO_PROVIDER_AVAILABLE',
        actorRole: 'system',
      });
      emitEmergencyEvent(emergency.emergencyId, 'emergency:status_updated', {
        status: 'NO_PROVIDER_AVAILABLE',
      });
    }
  }

  res.status(200).json({
    status: 'success',
    message: 'Emergency request rejected.',
    data: { emergencyId: emergency.emergencyId, status: emergency.status },
  });
});

/**
 * PATCH /api/providers/emergencies/:id/status
 * Strictly validated emergency status transitions by assigned provider / driver / staff.
 */
const updateEmergencyStatus = catchAsync(async (req, res) => {
  const { status: newStatus, notes = '' } = req.body;
  if (!newStatus) {
    throw new AppError('Target status is required.', 400);
  }

  const emergency = await Emergency.findOne({ emergencyId: req.params.id });
  if (!emergency) {
    throw new AppError('Emergency not found.', 404);
  }

  const authCheck = await isAuthorizedForProviderEmergency(emergency, req.user);
  if (!authCheck.authorized) {
    throw new AppError(
      'Forbidden: Only the assigned provider or authorized crew can update this emergency.',
      403
    );
  }

  if (!isValidTransition(emergency.status, newStatus)) {
    throw new AppError(
      `Invalid status transition from ${emergency.status} to ${newStatus}.`,
      400
    );
  }

  const previousStatus = emergency.status;
  const now = new Date();
  emergency.status = newStatus;

  if (newStatus === 'DISPATCHED') emergency.dispatchedAt = now;
  if (newStatus === 'ARRIVED') emergency.arrivedAt = now;
  if (newStatus === 'PICKED_UP') emergency.pickedUpAt = now;
  if (newStatus === 'COMPLETED') {
    emergency.completedAt = now;
    if (emergency.handoffAccess?.active) {
      emergency.handoffAccess.active = false;
      emergency.handoffAccess.revokedAt = now;
    }
  }

  await emergency.save();

  if (newStatus === 'COMPLETED') {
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
  }

  await recordEmergencyEvent({
    emergencyId: emergency.emergencyId,
    emergencyRef: emergency._id,
    eventType: `STATUS_${newStatus}`,
    previousStatus,
    newStatus,
    actorId: req.user.userId,
    actorRole: authCheck.roleLabel,
    metadata: { notes: String(notes).slice(0, 500) },
  });

  emitEmergencyEvent(emergency.emergencyId, 'emergency:status_updated', {
    previousStatus,
    status: newStatus,
  });

  const statusPushMessages = {
    DISPATCHED: {
      title: '🚑 Ambulance Dispatched',
      body: `Your assigned ambulance has been dispatched for ${emergency.emergencyId}.`,
    },
    ON_THE_WAY: {
      title: '🚑 Ambulance On The Way',
      body: `Your ambulance is en route to your location for ${emergency.emergencyId}.`,
    },
    ARRIVED: {
      title: '📍 Ambulance Has Arrived',
      body: `The ambulance has arrived at the pickup location for ${emergency.emergencyId}.`,
    },
    PICKED_UP: {
      title: '🏥 Patient Picked Up',
      body: `Transport in progress for ${emergency.emergencyId}.`,
    },
    COMPLETED: {
      title: '✅ Emergency Trip Completed',
      body: `Emergency ${emergency.emergencyId} has been marked completed.`,
    },
  };

  if (statusPushMessages[newStatus]) {
    sendPushToUser(emergency.patientId, {
      ...statusPushMessages[newStatus],
      data: {
        emergencyId: emergency.emergencyId,
        status: newStatus,
        trackingLink: `/emergency-sos/${emergency.emergencyId}`,
      },
    }).catch(() => {});
  }

  if (newStatus === 'ARRIVED' || newStatus === 'COMPLETED') {
    const patient = await User.findById(emergency.patientId).select('name').lean();
    await notifyEmergencyContacts({
      emergency,
      patient,
      eventTrigger: newStatus === 'ARRIVED' ? 'AMBULANCE_ARRIVED' : 'TRIP_COMPLETED',
    });
  }

  res.status(200).json({
    status: 'success',
    message: `Emergency status updated to ${newStatus}.`,
    data: emergency,
  });
});

export {
  registerProvider,
  getMyProvider,
  updateProviderAvailability,
  addAmbulance,
  listAmbulances,
  updateAmbulance,
  updateAmbulanceLocation,
  addDriver,
  updateDriverDuty,
  addMedicalStaff,
  getProviderEmergencyRequests,
  acceptEmergencyRequest,
  rejectEmergencyRequest,
  updateEmergencyStatus,
};
