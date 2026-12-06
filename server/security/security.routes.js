import express from 'express';
import { verifyAuth } from '../middleware/authentication.middleware.js';
import { catchAsync, AppError } from '../middleware/error.middleware.js';
import {
  registerUserKeyVault,
  getUserKeyVault,
  getPublicIdentityKey,
  rotateUserKeyVault,
  registerDeviceKey,
} from './key-management.service.js';
import { logSecurityEvent } from './audit.service.js';
import {
  createEmergencyAccessReference,
  resolveEmergencyAccessReference,
} from './emergency-access.service.js';

const router = express.Router();

router.use(verifyAuth);

// Initialize user's zero-knowledge key vault (public key + client-encrypted private key)
router.post(
  '/keys/vault',
  catchAsync(async (req, res) => {
    const vault = await registerUserKeyVault(req.user.userId, req.body);

    await logSecurityEvent({
      eventType: 'KEY_VAULT_INITIALIZED',
      actorId: req.user.userId,
      actorRole: req.user.role,
      targetUserId: req.user.userId,
      resourceType: 'key_vault',
      resourceId: vault._id,
      outcome: 'SUCCESS',
      req,
      metadata: { keyVersion: vault.keyVersion },
    });

    res.status(201).json({ status: 'success', data: vault });
  })
);

// Get authenticated user's own encrypted key vault metadata
router.get(
  '/keys/vault',
  catchAsync(async (req, res) => {
    const vault = await getUserKeyVault(req.user.userId);
    if (!vault) {
      return res.status(200).json({ status: 'success', data: null });
    }
    res.status(200).json({ status: 'success', data: vault });
  })
);

// Rotate user's identity keypair (client-side generated)
router.post(
  '/keys/rotate',
  catchAsync(async (req, res) => {
    const vault = await rotateUserKeyVault(req.user.userId, req.body);

    await logSecurityEvent({
      eventType: 'KEY_ROTATED',
      actorId: req.user.userId,
      actorRole: req.user.role,
      targetUserId: req.user.userId,
      resourceType: 'key_vault',
      resourceId: vault._id,
      outcome: 'SUCCESS',
      req,
      metadata: { keyVersion: vault.keyVersion },
    });

    res.status(200).json({ status: 'success', data: vault });
  })
);

// Register an authorised device public key
router.post(
  '/keys/devices',
  catchAsync(async (req, res) => {
    const vault = await registerDeviceKey(req.user.userId, req.body);

    await logSecurityEvent({
      eventType: 'DEVICE_KEY_REGISTERED',
      actorId: req.user.userId,
      actorRole: req.user.role,
      targetUserId: req.user.userId,
      resourceType: 'key_vault',
      resourceId: vault._id,
      outcome: 'SUCCESS',
      req,
      metadata: { deviceId: req.body?.deviceId },
    });

    res.status(200).json({ status: 'success', data: vault });
  })
);

// Fetch ONLY the public X25519 identity key for a target user (e.g. doctor)
router.get(
  '/keys/public/:userId',
  catchAsync(async (req, res) => {
    const pub = await getPublicIdentityKey(req.params.userId);
    if (!pub) {
      throw new AppError('Public key not found for user.', 404);
    }
    res.status(200).json({ status: 'success', data: pub });
  })
);

// AyuRaksha opaque emergency reference issuance & resolution
router.post(
  '/emergency-access/:emergencyId',
  catchAsync(async (req, res) => {
    const grant = await createEmergencyAccessReference({
      emergencyId: req.params.emergencyId,
      actorUser: req.user,
      justification: req.body?.justification,
      isOverride: Boolean(req.body?.isOverride),
      ttlMinutes: req.body?.ttlMinutes,
      req,
    });
    res.status(201).json({ status: 'success', data: grant });
  })
);

router.get(
  '/emergency-access/resolve/:referenceId',
  catchAsync(async (req, res) => {
    const result = await resolveEmergencyAccessReference({
      referenceId: req.params.referenceId,
      actorUser: req.user,
      req,
    });
    res.status(200).json({ status: 'success', data: result });
  })
);

export default router;
