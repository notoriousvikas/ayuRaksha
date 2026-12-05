import { EmergencyProvider } from './models/emergency-provider.model.js';
import { Ambulance } from './models/ambulance.model.js';
import { Driver } from './models/driver.model.js';
import { AmbulanceAssignment } from './models/ambulance-assignment.model.js';
import { AmbulanceLocation } from './models/ambulance-location.model.js';
import {
  EmergencyTrip,
  ACTIVE_TRIP_STATUSES,
  TRIP_STATUSES,
} from './models/emergency-trip.model.js';
import { TripStatusHistory } from './models/trip-status-history.model.js';
import { Emergency } from '../emergency/models/emergency.model.js';
import { User } from '../users/user.model.js';
import {
  generateSecureTempPassword,
  assignDriverToAmbulance,
  createTripForEmergency,
  transitionTripStatus,
} from './services/fleet.service.js';
import { validateCoordinates } from '../emergency/services/emergency-state.service.js';
import { emitDriverEvent, emitProviderEvent } from '../../realtime/socket.js';
import { AppError, catchAsync } from '../../middleware/error.middleware.js';

const LOCATION_STALE_SECONDS = Number(process.env.PROVIDER_GPS_STALE_SECONDS || 300);

async function requireProvider(req) {
  if (req.user.role === 'driver') {
    throw new AppError('Forbidden: Drivers cannot access provider administration endpoints.', 403);
  }
  const provider = await EmergencyProvider.findOne({ ownerUserId: req.user.userId });
  if (!provider) {
    throw new AppError('Provider organization not found.', 404);
  }
  return provider;
}

/**
 * GET /api/providers/overview
 * Real-time operational metrics for the Provider Dashboard Overview Cards.
 */
const getProviderOverview = catchAsync(async (req, res) => {
  const provider = await requireProvider(req);

  const [ambulances, drivers, completedTrips, activeTrips, pendingOffers, activeEmergencies] =
    await Promise.all([
      Ambulance.find({ providerId: provider._id })
        .populate('assignedDriverId', 'name phone dutyStatus isAvailable isActive lastSeenAt')
        .populate('currentTripId', 'tripId emergencyId status priority emergencyType pickupAddress destinationHospital')
        .lean(),
      Driver.find({ providerId: provider._id }).lean(),
      EmergencyTrip.countDocuments({ providerId: provider._id, status: 'COMPLETED' }),
      EmergencyTrip.find({
        providerId: provider._id,
        status: { $in: ACTIVE_TRIP_STATUSES },
      })
        .populate('ambulanceId', 'vehicleNumber ambulanceCode ambulanceType location locationUpdatedAt')
        .populate('driverId', 'name phone dutyStatus')
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
      Emergency.countDocuments({
        status: { $in: ['REQUESTED', 'SEARCHING', 'PROVIDER_NOTIFIED'] },
        offeredProviders: { $elemMatch: { providerId: provider._id, status: 'PENDING' } },
      }),
      Emergency.countDocuments({
        assignedProviderId: provider._id,
        status: { $in: ['ACCEPTED', 'DISPATCHED', 'ON_THE_WAY', 'ARRIVED', 'PICKED_UP'] },
      }),
    ]);

  const now = Date.now();
  const staleCutoffMs = LOCATION_STALE_SECONDS * 1000;

  let availableAmbulances = 0;
  let onDutyAmbulances = 0;
  let respondingAmbulances = 0;
  let offlineAmbulances = 0;

  for (const amb of ambulances) {
    if (!amb.isActive || amb.availability === 'OFFLINE' || amb.availability === 'MAINTENANCE') {
      offlineAmbulances++;
    } else if (amb.availability === 'BUSY' || amb.currentTripId || amb.currentBookingId) {
      respondingAmbulances++;
      onDutyAmbulances++;
    } else if (amb.availability === 'AVAILABLE') {
      availableAmbulances++;
      onDutyAmbulances++;
    }
  }

  const enrichedAmbulances = ambulances.map((amb) => {
    const updatedAtMs = amb.locationUpdatedAt ? new Date(amb.locationUpdatedAt).getTime() : 0;
    const isLocationLive = Boolean(updatedAtMs && now - updatedAtMs <= staleCutoffMs);
    return {
      ...amb,
      isLocationLive,
    };
  });

  res.status(200).json({
    status: 'success',
    data: {
      metrics: {
        totalAmbulances: ambulances.length,
        availableAmbulances,
        onDutyAmbulances,
        respondingAmbulances,
        offlineAmbulances,
        totalDrivers: drivers.length,
        activeDrivers: drivers.filter((d) => d.isActive !== false).length,
        onDutyDrivers: drivers.filter((d) => d.dutyStatus !== 'OFF_DUTY').length,
        completedTrips,
        activeTripsCount: activeTrips.length,
        activeEmergencyRequests: pendingOffers + activeEmergencies,
        pendingOffersCount: pendingOffers,
      },
      ambulances: enrichedAmbulances,
      activeTrips,
    },
  });
});

/**
 * PATCH /api/providers/profile
 * Update organization profile, contact details, base location, and operating hours.
 */
const updateProviderProfile = catchAsync(async (req, res) => {
  const provider = await requireProvider(req);
  const { organizationName, contactDetails, baseLocation, operatingHours, serviceAreas } =
    req.body || {};

  if (organizationName) {
    provider.organizationName = String(organizationName).trim();
  }
  if (contactDetails && typeof contactDetails === 'object') {
    provider.contactDetails = {
      ...provider.contactDetails?.toObject?.(),
      ...contactDetails,
    };
  }
  if (baseLocation?.coordinates) {
    const check = validateCoordinates(baseLocation.coordinates);
    if (!check.valid) throw new AppError(check.error, 400);
    provider.baseLocation = { type: 'Point', coordinates: check.coordinates };
  }
  if (operatingHours) provider.operatingHours = operatingHours;
  if (Array.isArray(serviceAreas)) provider.serviceAreas = serviceAreas;

  await provider.save();

  res.status(200).json({
    status: 'success',
    message: 'Provider profile updated.',
    data: provider,
  });
});

/**
 * GET /api/providers/ambulances/:id
 * Detailed ambulance view: vehicle info, driver, active trip, recent trips, assignment history.
 */
const getAmbulanceDetail = catchAsync(async (req, res) => {
  const provider = await requireProvider(req);
  const ambulance = await Ambulance.findOne({
    _id: req.params.id,
    providerId: provider._id,
  })
    .populate('assignedDriverId', 'name phone email dutyStatus isAvailable isActive lastSeenAt')
    .populate('currentTripId')
    .lean();

  if (!ambulance) {
    throw new AppError('Ambulance not found.', 404);
  }

  const [recentTrips, assignments, recentLocations] = await Promise.all([
    EmergencyTrip.find({ ambulanceId: ambulance._id, providerId: provider._id })
      .populate('driverId', 'name phone')
      .sort({ createdAt: -1 })
      .limit(15)
      .lean(),
    AmbulanceAssignment.find({ ambulanceId: ambulance._id, providerId: provider._id })
      .populate('driverId', 'name phone')
      .sort({ assignedAt: -1 })
      .limit(10)
      .lean(),
    AmbulanceLocation.find({ ambulanceId: ambulance._id })
      .sort({ recordedAt: -1 })
      .limit(50)
      .lean(),
  ]);

  const isLocationLive = Boolean(
    ambulance.locationUpdatedAt &&
      Date.now() - new Date(ambulance.locationUpdatedAt).getTime() <=
        LOCATION_STALE_SECONDS * 1000
  );

  res.status(200).json({
    status: 'success',
    data: {
      ambulance: { ...ambulance, isLocationLive },
      recentTrips,
      assignments,
      recentLocations: recentLocations.reverse(),
    },
  });
});

/**
 * GET /api/providers/ambulances/:id/locations
 * Paginated GPS location history for a specific ambulance.
 */
const getAmbulanceLocationHistory = catchAsync(async (req, res) => {
  const provider = await requireProvider(req);
  const ambulance = await Ambulance.findOne({
    _id: req.params.id,
    providerId: provider._id,
  }).lean();
  if (!ambulance) {
    throw new AppError('Ambulance not found.', 404);
  }

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
  const skip = (page - 1) * limit;

  const filter = { ambulanceId: ambulance._id };
  if (req.query.tripId) {
    const trip = await EmergencyTrip.findOne({
      tripId: req.query.tripId,
      providerId: provider._id,
    }).lean();
    if (trip) filter.tripId = trip._id;
  }

  const [locations, total] = await Promise.all([
    AmbulanceLocation.find(filter)
      .sort({ recordedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    AmbulanceLocation.countDocuments(filter),
  ]);

  res.status(200).json({
    status: 'success',
    results: locations.length,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    data: locations,
  });
});

/**
 * GET /api/providers/drivers
 * List all drivers belonging to this provider with account status, duty status, and trip counts.
 */
const listDrivers = catchAsync(async (req, res) => {
  const provider = await requireProvider(req);

  const drivers = await Driver.find({ providerId: provider._id })
    .populate('assignedAmbulanceId', 'vehicleNumber ambulanceCode ambulanceType availability')
    .populate('userId', 'email isActive mustChangePassword')
    .populate('currentTripId', 'tripId emergencyId status priority')
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({
    status: 'success',
    results: drivers.length,
    data: drivers,
  });
});

/**
 * PATCH /api/providers/drivers/:id
 * Edit driver profile, assign/unassign ambulance, or activate/deactivate driver account.
 */
const updateDriver = catchAsync(async (req, res) => {
  const provider = await requireProvider(req);
  const driver = await Driver.findOne({ _id: req.params.id, providerId: provider._id });
  if (!driver) {
    throw new AppError('Driver not found under your organization.', 404);
  }

  const { name, phone, licenseDetails, isActive, assignedAmbulanceId } = req.body || {};

  if (name !== undefined) driver.name = String(name).trim();
  if (phone !== undefined) driver.phone = String(phone).trim();
  if (licenseDetails && typeof licenseDetails === 'object') {
    driver.licenseDetails = {
      ...driver.licenseDetails?.toObject?.(),
      ...licenseDetails,
    };
  }

  if (isActive !== undefined) {
    const nextActive = Boolean(isActive);
    driver.isActive = nextActive;

    if (!nextActive) {
      driver.dutyStatus = 'OFF_DUTY';
      driver.isAvailable = false;
      driver.locationSharingEnabled = false;

      if (driver.assignedAmbulanceId) {
        const amb = await Ambulance.findOne({
          _id: driver.assignedAmbulanceId,
          providerId: provider._id,
        });
        if (amb && !amb.currentTripId && !amb.currentBookingId) {
          amb.availability = 'OFFLINE';
          await amb.save();
        }
      }

      emitDriverEvent(driver._id, 'driver:account_deactivated', {
        message: 'Your driver account has been deactivated by your provider.',
      });
    }

    if (driver.userId) {
      await User.updateOne({ _id: driver.userId }, { $set: { isActive: nextActive } });
    }
  }

  await driver.save();

  if (assignedAmbulanceId !== undefined) {
    if (assignedAmbulanceId === null || assignedAmbulanceId === '') {
      if (driver.assignedAmbulanceId) {
        const prevAmb = await Ambulance.findOne({
          _id: driver.assignedAmbulanceId,
          providerId: provider._id,
        });
        if (prevAmb) {
          await assignDriverToAmbulance({
            providerId: provider._id,
            ambulance: prevAmb,
            driverId: null,
            actorUserId: req.user.userId,
          });
        }
      }
    } else {
      const targetAmb = await Ambulance.findOne({
        _id: assignedAmbulanceId,
        providerId: provider._id,
      });
      if (!targetAmb) {
        throw new AppError('Target ambulance not found under your organization.', 404);
      }
      await assignDriverToAmbulance({
        providerId: provider._id,
        ambulance: targetAmb,
        driverId: driver._id,
        actorUserId: req.user.userId,
      });
    }
  }

  const refreshed = await Driver.findById(driver._id)
    .populate('assignedAmbulanceId', 'vehicleNumber ambulanceCode ambulanceType availability')
    .populate('userId', 'email isActive mustChangePassword')
    .lean();

  res.status(200).json({
    status: 'success',
    message: 'Driver updated.',
    data: refreshed,
  });
});

/**
 * POST /api/providers/drivers/:id/reset-password
 * Securely generate a new temporary password for a driver account (returned once, stored hashed).
 */
const resetDriverPassword = catchAsync(async (req, res) => {
  const provider = await requireProvider(req);
  const driver = await Driver.findOne({ _id: req.params.id, providerId: provider._id });
  if (!driver) {
    throw new AppError('Driver not found under your organization.', 404);
  }
  if (!driver.userId) {
    throw new AppError(
      'This driver does not have a linked login account. Create a driver with an email to provision credentials.',
      400
    );
  }

  const user = await User.findById(driver.userId);
  if (!user) {
    throw new AppError('Associated driver user account not found.', 404);
  }

  const temporaryPassword = generateSecureTempPassword();
  user.password = temporaryPassword;
  user.mustChangePassword = true;
  await user.save();

  res.status(200).json({
    status: 'success',
    message:
      'Temporary password generated. Share it securely with the driver; it will not be shown again.',
    data: {
      driverId: driver._id,
      email: user.email,
      temporaryPassword,
      mustChangePassword: true,
    },
  });
});

/**
 * GET /api/providers/trips
 * Paginated trip management list for the provider (Active, Completed, Cancelled, or All).
 */
const listProviderTrips = catchAsync(async (req, res) => {
  const provider = await requireProvider(req);

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const skip = (page - 1) * limit;

  const filter = { providerId: provider._id };
  if (req.query.scope === 'active') {
    filter.status = { $in: ACTIVE_TRIP_STATUSES };
  } else if (req.query.scope === 'history') {
    filter.status = { $in: ['COMPLETED', 'CANCELLED'] };
  } else if (req.query.status && TRIP_STATUSES.includes(req.query.status)) {
    filter.status = req.query.status;
  }

  if (req.query.ambulanceId) filter.ambulanceId = req.query.ambulanceId;
  if (req.query.driverId) filter.driverId = req.query.driverId;

  const [trips, total] = await Promise.all([
    EmergencyTrip.find(filter)
      .populate('ambulanceId', 'vehicleNumber ambulanceCode ambulanceType location locationUpdatedAt')
      .populate('driverId', 'name phone dutyStatus')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    EmergencyTrip.countDocuments(filter),
  ]);

  res.status(200).json({
    status: 'success',
    results: trips.length,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    data: trips,
  });
});

/**
 * GET /api/providers/trips/:tripId
 * Detailed trip view with TripStatusHistory and AmbulanceLocation route trail.
 */
const getProviderTripDetail = catchAsync(async (req, res) => {
  const provider = await requireProvider(req);
  const trip = await EmergencyTrip.findOne({
    tripId: req.params.tripId,
    providerId: provider._id,
  })
    .populate('ambulanceId', 'vehicleNumber ambulanceCode ambulanceType location locationUpdatedAt')
    .populate('driverId', 'name phone dutyStatus')
    .lean();

  if (!trip) {
    throw new AppError('Trip not found.', 404);
  }

  const [statusHistory, locationHistory] = await Promise.all([
    TripStatusHistory.find({ tripId: trip._id }).sort({ timestamp: 1 }).lean(),
    AmbulanceLocation.find({ tripId: trip._id })
      .sort({ recordedAt: 1 })
      .limit(500)
      .lean(),
  ]);

  res.status(200).json({
    status: 'success',
    data: {
      trip,
      statusHistory,
      locationHistory,
    },
  });
});

/**
 * POST /api/providers/trips
 * Manually dispatch a new emergency trip to an available ambulance & driver.
 */
const createProviderTrip = catchAsync(async (req, res) => {
  const provider = await requireProvider(req);
  const {
    ambulanceId,
    driverId,
    emergencyId,
    emergencyType = 'OTHER_MEDICAL_EMERGENCY',
    priority = 'HIGH',
    pickupAddress = '',
    pickupCoordinates,
    destinationHospital,
    patientSummary,
  } = req.body || {};

  if (!ambulanceId) {
    throw new AppError('ambulanceId is required to dispatch a trip.', 400);
  }

  const ambulance = await Ambulance.findOne({
    _id: ambulanceId,
    providerId: provider._id,
  });
  if (!ambulance) {
    throw new AppError('Ambulance not found.', 404);
  }
  if (ambulance.currentTripId) {
    throw new AppError('Ambulance is already assigned to an active trip.', 409);
  }

  const resolvedDriverId = driverId || ambulance.assignedDriverId;
  let driver = null;
  if (resolvedDriverId) {
    driver = await Driver.findOne({ _id: resolvedDriverId, providerId: provider._id });
    if (!driver) {
      throw new AppError('Driver not found under your organization.', 404);
    }
  }

  let emergency = null;
  if (emergencyId) {
    emergency = await Emergency.findOne({
      emergencyId,
      assignedProviderId: provider._id,
    });
  }

  let pickupLocation = emergency?.pickupLocation;
  if (!pickupLocation && pickupCoordinates) {
    const check = validateCoordinates(pickupCoordinates);
    if (!check.valid) throw new AppError(check.error, 400);
    pickupLocation = { type: 'Point', coordinates: check.coordinates };
  }

  let validHospital = undefined;
  if (destinationHospital && typeof destinationHospital === 'object') {
    let hospLoc;
    if (destinationHospital.coordinates) {
      const check = validateCoordinates(destinationHospital.coordinates);
      if (!check.valid) throw new AppError(check.error, 400);
      hospLoc = { type: 'Point', coordinates: check.coordinates };
    }
    validHospital = {
      name: String(destinationHospital.name || '').trim(),
      address: String(destinationHospital.address || '').trim(),
      phone: String(destinationHospital.phone || '').trim(),
      location: hospLoc,
    };
  }

  const trip = await createTripForEmergency({
    emergency: emergency || {
      emergencyType,
      priority,
      pickupLocation,
      manualAddress: pickupAddress,
      description: patientSummary?.notes || '',
    },
    provider,
    ambulance,
    driver,
    destinationHospital: validHospital,
    actorUserId: req.user.userId,
    actorRole: 'provider_owner',
  });

  if (patientSummary?.displayName || patientSummary?.contactPhone) {
    trip.patientSummary = {
      displayName: patientSummary.displayName || trip.patientSummary.displayName,
      contactPhone: patientSummary.contactPhone || trip.patientSummary.contactPhone,
      notes: patientSummary.notes || trip.patientSummary.notes,
    };
    await trip.save();
  }

  res.status(201).json({
    status: 'success',
    message: 'Emergency trip dispatched.',
    data: trip,
  });
});

/**
 * PATCH /api/providers/trips/:tripId/status
 * Allow provider dispatchers to advance or cancel a trip.
 */
const updateProviderTripStatus = catchAsync(async (req, res) => {
  const provider = await requireProvider(req);
  const { status: newStatus, notes = '' } = req.body || {};

  if (!newStatus || !TRIP_STATUSES.includes(newStatus)) {
    throw new AppError(`Invalid status. Allowed: ${TRIP_STATUSES.join(', ')}`, 400);
  }

  const trip = await EmergencyTrip.findOne({
    tripId: req.params.tripId,
    providerId: provider._id,
  });
  if (!trip) {
    throw new AppError('Trip not found.', 404);
  }

  const updated = await transitionTripStatus({
    trip,
    newStatus,
    actorUserId: req.user.userId,
    actorRole: 'provider_owner',
    notes,
  });

  if (newStatus === 'CANCELLED' && updated.driverId) {
    emitDriverEvent(updated.driverId, 'driver:trip_cancelled', {
      tripId: updated.tripId,
      reason: notes || 'Cancelled by dispatch center',
    });
  }

  res.status(200).json({
    status: 'success',
    message: `Trip ${updated.tripId} updated to ${newStatus}.`,
    data: updated,
  });
});

/**
 * PATCH /api/providers/trips/:tripId/hospital
 * Set or update destination hospital on an active trip.
 */
const updateProviderTripHospital = catchAsync(async (req, res) => {
  const provider = await requireProvider(req);
  const { name, address, phone, coordinates } = req.body || {};

  const trip = await EmergencyTrip.findOne({
    tripId: req.params.tripId,
    providerId: provider._id,
  });
  if (!trip) {
    throw new AppError('Trip not found.', 404);
  }

  let hospLoc = trip.destinationHospital?.location;
  if (coordinates) {
    const check = validateCoordinates(coordinates);
    if (!check.valid) throw new AppError(check.error, 400);
    hospLoc = { type: 'Point', coordinates: check.coordinates };
  }

  trip.destinationHospital = {
    name: name !== undefined ? String(name).trim() : trip.destinationHospital?.name || '',
    address:
      address !== undefined ? String(address).trim() : trip.destinationHospital?.address || '',
    phone: phone !== undefined ? String(phone).trim() : trip.destinationHospital?.phone || '',
    location: hospLoc,
  };
  await trip.save();

  if (trip.driverId) {
    emitDriverEvent(trip.driverId, 'driver:trip_updated', {
      tripId: trip.tripId,
      destinationHospital: trip.destinationHospital,
    });
  }
  emitProviderEvent(provider._id, 'fleet:trip_updated', {
    tripId: trip.tripId,
    destinationHospital: trip.destinationHospital,
  });

  res.status(200).json({
    status: 'success',
    message: 'Destination hospital updated.',
    data: trip,
  });
});

/**
 * GET /api/providers/analytics
 * Operational reports and analytics for the provider fleet.
 */
const getProviderAnalytics = catchAsync(async (req, res) => {
  const provider = await requireProvider(req);

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [trips, ambulances, drivers] = await Promise.all([
    EmergencyTrip.find({ providerId: provider._id, createdAt: { $gte: thirtyDaysAgo } })
      .populate('driverId', 'name')
      .populate('ambulanceId', 'vehicleNumber ambulanceType')
      .lean(),
    Ambulance.find({ providerId: provider._id }).lean(),
    Driver.find({ providerId: provider._id }).lean(),
  ]);

  const statusBreakdown = {};
  const emergencyTypeBreakdown = {};
  const dailyMap = {};
  let totalResponseMs = 0;
  let responseCount = 0;
  let totalTripDurationMs = 0;
  let durationCount = 0;

  for (const t of trips) {
    statusBreakdown[t.status] = (statusBreakdown[t.status] || 0) + 1;
    emergencyTypeBreakdown[t.emergencyType] =
      (emergencyTypeBreakdown[t.emergencyType] || 0) + 1;

    const dayKey = new Date(t.createdAt).toISOString().slice(0, 10);
    dailyMap[dayKey] = (dailyMap[dayKey] || 0) + 1;

    if (t.assignedAt && t.arrivedAtPickupAt) {
      const diff = new Date(t.arrivedAtPickupAt).getTime() - new Date(t.assignedAt).getTime();
      if (diff >= 0) {
        totalResponseMs += diff;
        responseCount++;
      }
    }
    if (t.assignedAt && t.completedAt) {
      const diff = new Date(t.completedAt).getTime() - new Date(t.assignedAt).getTime();
      if (diff >= 0) {
        totalTripDurationMs += diff;
        durationCount++;
      }
    }
  }

  const driverPerformance = drivers
    .map((d) => {
      const driverTrips = trips.filter(
        (t) => t.driverId && t.driverId._id?.toString() === d._id.toString()
      );
      const completed = driverTrips.filter((t) => t.status === 'COMPLETED').length;
      return {
        driverId: d._id,
        name: d.name,
        dutyStatus: d.dutyStatus,
        isActive: d.isActive !== false,
        tripsLast30Days: driverTrips.length,
        completedLast30Days: completed,
        totalCompletedTrips: d.completedTripsCount || completed,
      };
    })
    .sort((a, b) => b.completedLast30Days - a.completedLast30Days);

  const ambulanceUtilization = ambulances.map((a) => {
    const ambTrips = trips.filter(
      (t) => t.ambulanceId && t.ambulanceId._id?.toString() === a._id.toString()
    );
    return {
      ambulanceId: a._id,
      vehicleNumber: a.vehicleNumber,
      ambulanceType: a.ambulanceType,
      availability: a.availability,
      maintenanceStatus: a.maintenanceStatus || 'OPERATIONAL',
      tripsLast30Days: ambTrips.length,
      completedLast30Days: ambTrips.filter((t) => t.status === 'COMPLETED').length,
    };
  });

  const dailyVolume = Object.entries(dailyMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));

  res.status(200).json({
    status: 'success',
    data: {
      periodDays: 30,
      summary: {
        totalTrips: trips.length,
        completedTrips: statusBreakdown.COMPLETED || 0,
        cancelledTrips: statusBreakdown.CANCELLED || 0,
        activeTrips: trips.filter((t) => ACTIVE_TRIP_STATUSES.includes(t.status)).length,
        completionRate:
          trips.length > 0
            ? Math.round(((statusBreakdown.COMPLETED || 0) / trips.length) * 100)
            : 0,
        avgPickupResponseMinutes:
          responseCount > 0 ? Math.round((totalResponseMs / responseCount / 60000) * 10) / 10 : null,
        avgTripDurationMinutes:
          durationCount > 0
            ? Math.round((totalTripDurationMs / durationCount / 60000) * 10) / 10
            : null,
      },
      statusBreakdown,
      emergencyTypeBreakdown,
      dailyVolume,
      driverPerformance,
      ambulanceUtilization,
    },
  });
});

export {
  getProviderOverview,
  updateProviderProfile,
  getAmbulanceDetail,
  getAmbulanceLocationHistory,
  listDrivers,
  updateDriver,
  resetDriverPassword,
  listProviderTrips,
  getProviderTripDetail,
  createProviderTrip,
  updateProviderTripStatus,
  updateProviderTripHospital,
  getProviderAnalytics,
};
