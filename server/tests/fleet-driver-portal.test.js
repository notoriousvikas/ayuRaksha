import test, { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-super-secret-jwt-key-for-ayuraksha-fleet';
process.env.NOTIFICATION_MODE = 'dev';
process.env.LOCATION_HISTORY_MIN_INTERVAL_SECONDS = '0';

import app from '../app.js';
import { Emergency } from '../modules/emergency/models/emergency.model.js';
import { Ambulance } from '../modules/providers/models/ambulance.model.js';
import { AmbulanceLocation } from '../modules/providers/models/ambulance-location.model.js';
import { EmergencyTrip } from '../modules/providers/models/emergency-trip.model.js';
import { TripStatusHistory } from '../modules/providers/models/trip-status-history.model.js';

let mongod;

async function registerUser({ name, email, password = 'Password123!', role = 'patient' }) {
  const res = await request(app).post('/api/users/register').send({
    name,
    email,
    password,
    role,
  });
  assert.equal(res.status, 201, `Register failed for ${email}: ${JSON.stringify(res.body)}`);
  return { token: res.body.token, user: res.body.data.user };
}

describe('AyuRaksha Upgraded Provider Fleet + Driver Portal End-to-End Workflow', () => {
  let admin;
  let patient;
  let providerUser;
  let provider;
  let ambulance;
  let driver1;
  let driver1TempPassword;
  let driver1Token;
  let driver2;
  let driver2Token;
  let createdTripId;
  let createdEmergencyId;

  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await Promise.all([
      Emergency.syncIndexes(),
      Ambulance.syncIndexes(),
      AmbulanceLocation.syncIndexes(),
      EmergencyTrip.syncIndexes(),
    ]);

    admin = await registerUser({
      name: 'Fleet Admin',
      email: 'fleet.admin@test.io',
      role: 'admin',
    });
    patient = await registerUser({
      name: 'Rohan Mehta',
      email: 'rohan.patient@test.io',
      role: 'patient',
    });
    providerUser = await registerUser({
      name: 'Apex Ambulance Ops',
      email: 'apex.provider@test.io',
      role: 'provider',
    });
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  test('1. Provider registers organization, gets verified by admin, and registers an ambulance', async () => {
    const regRes = await request(app)
      .post('/api/providers/register')
      .set('Authorization', `Bearer ${providerUser.token}`)
      .send({
        organizationName: 'Apex Emergency Fleet',
        registrationDetails: { registrationNumber: 'APEX-2026-001' },
        contactDetails: {
          phone: '+919811000001',
          emergencyHotline: '+919811000999',
          email: 'ops@apexfleet.in',
          city: 'New Delhi',
        },
      });
    assert.equal(regRes.status, 201);
    provider = regRes.body.data;

    // Admin verifies provider
    const verifyRes = await request(app)
      .patch(`/api/admin/providers/${provider._id}/verify`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ status: 'VERIFIED', notes: 'Verified in E2E test' });
    assert.equal(verifyRes.status, 200);

    // Provider enables dispatch availability
    const availRes = await request(app)
      .patch('/api/providers/availability')
      .set('Authorization', `Bearer ${providerUser.token}`)
      .send({ isAvailable: true });
    assert.equal(availRes.status, 200);

    // Register ambulance
    const ambRes = await request(app)
      .post('/api/providers/ambulances')
      .set('Authorization', `Bearer ${providerUser.token}`)
      .send({
        vehicleNumber: 'DL-01-AMB-9001',
        ambulanceType: 'ALS',
        contactPhone: '+919811000002',
        equipmentCapabilities: ['OXYGEN', 'DEFIBRILLATOR'],
      });
    assert.equal(ambRes.status, 201);
    ambulance = ambRes.body.data;
    assert.ok(ambulance.ambulanceCode?.startsWith('AMB-'));
  });

  test('2. Provider creates driver account with secure temp password, assigns to ambulance, and driver logs in independently', async () => {
    const drvRes = await request(app)
      .post('/api/providers/drivers')
      .set('Authorization', `Bearer ${providerUser.token}`)
      .send({
        name: 'Vikram Driver',
        email: 'vikram.driver@apexfleet.in',
        phone: '+919811000010',
        licenseDetails: { licenseNumber: 'DL-DRV-2026-01' },
        assignedAmbulanceId: ambulance._id,
      });
    assert.equal(drvRes.status, 201);
    driver1 = drvRes.body.data;
    assert.ok(drvRes.body.onboardingCredentials?.temporaryPassword);
    assert.equal(drvRes.body.onboardingCredentials.mustChangePassword, true);
    driver1TempPassword = drvRes.body.onboardingCredentials.temporaryPassword;

    // Create a second driver for isolation checks
    const drv2Res = await request(app)
      .post('/api/providers/drivers')
      .set('Authorization', `Bearer ${providerUser.token}`)
      .send({
        name: 'Suresh Driver',
        email: 'suresh.driver@apexfleet.in',
        phone: '+919811000020',
        licenseDetails: { licenseNumber: 'DL-DRV-2026-02' },
      });
    assert.equal(drv2Res.status, 201);
    driver2 = drv2Res.body.data;

    // Driver 1 logs in with temporary password
    const loginRes = await request(app).post('/api/users/login').send({
      email: 'vikram.driver@apexfleet.in',
      password: driver1TempPassword,
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.data.user.role, 'driver');
    driver1Token = loginRes.body.token;

    // Driver 2 logs in
    const login2Res = await request(app).post('/api/users/login').send({
      email: 'suresh.driver@apexfleet.in',
      password: drv2Res.body.onboardingCredentials.temporaryPassword,
    });
    assert.equal(login2Res.status, 200);
    driver2Token = login2Res.body.token;

    // Driver 1 changes temporary password
    const pwRes = await request(app)
      .post('/api/users/change-password')
      .set('Authorization', `Bearer ${driver1Token}`)
      .send({
        currentPassword: driver1TempPassword,
        newPassword: 'DriverNewPass123!',
      });
    assert.equal(pwRes.status, 200);
  });

  test('3. Role-based isolation: Driver cannot access provider admin APIs or submit GPS while off-duty', async () => {
    const forbiddenOverview = await request(app)
      .get('/api/providers/overview')
      .set('Authorization', `Bearer ${driver1Token}`);
    assert.equal(forbiddenOverview.status, 403);

    const forbiddenCreateAmb = await request(app)
      .post('/api/providers/ambulances')
      .set('Authorization', `Bearer ${driver1Token}`)
      .send({ vehicleNumber: 'FAKE-999', ambulanceType: 'BLS' });
    assert.equal(forbiddenCreateAmb.status, 403);

    // Off-duty driver GPS update must be rejected
    const offDutyGps = await request(app)
      .post('/api/driver/location')
      .set('Authorization', `Bearer ${driver1Token}`)
      .send({ latitude: 28.6139, longitude: 77.209 });
    assert.equal(offDutyGps.status, 403);

    // Provider cannot access driver portal endpoints
    const providerOnDriverApi = await request(app)
      .get('/api/driver/me')
      .set('Authorization', `Bearer ${providerUser.token}`);
    assert.equal(providerOnDriverApi.status, 403);
  });

  test('4. Driver starts duty, submits live GPS, and Provider sees consistent location & overview metrics', async () => {
    const dutyRes = await request(app)
      .patch('/api/driver/duty')
      .set('Authorization', `Bearer ${driver1Token}`)
      .send({ dutyStatus: 'ON_DUTY', isAvailable: true, locationSharingEnabled: true });
    assert.equal(dutyRes.status, 200);
    assert.equal(dutyRes.body.data.driver.dutyStatus, 'ON_DUTY');
    assert.equal(dutyRes.body.data.ambulance.availability, 'AVAILABLE');

    const gpsRes = await request(app)
      .post('/api/driver/location')
      .set('Authorization', `Bearer ${driver1Token}`)
      .send({
        latitude: 28.6139,
        longitude: 77.209,
        accuracy: 12,
        speed: 8.5,
        heading: 90,
        timestamp: new Date().toISOString(),
      });
    assert.equal(gpsRes.status, 200);
    assert.equal(gpsRes.body.data.latitude, 28.6139);

    // Provider overview reflects live ambulance location & counts
    const overviewRes = await request(app)
      .get('/api/providers/overview')
      .set('Authorization', `Bearer ${providerUser.token}`);
    assert.equal(overviewRes.status, 200);
    assert.equal(overviewRes.body.data.metrics.totalAmbulances, 1);
    assert.equal(overviewRes.body.data.metrics.availableAmbulances, 1);
    assert.equal(overviewRes.body.data.ambulances[0].isLocationLive, true);
    assert.deepEqual(
      overviewRes.body.data.ambulances[0].location.coordinates,
      [77.209, 28.6139]
    );
  });

  test('5. Patient SOS -> Provider accepts -> Trip created -> Driver completes 7-step workflow -> Location history & analytics verified', async () => {
    // Patient triggers SOS nearby
    const sosRes = await request(app)
      .post('/api/emergency/sos')
      .set('Authorization', `Bearer ${patient.token}`)
      .send({
        emergencyType: 'HEART_ATTACK_CHEST_PAIN',
        location: { type: 'Point', coordinates: [77.211, 28.615] },
        manualAddress: 'Connaught Place Block B, New Delhi',
      });
    assert.equal(sosRes.status, 201);
    createdEmergencyId = sosRes.body.data.emergencyId;

    // Provider accepts SOS -> automatically creates EmergencyTrip
    const acceptRes = await request(app)
      .post(`/api/providers/emergency-requests/${createdEmergencyId}/accept`)
      .set('Authorization', `Bearer ${providerUser.token}`)
      .send({
        ambulanceId: ambulance._id,
        destinationHospital: {
          name: 'AIIMS Trauma Center',
          address: 'Ansari Nagar, New Delhi',
          location: { type: 'Point', coordinates: [77.21, 28.5672] },
        },
      });
    assert.equal(acceptRes.status, 200);
    assert.ok(acceptRes.body.data.trip?.tripId);
    createdTripId = acceptRes.body.data.trip.tripId;

    // Driver 2 MUST NOT see Driver 1's trip
    const drv2TripRes = await request(app)
      .get(`/api/driver/trips/${createdTripId}`)
      .set('Authorization', `Bearer ${driver2Token}`);
    assert.equal(drv2TripRes.status, 404);

    // Driver 1 sees active trip on dashboard
    const drv1Me = await request(app)
      .get('/api/driver/me')
      .set('Authorization', `Bearer ${driver1Token}`);
    assert.equal(drv1Me.status, 200);
    assert.equal(drv1Me.body.data.activeTrip.tripId, createdTripId);

    // Driver 1 steps through full 7-step emergency workflow
    const transitions = [
      'ACCEPTED',
      'EN_ROUTE_TO_PICKUP',
      'ARRIVED_AT_PICKUP',
      'PATIENT_PICKED_UP',
      'EN_ROUTE_TO_HOSPITAL',
      'COMPLETED',
    ];

    for (const nextStatus of transitions) {
      // Send a GPS breadcrumb during active trip
      if (nextStatus === 'EN_ROUTE_TO_PICKUP') {
        const moveRes = await request(app)
          .post('/api/driver/location')
          .set('Authorization', `Bearer ${driver1Token}`)
          .send({
            latitude: 28.6145,
            longitude: 77.2102,
            accuracy: 10,
            timestamp: new Date().toISOString(),
          });
        assert.equal(moveRes.status, 200);
      }

      const stepRes = await request(app)
        .patch(`/api/driver/trips/${createdTripId}/status`)
        .set('Authorization', `Bearer ${driver1Token}`)
        .send({ status: nextStatus, notes: `Reached ${nextStatus}` });
      assert.equal(
        stepRes.status,
        200,
        `Transition to ${nextStatus} failed: ${JSON.stringify(stepRes.body)}`
      );
      assert.equal(stepRes.body.data.status, nextStatus);
    }

    // Verify TripStatusHistory, Location History, and Analytics
    const tripDetailRes = await request(app)
      .get(`/api/providers/trips/${createdTripId}`)
      .set('Authorization', `Bearer ${providerUser.token}`);
    assert.equal(tripDetailRes.status, 200);
    assert.equal(tripDetailRes.body.data.trip.status, 'COMPLETED');
    assert.ok(tripDetailRes.body.data.trip.acceptedAt);
    assert.ok(tripDetailRes.body.data.trip.arrivedAtPickupAt);
    assert.ok(tripDetailRes.body.data.trip.patientPickedUpAt);
    assert.ok(tripDetailRes.body.data.trip.completedAt);
    assert.equal(tripDetailRes.body.data.statusHistory.length, 7); // ASSIGNED + 6 transitions
    assert.ok(tripDetailRes.body.data.locationHistory.length >= 1);

    const analyticsRes = await request(app)
      .get('/api/providers/analytics')
      .set('Authorization', `Bearer ${providerUser.token}`);
    assert.equal(analyticsRes.status, 200);
    assert.equal(analyticsRes.body.data.summary.completedTrips, 1);
  });

  test('6. Deactivating a driver immediately blocks login and API access', async () => {
    const deactRes = await request(app)
      .patch(`/api/providers/drivers/${driver1._id}`)
      .set('Authorization', `Bearer ${providerUser.token}`)
      .send({ isActive: false });
    assert.equal(deactRes.status, 200);

    // Existing token is immediately rejected
    const blockedMe = await request(app)
      .get('/api/driver/me')
      .set('Authorization', `Bearer ${driver1Token}`);
    assert.equal(blockedMe.status, 403);

    // Fresh login is also rejected
    const blockedLogin = await request(app).post('/api/users/login').send({
      email: 'vikram.driver@apexfleet.in',
      password: 'DriverNewPass123!',
    });
    assert.equal(blockedLogin.status, 403);
  });
});
