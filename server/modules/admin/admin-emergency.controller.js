import { EmergencyProvider, PROVIDER_VERIFICATION_STATUSES } from '../providers/models/emergency-provider.model.js';
import { Ambulance } from '../providers/models/ambulance.model.js';
import { Driver } from '../providers/models/driver.model.js';
import { Emergency } from '../emergency/models/emergency.model.js';
import { EmergencyEvent } from '../emergency/models/emergency-event.model.js';
import { NotificationLog } from '../emergency/models/notification-log.model.js';
import { AppError, catchAsync } from '../../middleware/error.middleware.js';

/**
 * GET /api/admin/providers
 */
const listProviders = catchAsync(async (req, res) => {
  const { status, search, page = 1, limit = 20 } = req.query;
  const query = {};

  if (status && PROVIDER_VERIFICATION_STATUSES.includes(status)) {
    query.verificationStatus = status;
  }
  if (search) {
    const regex = new RegExp(String(search).trim(), 'i');
    query.$or = [
      { organizationName: regex },
      { providerId: regex },
      { 'contactDetails.email': regex },
      { 'registrationDetails.registrationNumber': regex },
    ];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [providers, total] = await Promise.all([
    EmergencyProvider.find(query)
      .populate('ownerUserId', 'name email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    EmergencyProvider.countDocuments(query),
  ]);

  res.status(200).json({
    status: 'success',
    results: providers.length,
    pagination: {
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum),
      limit: limitNum,
    },
    data: providers,
  });
});

/**
 * PATCH /api/admin/providers/:id/verify
 */
const verifyProvider = catchAsync(async (req, res) => {
  const provider = await EmergencyProvider.findById(req.params.id);
  if (!provider) {
    throw new AppError('Provider organization not found.', 404);
  }

  provider.verificationStatus = 'VERIFIED';
  provider.isAvailable = true;
  provider.verifiedBy = req.user.userId;
  provider.verifiedAt = new Date();
  if (req.body?.notes !== undefined) {
    provider.verificationNotes = String(req.body.notes).slice(0, 1000);
  }
  await provider.save();

  // Verify provider's pending ambulances & drivers
  await Promise.all([
    Ambulance.updateMany(
      { providerId: provider._id, verificationStatus: 'PENDING' },
      { $set: { verificationStatus: 'VERIFIED' } }
    ),
    Driver.updateMany(
      { providerId: provider._id, verificationStatus: 'PENDING' },
      { $set: { verificationStatus: 'VERIFIED' } }
    ),
  ]);

  res.status(200).json({
    status: 'success',
    message: 'Provider organization verified.',
    data: provider,
  });
});

/**
 * PATCH /api/admin/providers/:id/reject
 */
const rejectProvider = catchAsync(async (req, res) => {
  const provider = await EmergencyProvider.findById(req.params.id);
  if (!provider) {
    throw new AppError('Provider organization not found.', 404);
  }

  provider.verificationStatus = 'REJECTED';
  provider.isAvailable = false;
  provider.verifiedBy = req.user.userId;
  provider.verifiedAt = new Date();
  provider.verificationNotes = String(req.body?.notes || req.body?.reason || '').slice(0, 1000);
  await provider.save();

  await Ambulance.updateMany(
    { providerId: provider._id },
    { $set: { availability: 'OFFLINE' } }
  );

  res.status(200).json({
    status: 'success',
    message: 'Provider organization rejected.',
    data: provider,
  });
});

/**
 * PATCH /api/admin/providers/:id/suspend
 */
const suspendProvider = catchAsync(async (req, res) => {
  const provider = await EmergencyProvider.findById(req.params.id);
  if (!provider) {
    throw new AppError('Provider organization not found.', 404);
  }

  provider.verificationStatus = 'SUSPENDED';
  provider.isAvailable = false;
  provider.verificationNotes = String(req.body?.notes || req.body?.reason || 'Suspended by administrator').slice(0, 1000);
  await provider.save();

  await Ambulance.updateMany(
    { providerId: provider._id },
    { $set: { availability: 'OFFLINE', verificationStatus: 'SUSPENDED' } }
  );

  res.status(200).json({
    status: 'success',
    message: 'Provider organization suspended.',
    data: provider,
  });
});

/**
 * GET /api/admin/emergencies
 */
const listEmergencies = catchAsync(async (req, res) => {
  const { status, emergencyType, page = 1, limit = 25 } = req.query;
  const query = {};
  if (status) query.status = status;
  if (emergencyType) query.emergencyType = emergencyType;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 25));
  const skip = (pageNum - 1) * limitNum;

  const [emergencies, total] = await Promise.all([
    Emergency.find(query)
      .populate('patientId', 'name email bloodGroup')
      .populate('assignedProviderId', 'providerId organizationName')
      .populate('assignedAmbulanceId', 'vehicleNumber ambulanceType')
      .populate('assignedDriverId', 'name phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Emergency.countDocuments(query),
  ]);

  res.status(200).json({
    status: 'success',
    results: emergencies.length,
    pagination: {
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum),
      limit: limitNum,
    },
    data: emergencies,
  });
});

/**
 * GET /api/admin/emergencies/:emergencyId/events
 */
const getEmergencyAuditHistory = catchAsync(async (req, res) => {
  const events = await EmergencyEvent.find({
    emergencyId: req.params.emergencyId,
  })
    .populate('actorId', 'name email role')
    .sort({ timestamp: 1 })
    .lean();

  res.status(200).json({
    status: 'success',
    results: events.length,
    data: events,
  });
});

/**
 * GET /api/admin/notifications/failed
 */
const listFailedNotifications = catchAsync(async (req, res) => {
  const logs = await NotificationLog.find({ status: 'FAILED' })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  res.status(200).json({
    status: 'success',
    results: logs.length,
    data: logs,
  });
});

/**
 * GET /api/admin/emergency-audit
 */
const listEmergencyAuditEvents = catchAsync(async (req, res) => {
  const { eventType, limit = 50 } = req.query;
  const query = {};
  if (eventType) query.eventType = eventType;

  const events = await EmergencyEvent.find(query)
    .populate('actorId', 'name email role')
    .sort({ timestamp: -1 })
    .limit(Math.min(200, parseInt(limit, 10) || 50))
    .lean();

  res.status(200).json({
    status: 'success',
    results: events.length,
    data: events,
  });
});

export {
  listProviders,
  verifyProvider,
  rejectProvider,
  suspendProvider,
  listEmergencies,
  getEmergencyAuditHistory,
  listFailedNotifications,
  listEmergencyAuditEvents,
};
