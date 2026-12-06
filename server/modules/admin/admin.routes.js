import express from 'express';
import * as controller from './admin.controller.js';
import * as emergencyAdminController from './admin-emergency.controller.js';
import { verifyAuth } from '../../middleware/authentication.middleware.js';
import { authorizeRoles, blockAdminMedicalBypass } from '../../middleware/authorization.middleware.js';

const router = express.Router();

// Require both authentication and admin role for all routes in this router.
// If caller is patient, doctor, or non-admin, return 404 so the admin route appears non-existent.
router.use(verifyAuth);
router.use((req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(404).json({ status: 'fail', message: 'Route not found.' });
  }
  next();
});

// System metrics and dashboard overview
router.get('/overview', controller.getDashboardOverview);
router.get('/stats', controller.getDashboardOverview);

// Doctor verification and management
router.get('/doctors', controller.getAllDoctors);
router.get('/doctors/pending', controller.getPendingDoctors);
router.patch('/doctors/:id/verify', controller.verifyDoctor);

// User management
router.get('/users', controller.getAllUsers);
router.get('/users/:id', controller.getUserById);
router.patch('/users/:id/role', controller.updateUserRole);
router.delete('/users/:id', controller.deleteUser);

// Platform-wide medical data access is explicitly blocked under privacy-first architecture
router.get('/records', blockAdminMedicalBypass, controller.getAllRecords);
router.get('/prescriptions', blockAdminMedicalBypass, controller.getAllPrescriptions);
router.get('/timeline-events', blockAdminMedicalBypass, controller.getAllTimelineEvents);

// Emergency & Ambulance Provider Management
router.get('/providers', emergencyAdminController.listProviders);
router.patch('/providers/:id/verify', emergencyAdminController.verifyProvider);
router.patch('/providers/:id/reject', emergencyAdminController.rejectProvider);
router.patch('/providers/:id/suspend', emergencyAdminController.suspendProvider);
router.get('/emergencies', emergencyAdminController.listEmergencies);
router.get('/emergencies/:emergencyId/events', emergencyAdminController.getEmergencyAuditHistory);
router.get('/notifications/failed', emergencyAdminController.listFailedNotifications);
router.get('/emergency-audit', emergencyAdminController.listEmergencyAuditEvents);

export default router;
