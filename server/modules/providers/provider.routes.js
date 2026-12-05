import express from 'express';
import * as controller from './provider.controller.js';
import { verifyAuth } from '../../middleware/authentication.middleware.js';

const router = express.Router();

router.use(verifyAuth);

// Organization & Profile
router.post('/register', controller.registerProvider);
router.get('/me', controller.getMyProvider);
router.patch('/availability', controller.updateProviderAvailability);

// Fleet (Ambulances)
router.post('/ambulances', controller.addAmbulance);
router.get('/ambulances', controller.listAmbulances);
router.patch('/ambulances/:id', controller.updateAmbulance);
router.post('/ambulances/:id/location', controller.updateAmbulanceLocation);

// Drivers & Medical Staff
router.post('/drivers', controller.addDriver);
router.patch('/drivers/:id/duty', controller.updateDriverDuty);
router.post('/medical-staff', controller.addMedicalStaff);

// Emergency Dispatch Workflow
router.get('/emergency-requests', controller.getProviderEmergencyRequests);
router.post('/emergency-requests/:id/accept', controller.acceptEmergencyRequest);
router.post('/emergency-requests/:id/reject', controller.rejectEmergencyRequest);
router.patch('/emergencies/:id/status', controller.updateEmergencyStatus);

export default router;
