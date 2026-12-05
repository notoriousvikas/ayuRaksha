import test, { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-super-secret-jwt-key-for-ayuraksha-emergency';
process.env.NOTIFICATION_MODE = 'dev';

import app from '../app.js';
import { Emergency } from '../modules/emergency/models/emergency.model.js';
import { EmergencyEvent } from '../modules/emergency/models/emergency-event.model.js';
import { NotificationLog } from '../modules/emergency/models/notification-log.model.js';
import { Ambulance } from '../modules/providers/models/ambulance.model.js';

let mongod;

async function registerUser({ name, email, password = 'Password123!', role = 'patient', bloodGroup, allergies }) {
  const res = await request(app).post('/api/users/register').send({
    name,
    email,
    password,
    role,
    bloodGroup,
    allergies,
  });
  assert.equal(res.status, 201, `Register failed for ${email}: ${JSON.stringify(res.body)}`);
  return {
    token: res.body.token,
    user: res.body.data.user,
  };
}

describe('AyuRaksha Full-Stack Emergency & Ambulance Management System', () => {
  let patient1;
  let patient2;
  let adminUser;
  let providerUser1;
  let providerUser2;
  let unverifiedProviderUser;
  let driverUser;

  let verifiedProvider1;
  let verifiedProvider2;
  let ambulance1;
  let ambulance2;
  let driver1;
  let createdEmergencyId;

  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());

    // Ensure geospatial & unique indexes exist before running tests
    await Promise.all([
      Emergency.syncIndexes(),
      Ambulance.syncIndexes(),
    ]);

    patient1 = await registerUser({
      name: 'Aarav Sharma',
      email: 'aarav.patient@test.io',
      role: 'patient',
      bloodGroup: 'O+',
      allergies: ['Penicillin'],
    });
    patient2 = await registerUser({
      name: 'Priya Verma',
      email: 'priya.patient@test.io',
      role: 'patient',
    });
    adminUser = await registerUser({
      name: 'Super Admin',
      email: 'admin@test.io',
      role: 'admin',
    });
    providerUser1 = await registerUser({
      name: 'Apollo Fleet Ops',
      email: 'provider1@test.io',
      role: 'provider',
    });
    providerUser2 = await registerUser({
      name: 'MedRescue Ops',
      email: 'provider2@test.io',
      role: 'provider',
    });
    unverifiedProviderUser = await registerUser({
      name: 'Unverified Ambulance',
      email: 'unverified@test.io',
      role: 'provider',
    });
    driverUser = await registerUser({
      name: 'Rajesh Driver',
      email: 'driver1@test.io',
      role: 'driver',
    });
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  test('1. Unauthenticated SOS request is rejected with 401', async () => {
    const res = await request(app).post('/api/emergency/sos').send({
      emergencyType: 'ROAD_ACCIDENT',
      location: { type: 'Point', coordinates: [77.209, 28.6139] },
    });
    assert.equal(res.status, 401);
  });

  test('2. Invalid emergency category is rejected with 400', async () => {
    const res = await request(app)
      .post('/api/emergency/sos')
      .set('Authorization', `Bearer ${patient1.token}`)
      .send({
        emergencyType: 'FAKE_CATEGORY',
        location: { type: 'Point', coordinates: [77.209, 28.6139] },
      });
    assert.equal(res.status, 400);
  });

  test('3. Invalid coordinates are rejected with 400', async () => {
    const res = await request(app)
      .post('/api/emergency/sos')
      .set('Authorization', `Bearer ${patient1.token}`)
      .send({
        emergencyType: 'ROAD_ACCIDENT',
        location: { type: 'Point', coordinates: [999, 28.6139] },
      });
    assert.equal(res.status, 400);
  });

  test('4. Emergency contacts CRUD & family notification consent', async () => {
    const c1 = await request(app)
      .post('/api/emergency-contacts')
      .set('Authorization', `Bearer ${patient1.token}`)
      .send({
        contactName: 'Meera Sharma',
        phone: '+919876543210',
        relationship: 'Mother',
        isPrimary: true,
        notificationConsent: true,
      });
    assert.equal(c1.status, 201);

    const c2 = await request(app)
      .post('/api/emergency-contacts')
      .set('Authorization', `Bearer ${patient1.token}`)
      .send({
        contactName: 'Opted Out Contact',
        phone: '+919876543211',
        relationship: 'Friend',
        notificationConsent: false,
      });
    assert.equal(c2.status, 201);

    const list = await request(app)
      .get('/api/emergency-contacts')
      .set('Authorization', `Bearer ${patient1.token}`);
    assert.equal(list.status, 200);
    assert.equal(list.body.results, 2);
  });

  test('5. Provider registration starts PENDING and unverified provider cannot receive requests', async () => {
    const regUnverified = await request(app)
      .post('/api/providers/register')
      .set('Authorization', `Bearer ${unverifiedProviderUser.token}`)
      .send({
        organizationName: 'Unverified Ambulance Co',
        registrationDetails: { registrationNumber: 'UNV-001' },
        contactDetails: { phone: '+911111111111', email: 'unv@test.io' },
      });
    assert.equal(regUnverified.status, 201);
    assert.equal(regUnverified.body.data.verificationStatus, 'PENDING');

    const reqAttempt = await request(app)
      .get('/api/providers/emergency-requests')
      .set('Authorization', `Bearer ${unverifiedProviderUser.token}`);
    assert.equal(reqAttempt.status, 403);
  });

  test('6. Admin verifies providers and ambulances become eligible', async () => {
    // Register Provider 1 & Provider 2
    const r1 = await request(app)
      .post('/api/providers/register')
      .set('Authorization', `Bearer ${providerUser1.token}`)
      .send({
        organizationName: 'Apollo Emergency Fleet',
        registrationDetails: { registrationNumber: 'REG-AP-101' },
        contactDetails: { phone: '+919000000001', email: 'apollo@test.io' },
      });
    assert.equal(r1.status, 201);
    verifiedProvider1 = r1.body.data;

    const r2 = await request(app)
      .post('/api/providers/register')
      .set('Authorization', `Bearer ${providerUser2.token}`)
      .send({
        organizationName: 'MedRescue Ambulance Network',
        registrationDetails: { registrationNumber: 'REG-MR-202' },
        contactDetails: { phone: '+919000000002', email: 'medrescue@test.io' },
      });
    assert.equal(r2.status, 201);
    verifiedProvider2 = r2.body.data;

    // Add ambulances before verification
    const a1 = await request(app)
      .post('/api/providers/ambulances')
      .set('Authorization', `Bearer ${providerUser1.token}`)
      .send({
        vehicleNumber: 'DL01ALS1001',
        ambulanceType: 'ALS',
        equipmentCapabilities: ['OXYGEN', 'DEFIBRILLATOR'],
        location: { type: 'Point', coordinates: [77.210, 28.615] },
      });
    assert.equal(a1.status, 201);
    ambulance1 = a1.body.data;

    // Unverified ambulance cannot be set AVAILABLE
    const availBeforeVerify = await request(app)
      .patch(`/api/providers/ambulances/${ambulance1._id}`)
      .set('Authorization', `Bearer ${providerUser1.token}`)
      .send({ availability: 'AVAILABLE' });
    assert.equal(availBeforeVerify.status, 403);

    const a2 = await request(app)
      .post('/api/providers/ambulances')
      .set('Authorization', `Bearer ${providerUser2.token}`)
      .send({
        vehicleNumber: 'DL01ALS2002',
        ambulanceType: 'ALS',
        equipmentCapabilities: ['OXYGEN', 'DEFIBRILLATOR'],
        location: { type: 'Point', coordinates: [77.212, 28.616] },
      });
    assert.equal(a2.status, 201);
    ambulance2 = a2.body.data;

    // Register driver for Provider 1
    const d1 = await request(app)
      .post('/api/providers/drivers')
      .set('Authorization', `Bearer ${providerUser1.token}`)
      .send({
        name: 'Rajesh Driver',
        phone: '+919000000099',
        userId: driverUser.user._id,
        licenseDetails: { licenseNumber: 'DL-DRV-999' },
        assignedAmbulanceId: ambulance1._id,
      });
    assert.equal(d1.status, 201);
    driver1 = d1.body.data;

    // Admin verifies both providers
    const v1 = await request(app)
      .patch(`/api/admin/providers/${verifiedProvider1._id}/verify`)
      .set('Authorization', `Bearer ${adminUser.token}`)
      .send({ notes: 'Documents verified' });
    assert.equal(v1.status, 200);
    assert.equal(v1.body.data.verificationStatus, 'VERIFIED');

    const v2 = await request(app)
      .patch(`/api/admin/providers/${verifiedProvider2._id}/verify`)
      .set('Authorization', `Bearer ${adminUser.token}`)
      .send({ notes: 'Documents verified' });
    assert.equal(v2.status, 200);

    // Now set both ambulances AVAILABLE
    const setAvail1 = await request(app)
      .patch(`/api/providers/ambulances/${ambulance1._id}`)
      .set('Authorization', `Bearer ${providerUser1.token}`)
      .send({ availability: 'AVAILABLE' });
    assert.equal(setAvail1.status, 200);
    assert.equal(setAvail1.body.data.availability, 'AVAILABLE');

    const setAvail2 = await request(app)
      .patch(`/api/providers/ambulances/${ambulance2._id}`)
      .set('Authorization', `Bearer ${providerUser2.token}`)
      .send({ availability: 'AVAILABLE' });
    assert.equal(setAvail2.status, 200);
  });

  test('7. Stale provider GPS, off-duty driver, and unauthorized ambulance location updates are rejected', async () => {
    // Off-duty driver cannot send location
    const offDutyRes = await request(app)
      .post(`/api/providers/ambulances/${ambulance1._id}/location`)
      .set('Authorization', `Bearer ${driverUser.token}`)
      .send({
        location: { type: 'Point', coordinates: [77.210, 28.615] },
      });
    assert.equal(offDutyRes.status, 403);

    // Put driver ON_DUTY with locationSharingEnabled
    const dutyRes = await request(app)
      .patch(`/api/providers/drivers/${driver1._id}/duty`)
      .set('Authorization', `Bearer ${driverUser.token}`)
      .send({ dutyStatus: 'ON_DUTY', locationSharingEnabled: true });
    assert.equal(dutyRes.status, 200);

    // Stale GPS timestamp (20 minutes ago) rejected with 400
    const staleRes = await request(app)
      .post(`/api/providers/ambulances/${ambulance1._id}/location`)
      .set('Authorization', `Bearer ${driverUser.token}`)
      .send({
        location: { type: 'Point', coordinates: [77.210, 28.615] },
        timestamp: new Date(Date.now() - 20 * 60 * 1000).toISOString(),
      });
    assert.equal(staleRes.status, 400);

    // Unauthorized user (patient2) cannot update ambulance location
    const unauthLoc = await request(app)
      .post(`/api/providers/ambulances/${ambulance1._id}/location`)
      .set('Authorization', `Bearer ${patient2.token}`)
      .send({
        location: { type: 'Point', coordinates: [77.210, 28.615] },
      });
    assert.equal(unauthLoc.status, 403);

    // Fresh location update from on-duty driver succeeds
    const freshRes = await request(app)
      .post(`/api/providers/ambulances/${ambulance1._id}/location`)
      .set('Authorization', `Bearer ${driverUser.token}`)
      .send({
        location: { type: 'Point', coordinates: [77.210, 28.615] },
        locationAccuracy: 10,
      });
    assert.equal(freshRes.status, 200);
  });

  test('8. Patient SOS creation persists record, matches verified nearby providers, notifies consented contacts (dev adapter), and handles duplicate idempotency', async () => {
    const idempotencyKey = 'sos-idem-key-001';
    const res = await request(app)
      .post('/api/emergency/sos')
      .set('Authorization', `Bearer ${patient1.token}`)
      .set('Idempotency-Key', idempotencyKey)
      .send({
        emergencyType: 'HEART_ATTACK_CHEST_PAIN',
        description: 'Severe chest pain at home',
        location: { type: 'Point', coordinates: [77.209, 28.6139] },
        locationAccuracy: 12,
        source: 'MEDIVAULT_WEB',
      });

    assert.equal(res.status, 201);
    assert.ok(res.body.data.emergencyId.startsWith('EMG-'));
    assert.equal(res.body.data.status, 'PROVIDER_NOTIFIED');
    assert.equal(res.body.data.matchedProvidersCount, 2);

    // Only consented contact notified via dev simulated adapter
    assert.equal(res.body.data.familyNotifications.length, 1);
    assert.equal(res.body.data.familyNotifications[0].status, 'SIMULATED');
    assert.equal(res.body.data.familyNotifications[0].channel, 'DEV_SIMULATED');

    createdEmergencyId = res.body.data.emergencyId;

    // Duplicate SOS submission with same idempotency key returns same record without duplicating
    const dupRes = await request(app)
      .post('/api/emergency/sos')
      .set('Authorization', `Bearer ${patient1.token}`)
      .set('Idempotency-Key', idempotencyKey)
      .send({
        emergencyType: 'HEART_ATTACK_CHEST_PAIN',
        location: { type: 'Point', coordinates: [77.209, 28.6139] },
      });
    assert.equal(dupRes.status, 200);
    assert.equal(dupRes.body.duplicate, true);
    assert.equal(dupRes.body.data.emergencyId, createdEmergencyId);

    const countInDb = await Emergency.countDocuments({ patientId: patient1.user._id });
    assert.equal(countInDb, 1);
  });

  test('9. Patient cannot access another patient emergency or update their location', async () => {
    const otherGet = await request(app)
      .get(`/api/emergency/${createdEmergencyId}`)
      .set('Authorization', `Bearer ${patient2.token}`);
    assert.equal(otherGet.status, 403);

    const otherLoc = await request(app)
      .post(`/api/emergency/${createdEmergencyId}/location`)
      .set('Authorization', `Bearer ${patient2.token}`)
      .send({ location: { type: 'Point', coordinates: [77.209, 28.6139] } });
    assert.equal(otherLoc.status, 403);
  });

  test('10. Two providers racing to accept the same emergency: only one succeeds (atomic acceptance)', async () => {
    const [acc1, acc2] = await Promise.all([
      request(app)
        .post(`/api/providers/emergency-requests/${createdEmergencyId}/accept`)
        .set('Authorization', `Bearer ${providerUser1.token}`)
        .send({ ambulanceId: ambulance1._id }),
      request(app)
        .post(`/api/providers/emergency-requests/${createdEmergencyId}/accept`)
        .set('Authorization', `Bearer ${providerUser2.token}`)
        .send({ ambulanceId: ambulance2._id }),
    ]);

    const statuses = [acc1.status, acc2.status].sort();
    assert.deepEqual(statuses, [200, 409]);

    const winnerToken = acc1.status === 200 ? providerUser1.token : providerUser2.token;
    const loserToken = acc1.status === 200 ? providerUser2.token : providerUser1.token;

    // Ensure loser cannot update status or view medical handoff
    const loserStatusAttempt = await request(app)
      .patch(`/api/providers/emergencies/${createdEmergencyId}/status`)
      .set('Authorization', `Bearer ${loserToken}`)
      .send({ status: 'DISPATCHED' });
    assert.equal(loserStatusAttempt.status, 403);

    // Invalid status transition (ACCEPTED -> COMPLETED directly) rejected with 400
    const invalidTrans = await request(app)
      .patch(`/api/providers/emergencies/${createdEmergencyId}/status`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ status: 'COMPLETED' });
    assert.equal(invalidTrans.status, 400);

    // Medical handoff BEFORE arrival verification is blocked (403)
    const handoffBeforeArrival = await request(app)
      .get(`/api/emergency/${createdEmergencyId}/medical-handoff`)
      .set('Authorization', `Bearer ${winnerToken}`);
    assert.equal(handoffBeforeArrival.status, 403);

    // Valid status transitions: ACCEPTED -> DISPATCHED -> ON_THE_WAY
    const disp = await request(app)
      .patch(`/api/providers/emergencies/${createdEmergencyId}/status`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ status: 'DISPATCHED' });
    assert.equal(disp.status, 200);

    const otw = await request(app)
      .patch(`/api/providers/emergencies/${createdEmergencyId}/status`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ status: 'ON_THE_WAY' });
    assert.equal(otw.status, 200);

    // Arrival verification fails if GPS is too far (e.g., 5km away)
    const farArrival = await request(app)
      .post(`/api/emergency/${createdEmergencyId}/verify-arrival`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({
        ambulanceCoordinates: [77.260, 28.650],
        staffConfirmed: true,
      });
    assert.equal(farArrival.status, 400);

    // Arrival verification fails without staffConfirmed: true
    const noStaffArrival = await request(app)
      .post(`/api/emergency/${createdEmergencyId}/verify-arrival`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({
        ambulanceCoordinates: [77.2091, 28.6139],
        staffConfirmed: false,
      });
    assert.equal(noStaffArrival.status, 400);

    // Valid arrival verification (proximity + staffConfirmed) unlocks medical handoff
    const validArrival = await request(app)
      .post(`/api/emergency/${createdEmergencyId}/verify-arrival`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({
        ambulanceCoordinates: [77.2091, 28.6139],
        staffConfirmed: true,
        notes: 'On scene with patient',
      });
    assert.equal(validArrival.status, 200);
    assert.equal(validArrival.body.data.status, 'ARRIVED');

    // Authorized provider retrieves Emergency Medical Summary with provenance labels
    const handoffRes = await request(app)
      .get(`/api/emergency/${createdEmergencyId}/medical-handoff`)
      .set('Authorization', `Bearer ${winnerToken}`);
    assert.equal(handoffRes.status, 200);
    assert.equal(handoffRes.body.data.patientIdentity.bloodGroup, 'O+');
    assert.deepEqual(handoffRes.body.data.knownAllergies.items, ['Penicillin']);
    assert.ok(handoffRes.body.data.accessMetadata.clinicalDisclaimer.includes('UNAVAILABLE'));

    // Unauthorized provider still cannot access handoff
    const unauthHandoff = await request(app)
      .get(`/api/emergency/${createdEmergencyId}/medical-handoff`)
      .set('Authorization', `Bearer ${loserToken}`);
    assert.equal(unauthHandoff.status, 403);

    // Complete trip: ARRIVED -> PICKED_UP -> COMPLETED
    const picked = await request(app)
      .patch(`/api/providers/emergencies/${createdEmergencyId}/status`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ status: 'PICKED_UP' });
    assert.equal(picked.status, 200);

    const completed = await request(app)
      .patch(`/api/providers/emergencies/${createdEmergencyId}/status`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ status: 'COMPLETED' });
    assert.equal(completed.status, 200);
    assert.equal(completed.body.data.status, 'COMPLETED');
  });

  test('11. Emergency cancellation & emergency history work properly', async () => {
    // Create a second SOS with manual address fallback (no GPS)
    const sos2 = await request(app)
      .post('/api/emergency/sos')
      .set('Authorization', `Bearer ${patient1.token}`)
      .send({
        emergencyType: 'INJURY_BLEEDING',
        manualAddress: 'Sector 18 Metro Gate 2, Noida',
      });
    assert.equal(sos2.status, 201);
    const id2 = sos2.body.data.emergencyId;

    // Unauthorized user cannot cancel
    const badCancel = await request(app)
      .post(`/api/emergency/${id2}/cancel`)
      .set('Authorization', `Bearer ${patient2.token}`)
      .send({ reason: 'Prank' });
    assert.equal(badCancel.status, 403);

    // Owner cancels cleanly
    const okCancel = await request(app)
      .post(`/api/emergency/${id2}/cancel`)
      .set('Authorization', `Bearer ${patient1.token}`)
      .send({ reason: 'Taken to hospital privately' });
    assert.equal(okCancel.status, 200);
    assert.equal(okCancel.body.data.status, 'CANCELLED');

    // History returns both persistent emergencies
    const hist = await request(app)
      .get('/api/emergency/history')
      .set('Authorization', `Bearer ${patient1.token}`);
    assert.equal(hist.status, 200);
    assert.equal(hist.body.results, 2);

    // Immutable audit events exist
    const eventsCount = await EmergencyEvent.countDocuments({ emergencyId: createdEmergencyId });
    assert.ok(eventsCount >= 6);

    // Notification logs persisted
    const notifCount = await NotificationLog.countDocuments({ emergencyId: createdEmergencyId });
    assert.ok(notifCount >= 3);
  });
});
