import express from 'express';
import rateLimit from 'express-rate-limit';
import * as qrController from './emergency.controller.js';
import * as sosController from './emergency-sos.controller.js';
import { verifyAuth } from '../../middleware/authentication.middleware.js';

const router = express.Router();

// Rate limiter for SOS creation to protect against abuse / accidental storms
const sosRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: process.env.NODE_ENV === 'test' ? 100 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'fail',
    message: 'Too many SOS requests in a short window. Please wait a moment before retrying.',
  },
});

// --- Existing PranaSetu QR Profile Routes (preserved) ---
router.get('/me', verifyAuth, qrController.getMyEmergencyProfile);
router.get('/me/qr', verifyAuth, qrController.getEmergencyQRCode);
router.patch('/me', verifyAuth, qrController.updateEmergencyInfo);
router.post('/me/regenerate-token', verifyAuth, qrController.regenerateEmergencyToken);
router.get('/me/logs', verifyAuth, qrController.getEmergencyAccessLogs);

// --- Patient SOS & Emergency Request Management Routes ---
router.post('/sos', verifyAuth, sosRateLimiter, sosController.createSOS);
router.get('/history', verifyAuth, sosController.getEmergencyHistory);
router.post('/fcm-token', verifyAuth, sosController.registerFcmToken);
router.delete('/fcm-token', verifyAuth, sosController.unregisterFcmToken);
router.post('/fcm-test', verifyAuth, sosController.sendTestFcmPush);
router.get('/track/:emergencyId', sosController.getEmergencyTrackingByToken);

// Emergency-ID specific actions (registered before wildcard /:token)
router.post('/:emergencyId/cancel', verifyAuth, sosController.cancelEmergency);
router.post('/:emergencyId/location', verifyAuth, sosController.updatePatientLocation);
router.get('/:emergencyId/events', verifyAuth, sosController.getEmergencyEvents);
router.post('/:emergencyId/verify-arrival', verifyAuth, sosController.verifyArrivalController);
router.get('/:emergencyId/medical-handoff', verifyAuth, sosController.getMedicalHandoffController);
router.post('/:emergencyId/medical-handoff/revoke', verifyAuth, sosController.revokeHandoffController);

// Distinguish Emergency IDs (EMG-...) from PranaSetu QR tokens (32-char hex)
router.get('/:idOrToken', (req, res, next) => {
  const { idOrToken } = req.params;
  if (/^EMG-/i.test(idOrToken)) {
    req.params.emergencyId = idOrToken;
    return verifyAuth(req, res, (err) => {
      if (err) return next(err);
      return sosController.getEmergencyById(req, res, next);
    });
  }
  req.params.token = idOrToken;
  return qrController.getEmergencyProfileByToken(req, res, next);
});

export default router;
