import crypto from 'node:crypto';
import { Ambulance } from '../models/ambulance.model.js';
import { Driver } from '../models/driver.model.js';
import { AmbulanceAssignment } from '../models/ambulance-assignment.model.js';
import { AmbulanceLocation } from '../models/ambulance-location.model.js';
import {
  EmergencyTrip,
  ACTIVE_TRIP_STATUSES,
  isValidTripTransition,
} from '../models/emergency-trip.model.js';
import { TripStatusHistory } from '../models/trip-status-history.model.js';
import { Emergency } from '../../emergency/models/emergency.model.js';
import { User } from '../../users/user.model.js';
import {
  validateCoordinates,
  haversineDistanceMeters,
  recordEmergencyEvent,
} from '../../emergency/services/emergency-state.service.js';
import {
  notifyEmergencyContacts,
  sendPushToUser,
} from '../../emergency/services/notification.service.js';
import {
  emitEmergencyEvent,
  emitProviderEvent,
  emitDriverEvent,
} from '../../../realtime/socket.js';
import { AppError } from '../../../middleware/error.middleware.js';

const MAX_LOCATION_AGE_MS =
  Number(process.env.PROVIDER_GPS_STALE_SECONDS || 300) * 1000;
const LOCATION_HISTORY_MIN_INTERVAL_MS =
  Number(process.env.LOCATION_HISTORY_MIN_INTERVAL_SECONDS || 5) * 1000;
const LOCATION_HISTORY_MIN_DISTANCE_METERS = Number(
  process.env.LOCATION_HISTORY_MIN_DISTANCE_METERS || 15
);

/**
 * Generate a cryptographically secure temporary password (12 chars).
 * Returned once to the provider for driver onboarding; never stored in plaintext.
 */
function generateSecureTempPassword() {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%&*';
  const all = upper + lower + digits + symbols;

  const pick = (charset) => charset[crypto.randomInt(0, charset.length)];
  const chars = [
    pick(upper),
    pick(upper),
    pick(lower),
    pick(lower),
    pick(digits),
    pick(digits),
    pick(symbols),
  ];
  while (chars.length < 12) {
    chars.push(pick(all));
  }
  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

/**
 * Exclusively assign a driver to an ambulance (or unassign when driverId === null).
 * Ensures no two active drivers control the same ambulance simultaneously,
 * and a driver is assigned to at most one ambulance at a time.
 */
async function assignDriverToAmbulance({
  providerId,
  ambulance,
  driverId,
  actorUserId = null,
  notes = '',
}) {
  const now = new Date();

  // Unassign current driver on this ambulance if different
  if (
    ambulance.assignedDriverId &&
    (!driverId || ambulance.assignedDriverId.toString() !== driverId.toString())
  ) {
    const prevDriverId = ambulance.assignedDriverId;
    await Driver.updateOne(
      { _id: prevDriverId, assignedAmbulanceId: ambulance._id },
      {
        $set: {
          assignedAmbulanceId: null,
          locationSharingEnabled: false,
        },
      }
    );
    await AmbulanceAssignment.updateMany(
      { ambulanceId: ambulance._id, isActive: true },
      { $set: { isActive: false, unassignedAt: now, unassignedBy: actorUserId } }
    );
  }

  if (!driverId) {
    ambulance.assignedDriverId = null;
    await ambulance.save();
    return { ambulance, driver: null };
  }

  const driver = await Driver.findOne({ _id: driverId, providerId });
  if (!driver) {
    throw new AppError('Driver not found under your organization.', 404);
  }
  if (!driver.isActive) {
    throw new AppError('Cannot assign a deactivated driver to an ambulance.', 400);
  }

  // If this driver was assigned to another ambulance, detach that ambulance cleanly
  if (
    driver.assignedAmbulanceId &&
    driver.assignedAmbulanceId.toString() !== ambulance._id.toString()
  ) {
    await Ambulance.updateOne(
      { _id: driver.assignedAmbulanceId, assignedDriverId: driver._id },
      { $set: { assignedDriverId: null } }
    );
    await AmbulanceAssignment.updateMany(
      { driverId: driver._id, isActive: true },
      { $set: { isActive: false, unassignedAt: now, unassignedBy: actorUserId } }
    );
  }

  const alreadySame =
    ambulance.assignedDriverId?.toString() === driver._id.toString() &&
    driver.assignedAmbulanceId?.toString() === ambulance._id.toString();

  ambulance.assignedDriverId = driver._id;
  driver.assignedAmbulanceId = ambulance._id;
  await Promise.all([ambulance.save(), driver.save()]);

  if (!alreadySame) {
    await AmbulanceAssignment.create({
      providerId,
      ambulanceId: ambulance._id,
      driverId: driver._id,
      assignedBy: actorUserId,
      assignedAt: now,
      isActive: true,
      notes: String(notes || '').slice(0, 300),
    });
  }

  emitProviderEvent(providerId, 'fleet:ambulance_updated', {
    ambulanceId: ambulance._id,
    vehicleNumber: ambulance.vehicleNumber,
    assignedDriverId: driver._id,
    driverName: driver.name,
  });

  emitDriverEvent(driver._id, 'driver:assignment_updated', {
    ambulanceId: ambulance._id,
    vehicleNumber: ambulance.vehicleNumber,
    ambulanceType: ambulance.ambulanceType,
  });

  return { ambulance, driver };
}

/**
 * Validate, persist, throttle history, and broadcast an ambulance GPS location update.
 */
async function recordAmbulanceGpsUpdate({
  ambulance,
  driver = null,
  coordinates,
  accuracy = null,
  speed = null,
  heading = null,
  timestamp = null,
}) {
  const coordCheck = validateCoordinates(coordinates);
  if (!coordCheck.valid) {
    throw new AppError(coordCheck.error, 400);
  }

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

  const [lng, lat] = coordCheck.coordinates;
  const cleanAccuracy =
    typeof accuracy === 'number' && Number.isFinite(accuracy) && accuracy >= 0
      ? accuracy
      : null;
  const cleanSpeed =
    typeof speed === 'number' && Number.isFinite(speed) && speed >= 0 ? speed : null;
  const cleanHeading =
    typeof heading === 'number' && Number.isFinite(heading) && heading >= 0 && heading <= 360
      ? heading
      : null;

  ambulance.location = {
    type: 'Point',
    coordinates: [lng, lat],
  };
  if (cleanAccuracy !== null) ambulance.locationAccuracy = cleanAccuracy;
  ambulance.lastSpeed = cleanSpeed;
  ambulance.lastHeading = cleanHeading;
  ambulance.locationUpdatedAt = updateTime;
  await ambulance.save();

  if (driver) {
    driver.lastSeenAt = updateTime;
    await driver.save();
  }

  // Resolve active trip / emergency for history linking
  let activeTrip = null;
  if (ambulance.currentTripId) {
    activeTrip = await EmergencyTrip.findById(ambulance.currentTripId)
      .select('_id tripId emergencyId status')
      .lean();
  }

  let emergencyCode = activeTrip?.emergencyId || null;
  if (!emergencyCode && ambulance.currentBookingId) {
    const emergency = await Emergency.findById(ambulance.currentBookingId)
      .select('emergencyId')
      .lean();
    emergencyCode = emergency?.emergencyId || null;
  }

  // Throttled write to AmbulanceLocation history to avoid excessive DB writes
  let historySaved = false;
  const lastHistory = await AmbulanceLocation.findOne({ ambulanceId: ambulance._id })
    .sort({ recordedAt: -1 })
    .lean();

  const shouldWriteHistory =
    !lastHistory ||
    updateTime.getTime() - new Date(lastHistory.recordedAt).getTime() >=
      LOCATION_HISTORY_MIN_INTERVAL_MS ||
    (haversineDistanceMeters(lastHistory.location?.coordinates, [lng, lat]) ?? 0) >=
      LOCATION_HISTORY_MIN_DISTANCE_METERS ||
    (activeTrip && lastHistory.tripId?.toString() !== activeTrip._id.toString());

  if (shouldWriteHistory) {
    await AmbulanceLocation.create({
      ambulanceId: ambulance._id,
      providerId: ambulance.providerId,
      driverId: driver?._id || ambulance.assignedDriverId || null,
      tripId: activeTrip?._id || null,
      emergencyId: emergencyCode,
      location: { type: 'Point', coordinates: [lng, lat] },
      latitude: lat,
      longitude: lng,
      accuracy: cleanAccuracy,
      speed: cleanSpeed,
      heading: cleanHeading,
      recordedAt: updateTime,
    });
    historySaved = true;
  }

  const livePayload = {
    ambulanceId: ambulance._id,
    ambulanceCode: ambulance.ambulanceCode,
    vehicleNumber: ambulance.vehicleNumber,
    ambulanceType: ambulance.ambulanceType,
    availability: ambulance.availability,
    driverId: driver?._id || ambulance.assignedDriverId || null,
    driverName: driver?.name || null,
    tripId: activeTrip?.tripId || null,
    emergencyId: emergencyCode,
    location: ambulance.location,
    latitude: lat,
    longitude: lng,
    locationAccuracy: ambulance.locationAccuracy ?? null,
    speed: cleanSpeed,
    heading: cleanHeading,
    locationUpdatedAt: ambulance.locationUpdatedAt,
  };

  // Broadcast to provider fleet room
  emitProviderEvent(ambulance.providerId, 'fleet:ambulance_location', livePayload);

  // Broadcast to active emergency tracking room (patient & family)
  if (emergencyCode) {
    emitEmergencyEvent(emergencyCode, 'emergency:ambulance_location', livePayload);
  }

  return {
    ambulanceId: ambulance._id,
    location: ambulance.location,
    latitude: lat,
    longitude: lng,
    locationAccuracy: ambulance.locationAccuracy ?? null,
    speed: cleanSpeed,
    heading: cleanHeading,
    locationUpdatedAt: ambulance.locationUpdatedAt,
    historySaved,
  };
}

/**
 * Create an EmergencyTrip record when a provider accepts an SOS or dispatches an ambulance.
 * Only exposes response-relevant pickup info to the driver (never full patient medical vault).
 */
async function createTripForEmergency({
  emergency,
  provider,
  ambulance,
  driver = null,
  destinationHospital = null,
  actorUserId = null,
  actorRole = 'provider',
}) {
  // Check if an active trip already exists for this emergency
  if (emergency?._id) {
    const existing = await EmergencyTrip.findOne({
      emergencyRef: emergency._id,
      status: { $in: ACTIVE_TRIP_STATUSES },
    });
    if (existing) return existing;
  }

  let displayName = 'Emergency Patient';
  let contactPhone = '';
  if (emergency?.patientId) {
    const patient = await User.findById(emergency.patientId)
      .select('name phone emergencyContacts')
      .lean();
    if (patient?.name) {
      // Share first name only for privacy until verified medical handoff
      displayName = patient.name.split(' ')[0];
    }
    contactPhone =
      patient?.phone || patient?.emergencyContacts?.[0]?.phone || '';
  }

  const now = new Date();
  const trip = await EmergencyTrip.create({
    emergencyRef: emergency?._id || null,
    emergencyId: emergency?.emergencyId || null,
    providerId: provider._id,
    ambulanceId: ambulance._id,
    driverId: driver?._id || ambulance.assignedDriverId || null,
    emergencyType: emergency?.emergencyType || 'OTHER_MEDICAL_EMERGENCY',
    priority: emergency?.priority || 'HIGH',
    patientSummary: {
      displayName,
      contactPhone,
      notes: emergency?.description ? String(emergency.description).slice(0, 300) : '',
    },
    pickupLocation: emergency?.pickupLocation || undefined,
    pickupAddress: emergency?.manualAddress || '',
    destinationHospital: destinationHospital || undefined,
    status: 'ASSIGNED',
    assignedAt: now,
  });

  await TripStatusHistory.create({
    tripId: trip._id,
    tripCode: trip.tripId,
    emergencyId: trip.emergencyId,
    fromStatus: null,
    toStatus: 'ASSIGNED',
    changedByUserId: actorUserId,
    changedByRole: actorRole,
    location: ambulance.location || undefined,
    notes: 'Trip created and assigned to ambulance.',
    timestamp: now,
  });

  ambulance.currentTripId = trip._id;
  ambulance.availability = 'BUSY';
  await ambulance.save();

  const resolvedDriverId = driver?._id || ambulance.assignedDriverId || null;
  if (resolvedDriverId) {
    await Driver.updateOne(
      { _id: resolvedDriverId },
      { $set: { currentTripId: trip._id, dutyStatus: 'ON_TRIP', isAvailable: false } }
    );

    emitDriverEvent(resolvedDriverId, 'driver:trip_assigned', {
      tripId: trip.tripId,
      emergencyId: trip.emergencyId,
      emergencyType: trip.emergencyType,
      priority: trip.priority,
      pickupLocation: trip.pickupLocation,
      pickupAddress: trip.pickupAddress,
      destinationHospital: trip.destinationHospital,
      status: trip.status,
    });
  }

  emitProviderEvent(provider._id, 'fleet:trip_updated', {
    tripId: trip.tripId,
    emergencyId: trip.emergencyId,
    status: trip.status,
    ambulanceId: ambulance._id,
    driverId: resolvedDriverId,
  });

  return trip;
}

const TRIP_TO_EMERGENCY_STATUS = {
  ACCEPTED: 'DISPATCHED',
  EN_ROUTE_TO_PICKUP: 'ON_THE_WAY',
  ARRIVED_AT_PICKUP: 'ARRIVED',
  PATIENT_PICKED_UP: 'PICKED_UP',
  EN_ROUTE_TO_HOSPITAL: 'PICKED_UP',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
};

/**
 * Transition an EmergencyTrip through the strict workflow, maintain timestamps,
 * record TripStatusHistory, synchronize linked Emergency status, and broadcast updates.
 */
async function transitionTripStatus({
  trip,
  newStatus,
  actorUserId,
  actorRole,
  notes = '',
  coordinates = null,
}) {
  if (!isValidTripTransition(trip.status, newStatus)) {
    throw new AppError(
      `Invalid trip status transition from ${trip.status} to ${newStatus}.`,
      400
    );
  }

  const previousStatus = trip.status;
  const now = new Date();
  trip.status = newStatus;

  if (newStatus === 'ACCEPTED') trip.acceptedAt = now;
  if (newStatus === 'EN_ROUTE_TO_PICKUP') trip.enRouteToPickupAt = now;
  if (newStatus === 'ARRIVED_AT_PICKUP') trip.arrivedAtPickupAt = now;
  if (newStatus === 'PATIENT_PICKED_UP') trip.patientPickedUpAt = now;
  if (newStatus === 'EN_ROUTE_TO_HOSPITAL') trip.enRouteToHospitalAt = now;
  if (newStatus === 'COMPLETED') {
    trip.arrivedAtHospitalAt = trip.arrivedAtHospitalAt || now;
    trip.completedAt = now;
  }
  if (newStatus === 'CANCELLED') {
    trip.cancelledAt = now;
    trip.cancellationReason = String(notes || '').slice(0, 500);
  }

  await trip.save();

  let pointLocation;
  if (coordinates) {
    const check = validateCoordinates(coordinates);
    if (check.valid) {
      pointLocation = { type: 'Point', coordinates: check.coordinates };
    }
  }

  await TripStatusHistory.create({
    tripId: trip._id,
    tripCode: trip.tripId,
    emergencyId: trip.emergencyId,
    fromStatus: previousStatus,
    toStatus: newStatus,
    changedByUserId: actorUserId,
    changedByRole: actorRole,
    location: pointLocation,
    notes: String(notes || '').slice(0, 500),
    timestamp: now,
  });

  // Free ambulance and driver on terminal status
  if (newStatus === 'COMPLETED' || newStatus === 'CANCELLED') {
    const amb = await Ambulance.findById(trip.ambulanceId);
    const drv = trip.driverId ? await Driver.findById(trip.driverId) : null;

    if (amb) {
      const nextAmbAvail =
        drv && drv.isActive && drv.dutyStatus !== 'OFF_DUTY'
          ? 'AVAILABLE'
          : amb.isActive
          ? 'AVAILABLE'
          : 'OFFLINE';
      amb.currentTripId = null;
      if (amb.currentBookingId?.toString() === trip.emergencyRef?.toString()) {
        amb.currentBookingId = null;
      }
      amb.availability = nextAmbAvail;
      await amb.save();
    }

    if (drv) {
      drv.currentTripId = null;
      if (drv.dutyStatus === 'ON_TRIP') {
        drv.dutyStatus = 'ON_DUTY';
        drv.isAvailable = true;
      }
      if (newStatus === 'COMPLETED') {
        drv.completedTripsCount = (drv.completedTripsCount || 0) + 1;
      }
      await drv.save();
    }
  }

  // Synchronize linked Emergency SOS record if present
  if (trip.emergencyRef) {
    const emergency = await Emergency.findById(trip.emergencyRef);
    const mappedEmergencyStatus = TRIP_TO_EMERGENCY_STATUS[newStatus];
    if (
      emergency &&
      mappedEmergencyStatus &&
      emergency.status !== mappedEmergencyStatus &&
      !['COMPLETED', 'CANCELLED', 'EXPIRED'].includes(emergency.status)
    ) {
      const prevEmgStatus = emergency.status;
      emergency.status = mappedEmergencyStatus;
      if (mappedEmergencyStatus === 'DISPATCHED') emergency.dispatchedAt = now;
      if (mappedEmergencyStatus === 'ARRIVED') emergency.arrivedAt = now;
      if (mappedEmergencyStatus === 'PICKED_UP') emergency.pickedUpAt = now;
      if (mappedEmergencyStatus === 'COMPLETED') {
        emergency.completedAt = now;
        if (emergency.handoffAccess?.active) {
          emergency.handoffAccess.active = false;
          emergency.handoffAccess.revokedAt = now;
        }
      }
      if (mappedEmergencyStatus === 'CANCELLED') {
        emergency.cancelledAt = now;
        emergency.cancellationReason = trip.cancellationReason || 'Trip cancelled';
      }
      await emergency.save();

      await recordEmergencyEvent({
        emergencyId: emergency.emergencyId,
        emergencyRef: emergency._id,
        eventType: `STATUS_${mappedEmergencyStatus}`,
        previousStatus: prevEmgStatus,
        newStatus: mappedEmergencyStatus,
        actorId: actorUserId,
        actorRole,
        metadata: { tripId: trip.tripId, tripStatus: newStatus, notes },
      });

      emitEmergencyEvent(emergency.emergencyId, 'emergency:status_updated', {
        previousStatus: prevEmgStatus,
        status: mappedEmergencyStatus,
        tripId: trip.tripId,
        tripStatus: newStatus,
      });

      if (mappedEmergencyStatus === 'ARRIVED' || mappedEmergencyStatus === 'COMPLETED') {
        const patient = await User.findById(emergency.patientId).select('name').lean();
        notifyEmergencyContacts({
          emergency,
          patient,
          eventTrigger:
            mappedEmergencyStatus === 'ARRIVED' ? 'AMBULANCE_ARRIVED' : 'TRIP_COMPLETED',
        }).catch(() => {});
      }

      sendPushToUser(emergency.patientId, {
        title: `🚑 Emergency Update: ${newStatus.replace(/_/g, ' ')}`,
        body: `Your ambulance trip ${trip.tripId} status is now ${newStatus.replace(/_/g, ' ')}.`,
        data: {
          emergencyId: emergency.emergencyId,
          tripId: trip.tripId,
          status: mappedEmergencyStatus,
        },
      }).catch(() => {});
    }
  }

  emitProviderEvent(trip.providerId, 'fleet:trip_updated', {
    tripId: trip.tripId,
    emergencyId: trip.emergencyId,
    previousStatus,
    status: newStatus,
    ambulanceId: trip.ambulanceId,
    driverId: trip.driverId,
  });

  if (trip.driverId) {
    emitDriverEvent(trip.driverId, 'driver:trip_updated', {
      tripId: trip.tripId,
      emergencyId: trip.emergencyId,
      previousStatus,
      status: newStatus,
    });
  }

  return trip;
}

export {
  generateSecureTempPassword,
  assignDriverToAmbulance,
  recordAmbulanceGpsUpdate,
  createTripForEmergency,
  transitionTripStatus,
};
