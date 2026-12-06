import express from 'express';
import { verifyAuth } from '../../middleware/authentication.middleware.js';
import {
  authorizeRoles,
  requireVerifiedDoctor,
  blockAdminMedicalBypass,
} from '../../middleware/authorization.middleware.js';
import { catchAsync } from '../../middleware/error.middleware.js';
import { ConsentGrant } from '../../security/consent.model.js';
import {
  requestDoctorAccess,
  approveConsentRequest,
  rejectConsentRequest,
  revokeConsent,
} from '../../security/consent.service.js';

const router = express.Router();

router.use(verifyAuth, blockAdminMedicalBypass);

// Doctor requests access to a patient's encrypted records
router.post(
  '/request',
  authorizeRoles('doctor'),
  requireVerifiedDoctor,
  catchAsync(async (req, res) => {
    const { patientId, recordIds, reason, durationMinutes } = req.body || {};
    const grant = await requestDoctorAccess({
      doctorId: req.user.userId,
      patientId,
      recordIds,
      reason,
      durationMinutes,
      req,
    });
    res.status(201).json({ status: 'success', data: grant });
  })
);

// Patient views pending and active consent requests/grants
router.get(
  '/my-grants',
  authorizeRoles('patient'),
  catchAsync(async (req, res) => {
    const grants = await ConsentGrant.find({ patientId: req.user.userId })
      .populate('doctorId', 'name email specialization hospitalOrClinic')
      .sort({ createdAt: -1 })
      .lean();
    res.status(200).json({ status: 'success', results: grants.length, data: grants });
  })
);

// Doctor views their own consent requests & approved grants
router.get(
  '/doctor-grants',
  authorizeRoles('doctor'),
  catchAsync(async (req, res) => {
    const grants = await ConsentGrant.find({ doctorId: req.user.userId })
      .populate('patientId', 'name email age bloodGroup')
      .sort({ createdAt: -1 })
      .lean();
    res.status(200).json({ status: 'success', results: grants.length, data: grants });
  })
);

// Patient approves consent request with selected recordIds & client-wrapped DEKs
router.post(
  '/:id/approve',
  authorizeRoles('patient'),
  catchAsync(async (req, res) => {
    const { approvedRecordIds, wrappedKeys, durationMinutes } = req.body || {};
    const grant = await approveConsentRequest({
      consentId: req.params.id,
      patientId: req.user.userId,
      approvedRecordIds,
      wrappedKeys,
      durationMinutes,
      req,
    });
    res.status(200).json({ status: 'success', data: grant });
  })
);

// Patient rejects consent request
router.post(
  '/:id/reject',
  authorizeRoles('patient'),
  catchAsync(async (req, res) => {
    const grant = await rejectConsentRequest({
      consentId: req.params.id,
      patientId: req.user.userId,
      req,
    });
    res.status(200).json({ status: 'success', data: grant });
  })
);

// Patient revokes previously approved consent (blocks all future access)
router.post(
  '/:id/revoke',
  authorizeRoles('patient'),
  catchAsync(async (req, res) => {
    const grant = await revokeConsent({
      consentId: req.params.id,
      patientId: req.user.userId,
      reason: req.body?.reason,
      req,
    });
    res.status(200).json({ status: 'success', data: grant });
  })
);

export default router;
