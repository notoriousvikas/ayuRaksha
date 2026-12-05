import express from 'express';
import * as controller from './provider.controller.js';
import * as fleetController from './provider-fleet.controller.js';
import { verifyAuth } from '../../middleware/authentication.middleware.js';

const router = express.Router();

router.use(verifyAuth);

// Organization, Overview & Profile
router.post('/register', controller.registerProvider);
router.get('/me', controller.getMyProvider);
router.get('/overview', fleetController.getProviderOverview);
router.patch('/profile', fleetController.updateProviderProfile);
router.patch('/availability', controller.updateProviderAvailability);
router.get('/analytics', fleetController.getProviderAnalytics);

// Fleet (Ambulances)
router.post('/ambulances', controller.addAmbulance);
router.get('/ambulances', controller.listAmbulances);
router.get('/ambulances/:id', fleetController.getAmbulanceDetail);
router.patch('/ambulances/:id', controller.updateAmbulance);
router.post('/ambulances/:id/location', controller.updateAmbulanceLocation);
router.get('/ambulances/:id/locations', fleetController.getAmbulanceLocationHistory);

// Drivers & Medical Staff
router.get('/drivers', fleetController.listDrivers);
router.post('/drivers', controller.addDriver);
router.patch('/drivers/:id', fleetController.updateDriver);
router.patch('/drivers/:id/duty', controller.updateDriverDuty);
router.post('/drivers/:id/reset-password', fleetController.resetDriverPassword);
router.post('/medical-staff', controller.addMedicalStaff);

// Emergency Dispatch Workflow
router.get('/emergency-requests', controller.getProviderEmergencyRequests);
router.post('/emergency-requests/:id/accept', controller.acceptEmergencyRequest);
router.post('/emergency-requests/:id/reject', controller.rejectEmergencyRequest);
router.patch('/emergencies/:id/status', controller.updateEmergencyStatus);

// Emergency Trip Management
router.get('/trips', fleetController.listProviderTrips);
router.post('/trips', fleetController.createProviderTrip);
router.get('/trips/:tripId', fleetController.getProviderTripDetail);
router.patch('/trips/:tripId/status', fleetController.updateProviderTripStatus);
router.patch('/trips/:tripId/hospital', fleetController.updateProviderTripHospital);

export default router;
