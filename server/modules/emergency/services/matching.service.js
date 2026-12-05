import { Emergency } from '../models/emergency.model.js';
import { EmergencyProvider } from '../../providers/models/emergency-provider.model.js';
import { Ambulance } from '../../providers/models/ambulance.model.js';
import { Driver } from '../../providers/models/driver.model.js';
import {
  haversineDistanceMeters,
  recordEmergencyEvent,
} from './emergency-state.service.js';
import { AppError } from '../../../middleware/error.middleware.js';

const DEFAULT_SEARCH_RADII_KM = (process.env.EMERGENCY_SEARCH_RADII_KM || '5,15,30,50')
  .split(',')
  .map((r) => Number(r.trim()))
  .filter((r) => Number.isFinite(r) && r > 0);

const LOCATION_FRESHNESS_MINUTES = Number(
  process.env.AMBULANCE_LOCATION_MAX_AGE_MINUTES || 10
);

const CAPABILITY_COMPATIBILITY = {
  PATIENT_TRANSPORT: ['PATIENT_TRANSPORT', 'BLS', 'ALS', 'ICU'],
  BLS: ['BLS', 'ALS', 'ICU'],
  ALS: ['ALS', 'ICU'],
  ICU: ['ICU'],
  NEONATAL: ['NEONATAL', 'ICU'],
};

function getCompatibleAmbulanceTypes(requiredType = 'BLS') {
  return CAPABILITY_COMPATIBILITY[requiredType] || ['BLS', 'ALS', 'ICU'];
}

function isWithinServiceArea(provider, targetCoords) {
  if (!provider.serviceAreas || provider.serviceAreas.length === 0) {
    return true; // No restrictive service area polygon/circle configured
  }
  return provider.serviceAreas.some((area) => {
    if (!area.center?.coordinates || area.center.coordinates.length !== 2) {
      return true;
    }
    const distance = haversineDistanceMeters(area.center.coordinates, targetCoords);
    return distance !== null && distance <= (area.radiusKm || 25) * 1000;
  });
}

/**
 * Find eligible nearby ambulances from VERIFIED providers with fresh GPS and AVAILABLE status.
 */
async function findEligibleAmbulances({
  coordinates,
  requiredAmbulanceType = 'BLS',
  excludeProviderIds = [],
  maxResults = 10,
}) {
  if (!Array.isArray(coordinates) || coordinates.length !== 2) {
    return { matches: [], searchRadiusKm: 0 };
  }

  const verifiedProviders = await EmergencyProvider.find({
    verificationStatus: 'VERIFIED',
    isAvailable: true,
    ...(excludeProviderIds.length > 0
      ? { _id: { $nin: excludeProviderIds } }
      : {}),
  }).lean();

  if (verifiedProviders.length === 0) {
    return { matches: [], searchRadiusKm: 0 };
  }

  const providerMap = new Map(
    verifiedProviders.map((p) => [p._id.toString(), p])
  );
  const verifiedProviderIds = verifiedProviders.map((p) => p._id);
  const compatibleTypes = getCompatibleAmbulanceTypes(requiredAmbulanceType);
  const freshnessCutoff = new Date(
    Date.now() - LOCATION_FRESHNESS_MINUTES * 60 * 1000
  );

  for (const radiusKm of DEFAULT_SEARCH_RADII_KM) {
    const candidates = await Ambulance.aggregate([
      {
        $geoNear: {
          near: { type: 'Point', coordinates },
          distanceField: 'distanceMeters',
          maxDistance: radiusKm * 1000,
          spherical: true,
          query: {
            providerId: { $in: verifiedProviderIds },
            verificationStatus: 'VERIFIED',
            availability: 'AVAILABLE',
            currentBookingId: null,
            ambulanceType: { $in: compatibleTypes },
            locationUpdatedAt: { $gte: freshnessCutoff },
          },
        },
      },
      { $limit: maxResults * 2 },
    ]);

    const filtered = [];
    for (const amb of candidates) {
      const provider = providerMap.get(amb.providerId.toString());
      if (!provider) continue;
      if (!isWithinServiceArea(provider, coordinates)) continue;

      filtered.push({
        ambulance: amb,
        provider,
        distanceMeters: Math.round(amb.distanceMeters),
      });

      if (filtered.length >= maxResults) break;
    }

    if (filtered.length > 0) {
      return { matches: filtered, searchRadiusKm: radiusKm };
    }
  }

  return {
    matches: [],
    searchRadiusKm: DEFAULT_SEARCH_RADII_KM[DEFAULT_SEARCH_RADII_KM.length - 1] || 50,
  };
}

/**
 * Atomic assignment of an ambulance & provider to an emergency.
 * Prevents double-booking the same ambulance or double-accepting the same emergency.
 */
async function atomicAcceptEmergency({
  emergencyId,
  provider,
  ambulanceId,
  driverId = null,
  actorId,
  actorRole,
}) {
  if (!provider || provider.verificationStatus !== 'VERIFIED') {
    throw new AppError(
      'Only verified ambulance providers may accept emergency requests.',
      403
    );
  }

  const emergency = await Emergency.findOne({ emergencyId });
  if (!emergency) {
    throw new AppError('Emergency request not found.', 404);
  }

  if (!['REQUESTED', 'SEARCHING', 'PROVIDER_NOTIFIED'].includes(emergency.status)) {
    throw new AppError(
      `Emergency cannot be accepted in its current status (${emergency.status}).`,
      409
    );
  }

  // Ensure provider was offered this request (or is verified and responding to an open emergency)
  const offer = emergency.offeredProviders.find(
    (o) => o.providerId.toString() === provider._id.toString()
  );
  if (!offer) {
    throw new AppError(
      'This emergency request was not offered to your organization.',
      403
    );
  }

  const targetAmbulanceId = ambulanceId || offer.ambulanceId;

  // Step 1: Atomically lock the ambulance ONLY if it is AVAILABLE, VERIFIED, belongs to this provider, and has no booking
  const lockedAmbulance = await Ambulance.findOneAndUpdate(
    {
      _id: targetAmbulanceId,
      providerId: provider._id,
      verificationStatus: 'VERIFIED',
      availability: 'AVAILABLE',
      currentBookingId: null,
    },
    {
      $set: {
        availability: 'BUSY',
        currentBookingId: emergency._id,
      },
    },
    { new: true }
  );

  if (!lockedAmbulance) {
    throw new AppError(
      'Selected ambulance is no longer available, not verified, or already assigned to another emergency.',
      409
    );
  }

  // Resolve driver if provided or assigned on ambulance
  const resolvedDriverId = driverId || lockedAmbulance.assignedDriverId || null;
  if (resolvedDriverId) {
    const driver = await Driver.findOne({
      _id: resolvedDriverId,
      providerId: provider._id,
    });
    if (!driver) {
      // Roll back ambulance lock
      await Ambulance.updateOne(
        { _id: lockedAmbulance._id, currentBookingId: emergency._id },
        { $set: { availability: 'AVAILABLE', currentBookingId: null } }
      );
      throw new AppError('Specified driver does not belong to your organization.', 400);
    }
  }

  // Step 2: Atomically claim the emergency ONLY if it is still unassigned
  const previousStatus = emergency.status;
  const now = new Date();
  const claimedEmergency = await Emergency.findOneAndUpdate(
    {
      _id: emergency._id,
      assignedProviderId: null,
      status: { $in: ['REQUESTED', 'SEARCHING', 'PROVIDER_NOTIFIED'] },
    },
    {
      $set: {
        status: 'ACCEPTED',
        assignedProviderId: provider._id,
        assignedAmbulanceId: lockedAmbulance._id,
        assignedDriverId: resolvedDriverId,
        acceptedAt: now,
      },
    },
    { new: true }
  );

  if (!claimedEmergency) {
    // Another provider won the race — release ambulance lock immediately
    await Ambulance.updateOne(
      { _id: lockedAmbulance._id, currentBookingId: emergency._id },
      { $set: { availability: 'AVAILABLE', currentBookingId: null } }
    );
    throw new AppError(
      'This emergency has already been accepted by another provider or cancelled.',
      409
    );
  }

  // Mark offer statuses
  claimedEmergency.offeredProviders = claimedEmergency.offeredProviders.map((o) => {
    if (o.providerId.toString() === provider._id.toString()) {
      return { ...o.toObject(), status: 'ACCEPTED', respondedAt: now };
    }
    if (o.status === 'PENDING') {
      return { ...o.toObject(), status: 'EXPIRED', respondedAt: now };
    }
    return o;
  });
  await claimedEmergency.save();

  if (resolvedDriverId) {
    await Driver.updateOne(
      { _id: resolvedDriverId },
      { $set: { dutyStatus: 'ON_TRIP' } }
    );
  }

  await recordEmergencyEvent({
    emergencyId: claimedEmergency.emergencyId,
    emergencyRef: claimedEmergency._id,
    eventType: 'PROVIDER_ACCEPTED',
    previousStatus,
    newStatus: 'ACCEPTED',
    actorId,
    actorRole,
    metadata: {
      providerId: provider._id,
      organizationName: provider.organizationName,
      ambulanceId: lockedAmbulance._id,
      vehicleNumber: lockedAmbulance.vehicleNumber,
      driverId: resolvedDriverId,
    },
  });

  return { emergency: claimedEmergency, ambulance: lockedAmbulance };
}

export {
  findEligibleAmbulances,
  atomicAcceptEmergency,
  getCompatibleAmbulanceTypes,
  LOCATION_FRESHNESS_MINUTES,
  DEFAULT_SEARCH_RADII_KM,
};
