import express from 'express';
import { verifyAuth } from '../../middleware/authentication.middleware.js';
import { catchAsync } from '../../middleware/error.middleware.js';
import { getAuditLogsForUser } from '../../security/audit.service.js';

const router = express.Router();

router.use(verifyAuth);

// Users can view their own security audit trail (never contains keys, passwords, or PHI contents)
router.get(
  '/my-logs',
  catchAsync(async (req, res) => {
    const logs = await getAuditLogsForUser(req.user.userId, {
      limit: req.query.limit,
    });
    res.status(200).json({ status: 'success', results: logs.length, data: logs });
  })
);

export default router;
