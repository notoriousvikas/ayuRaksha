import { Driver, DRIVER_DUTY_STATUSES } from '../providers/models/driver.model.js';
import { Ambulance } from '../providers/models/ambulance.model.js';
import { EmergencyProvider } from '../providers/models/emergency-provider.model.js';
import {
  EmergencyTrip,
  ACTIVE_TRIP_STATUSES,
  TRIP_STATUSES,
} from '../providers/models/emergency-trip.model.js';
import { TripStatusHistory } from '../providers/models/trip-status-history.model.js';
import { AmbulanceLocation } from '../providers/models/ambulance-location.model.js';
import { User } from '../users/user.model.js';
import {
  recordAmbulanceGpsUpdate,
  transitionTripStatus,
} from '../providers/services/fleet.service.js';
import { validateCoordinates } from '../emergency/services/emergency-state.service.js';
import { emitProviderEvent } from '../../realtime/socket.js';
import { AppError, catchAsync } from '../../middleware/error.middleware.js';

/**
 * Resolve and validate the authenticated, active driver record.
 * Never trusts client-supplied driverId or providerId.
 */
async function requireActiveDriver(userId) {
  const user = await User.findById(userId).select('isActive mustChangePassword email name role');
  if (!user || user.isActive === false) {
    throw new AppError('Your driver account has been deactivated.', 403);
  }
  const driver = await Driver.findOne({ userId });
  if (!driver) {
    throw new AppError(
      'Driver profile not found. Please contact your ambulance provider.',
      404
    );
  }
  if (!driver.isActive) {
    throw new AppError(
      'Your driver profile is currently deactivated by your provider.',
      403
    );
  }
  return { driver, user };
}

/**
 * GET /api/driver/me
 * Complete driver dashboard bootstrap: profile, provider info, assigned ambulance,
 * active trip, today's completed count, and account security flags.
 */
const getDriverDashboard = catchAsync(async (req, res) => {
  const { driver, user } = await requireActiveDriver(req.user.userId);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [provider, ambulance, activeTrip, todayCompletedTrips, totalCompletedTrips] =
    await Promise.all([
      EmergencyProvider.findById(driver.providerId)
        .select('providerId organizationName contactDetails verificationStatus')
        .lean(),
      driver.assignedAmbulanceId
        ? Ambulance.findOne({
            _id: driver.assignedAmbulanceId,
            providerId: driver.providerId,
          }).lean()
        : null,
      EmergencyTrip.findOne({
        driverId: driver._id,
        status: { $in: ACTIVE_TRIP_STATUSES },
      })
        .sort({ createdAt: -1 })
        .lean(),
      EmergencyTrip.countDocuments({
        driverId: driver._id,
        status: 'COMPLETED',
        completedAt: { $gte: startOfToday },
      }),
      EmergencyTrip.countDocuments({
        driverId: driver._id,
        status: 'COMPLETED',
      }),
    ]);

  let activeTripHistory = [];
  if (activeTrip) {
    activeTripHistory = await TripStatusHistory.find({ tripId: activeTrip._id })
      .sort({ timestamp: 1 })
      .lean();
  }

  res.status(200).json({
    status: 'success',
    data: {
      driver,
      account: {
        email: user.email,
        mustChangePassword: Boolean(user.mustChangePassword),
        isActive: user.isActive !== false,
      },
      provider,
      ambulance,
      activeTrip: activeTrip
        ? { ...activeTrip, statusHistory: activeTripHistory }
        : null,
      stats: {
        todayCompletedTrips,
        totalCompletedTrips,
      },
    },
  });
});

/**
 * PATCH /api/driver/duty
 * Start duty, end duty, toggle availability, and location sharing.
 */
const updateMyDuty = catchAsync(async (req, res) => {
  const { driver } = await requireActiveDriver(req.user.userId);
  const { dutyStatus, isAvailable, locationSharingEnabled } = req.body || {};

  const activeTrip = await EmergencyTrip.findOne({
    driverId: driver._id,
    status: { $in: ACTIVE_TRIP_STATUSES },
  }).lean();

  if (dutyStatus !== undefined) {
    if (!DRIVER_DUTY_STATUSES.includes(dutyStatus)) {
      throw new AppError(
        `Invalid dutyStatus. Allowed: ${DRIVER_DUTY_STATUSES.join(', ')}`,
        400
      );
    }
    if (dutyStatus === 'OFF_DUTY' && activeTrip) {
      throw new AppError(
        'Cannot end duty while you have an active emergency trip in progress.',
        409
      );
    }

    driver.dutyStatus = dutyStatus;
    if (dutyStatus === 'ON_DUTY') {
      driver.lastDutyStartedAt = new Date();
      driver.isAvailable = isAvailable !== undefined ? Boolean(isAvailable) : true;
      driver.locationSharingEnabled =
        locationSharingEnabled !== undefined ? Boolean(locationSharingEnabled) : true;
    } else if (dutyStatus === 'OFF_DUTY') {
      driver.lastDutyEndedAt = new Date();
      driver.isAvailable = false;
      driver.locationSharingEnabled = false;
    }
  } else {
    if (isAvailable !== undefined) {
      if (Boolean(isAvailable) && driver.dutyStatus === 'OFF_DUTY') {
        throw new AppError('Start duty before marking yourself available.', 400);
      }
      if (Boolean(isAvailable) && activeTrip) {
        throw new AppError('Cannot mark available while on an active trip.', 409);
      }
      driver.isAvailable = Boolean(isAvailable);
    }
    if (locationSharingEnabled !== undefined && driver.dutyStatus !== 'OFF_DUTY') {
      driver.locationSharingEnabled = Boolean(locationSharingEnabled);
    }
  }

  driver.lastSeenAt = new Date();
  await driver.save();

  // Synchronize assigned ambulance availability safely
  let updatedAmbulance = null;
  if (driver.assignedAmbulanceId) {
    const ambulance = await Ambulance.findOne({
      _id: driver.assignedAmbulanceId,
      providerId: driver.providerId,
      assignedDriverId: driver._id,
    });

    if (ambulance && !ambulance.currentBookingId && !ambulance.currentTripId) {
      if (driver.dutyStatus === 'OFF_DUTY') {
        ambulance.availability = 'OFFLINE';
      } else if (
        driver.dutyStatus === 'ON_DUTY' &&
        driver.isAvailable &&
        ambulance.isActive &&
        ambulance.maintenanceStatus === 'OPERATIONAL'
      ) {
        ambulance.availability = 'AVAILABLE';
      } else if (driver.dutyStatus === 'ON_DUTY' && !driver.isAvailable) {
        ambulance.availability = 'OFFLINE';
      }
      await ambulance.save();
      updatedAmbulance = ambulance;
    }
  }

  emitProviderEvent(driver.providerId, 'fleet:driver_status', {
    driverId: driver._id,
    driverName: driver.name,
    dutyStatus: driver.dutyStatus,
    isAvailable: driver.isAvailable,
    locationSharingEnabled: driver.locationSharingEnabled,
    ambulanceId: updatedAmbulance?._id || driver.assignedAmbulanceId,
    ambulanceAvailability: updatedAmbulance?.availability || null,
  });

  res.status(200).json({
    status: 'success',
    message: 'Duty status updated.',
    data: {
      driver,
      ambulance: updatedAmbulance,
    },
  });
});

/**
 * POST /api/driver/location
 * Authenticated on-duty driver submits live GPS coordinates for their assigned ambulance.
 */
const submitDriverLocation = catchAsync(async (req, res) => {
  const { driver } = await requireActiveDriver(req.user.userId);

  if (driver.dutyStatus === 'OFF_DUTY' || !driver.locationSharingEnabled) {
    throw new AppError(
      'Location updates are disabled while you are OFF_DUTY or location sharing is off.',
      403
    );
  }

  if (!driver.assignedAmbulanceId) {
    throw new AppError(
      'No ambulance is currently assigned to your account.',
      400
    );
  }

  const ambulance = await Ambulance.findOne({
    _id: driver.assignedAmbulanceId,
    providerId: driver.providerId,
    assignedDriverId: driver._id,
  });
  if (!ambulance) {
    throw new AppError(
      'Forbidden: You are no longer the assigned driver for this ambulance.',
      403
    );
  }

  const { latitude, longitude, coordinates, accuracy, speed, heading, timestamp } =
    req.body || {};

  const resolvedCoords =
    Array.isArray(coordinates) && coordinates.length === 2
      ? coordinates
      : [Number(longitude), Number(latitude)];

  const result = await recordAmbulanceGpsUpdate({
    ambulance,
    driver,
    coordinates: resolvedCoords,
    accuracy: accuracy != null ? Number(accuracy) : null,
    speed: speed != null ? Number(speed) : null,
    heading: heading != null ? Number(heading) : null,
    timestamp,
  });

  res.status(200).json({
    status: 'success',
    message: 'Live GPS location recorded.',
    data: result,
  });
});

/**
 * GET /api/driver/trips
 * List ONLY trips assigned to the authenticated driver (paginated).
 */
const listMyTrips = catchAsync(async (req, res) => {
  const { driver } = await requireActiveDriver(req.user.userId);

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const skip = (page - 1) * limit;

  const filter = { driverId: driver._id };
  if (req.query.scope === 'active') {
    filter.status = { $in: ACTIVE_TRIP_STATUSES };
  } else if (req.query.scope === 'history') {
    filter.status = { $in: ['COMPLETED', 'CANCELLED'] };
  } else if (req.query.status && TRIP_STATUSES.includes(req.query.status)) {
    filter.status = req.query.status;
  }

  const [trips, total] = await Promise.all([
    EmergencyTrip.find(filter)
      .populate('ambulanceId', 'vehicleNumber ambulanceCode ambulanceType')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    EmergencyTrip.countDocuments(filter),
  ]);

  res.status(200).json({
    status: 'success',
    results: trips.length,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
    data: trips,
  });
});

/**
 * GET /api/driver/trips/:tripId
 * Get single trip details owned by this driver, including status timeline & GPS trail.
 */
const getMyTripDetail = catchAsync(async (req, res) => {
  const { driver } = await requireActiveDriver(req.user.userId);

  const trip = await EmergencyTrip.findOne({
    tripId: req.params.tripId,
    driverId: driver._id,
  })
    .populate('ambulanceId', 'vehicleNumber ambulanceCode ambulanceType location locationUpdatedAt')
    .lean();

  if (!trip) {
    throw new AppError('Trip not found or not assigned to you.', 404);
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
 * PATCH /api/driver/trips/:tripId/status
 * Advance the assigned trip along the strict emergency workflow.
 */
const updateMyTripStatus = catchAsync(async (req, res) => {
  const { driver } = await requireActiveDriver(req.user.userId);
  const { status: newStatus, notes = '', coordinates = null } = req.body || {};

  if (!newStatus || !TRIP_STATUSES.includes(newStatus)) {
    throw new AppError(
      `Invalid status. Allowed: ${TRIP_STATUSES.join(', ')}`,
      400
    );
  }
  if (newStatus === 'CANCELLED') {
    throw new AppError(
      'Drivers cannot cancel an emergency trip directly. Contact your dispatch center.',
      403
    );
  }

  const trip = await EmergencyTrip.findOne({
    tripId: req.params.tripId,
    driverId: driver._id,
  });
  if (!trip) {
    throw new AppError('Trip not found or not assigned to you.', 404);
  }

  const updated = await transitionTripStatus({
    trip,
    newStatus,
    actorUserId: req.user.userId,
    actorRole: 'assigned_driver',
    notes,
    coordinates,
  });

  const statusHistory = await TripStatusHistory.find({ tripId: updated._id })
    .sort({ timestamp: 1 })
    .lean();

  res.status(200).json({
    status: 'success',
    message: `Trip status updated to ${newStatus}.`,
    data: {
      ...updated.toObject(),
      statusHistory,
    },
  });
});

/**
 * PATCH /api/driver/trips/:tripId/hospital
 * Allow assigned driver to set or update destination hospital during transport.
 */
const updateMyTripHospital = catchAsync(async (req, res) => {
  const { driver } = await requireActiveDriver(req.user.userId);
  const { name, address, phone, coordinates } = req.body || {};

  const trip = await EmergencyTrip.findOne({
    tripId: req.params.tripId,
    driverId: driver._id,
    status: { $in: ACTIVE_TRIP_STATUSES },
  });
  if (!trip) {
    throw new AppError('Active trip not found or not assigned to you.', 404);
  }

  let validLoc = trip.destinationHospital?.location;
  if (coordinates) {
    const check = validateCoordinates(coordinates);
    if (!check.valid) throw new AppError(check.error, 400);
    validLoc = { type: 'Point', coordinates: check.coordinates };
  }

  trip.destinationHospital = {
    name: name !== undefined ? String(name).trim() : trip.destinationHospital?.name || '',
    address:
      address !== undefined ? String(address).trim() : trip.destinationHospital?.address || '',
    phone: phone !== undefined ? String(phone).trim() : trip.destinationHospital?.phone || '',
    location: validLoc,
  };
  await trip.save();

  emitProviderEvent(trip.providerId, 'fleet:trip_updated', {
    tripId: trip.tripId,
    destinationHospital: trip.destinationHospital,
  });

  res.status(200).json({
    status: 'success',
    message: 'Destination hospital updated.',
    data: trip,
  });
});

export {
  getDriverDashboard,
  updateMyDuty,
  submitDriverLocation,
  listMyTrips,
  getMyTripDetail,
  updateMyTripStatus,
  updateMyTripHospital,
};
