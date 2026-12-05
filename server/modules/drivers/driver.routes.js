import express from 'express';
import * as controller from './driver.controller.js';
import { verifyAuth } from '../../middleware/authentication.middleware.js';
import { authorizeRoles } from '../../middleware/authorization.middleware.js';

const router = express.Router();

// Strict role-based authorization: ONLY authenticated drivers may access /api/driver/*
router.use(verifyAuth, authorizeRoles('driver'));

router.get('/me', controller.getDriverDashboard);
router.patch('/duty', controller.updateMyDuty);
router.post('/location', controller.submitDriverLocation);

router.get('/trips', controller.listMyTrips);
router.get('/trips/:tripId', controller.getMyTripDetail);
router.patch('/trips/:tripId/status', controller.updateMyTripStatus);
router.patch('/trips/:tripId/hospital', controller.updateMyTripHospital);

export default router;
