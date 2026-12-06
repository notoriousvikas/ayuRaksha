import test, { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-super-secret-jwt-key-for-security-suite';
process.env.APP_OPERATIONAL_SECRET = 'test-operational-secret-for-audit-hmac';
process.env.NOTIFICATION_MODE = 'dev';

import app from '../app.js';
import { User } from '../modules/users/user.model.js';
import { Record } from '../modules/records/record.model.js';
import { ConsentGrant } from '../security/consent.model.js';
import { SecurityAuditLog } from '../security/audit.model.js';
import { Emergency } from '../modules/emergency/models/emergency.model.js';
import { EmergencyProvider } from '../modules/providers/models/emergency-provider.model.js';
import { Ambulance } from '../modules/providers/models/ambulance.model.js';
import { Driver } from '../modules/providers/models/driver.model.js';
import {
  generateDEK,
  encryptAES256GCM,
  decryptAES256GCM,
  packEncryptedBlob,
  unpackEncryptedBlob,
} from '../security/encryption.service.js';
import {
  generateX25519KeyPair,
  wrapDEKForPublicKey,
  unwrapDEKWithPrivateKey,
} from '../security/key-exchange.service.js';
import {
  validateFileSignature,
  fetchEncryptedAssetBuffer,
} from '../security/file-security.service.js';
import { EmergencyAccessGrant } from '../security/emergency-access.service.js';

let mongod;

async function registerAndLogin({ name, email, password = 'StrongPassword123!', role = 'patient' }) {
  const res = await request(app).post('/api/users/register').send({
    name,
    email,
    password,
    role,
  });
  assert.equal(res.status, 201, `Register failed for ${email}: ${JSON.stringify(res.body)}`);
  return {
    token: res.body.token,
    user: res.body.data.user,
    cookies: res.headers['set-cookie'],
  };
}

describe('MediVault–AyuRaksha Privacy-First Security Architecture Suite', () => {
  let patientA;
  let patientB;
  let doctor1;
  let admin;
  let providerUser;
  let driverA;
  let driverB;

  let patientAKeys;
  let doctor1Keys;
  let patientARecordId;
  let patientADek;
  const originalPlaintext = Buffer.from('CONFIDENTIAL-PATIENT-A-ECG-REPORT-NORMAL-SINUS-RHYTHM', 'utf8');

  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await Promise.all([Emergency.syncIndexes(), Ambulance.syncIndexes()]);

    patientA = await registerAndLogin({
      name: 'Patient Alice',
      email: 'alice.sec@test.io',
      role: 'patient',
    });
    patientB = await registerAndLogin({
      name: 'Patient Bob',
      email: 'bob.sec@test.io',
      role: 'patient',
    });
    doctor1 = await registerAndLogin({
      name: 'Dr. Priya',
      email: 'priya.doc@test.io',
      role: 'doctor',
    });
    admin = await registerAndLogin({
      name: 'Security Admin',
      email: 'sec.admin@test.io',
      role: 'admin',
    });
    providerUser = await registerAndLogin({
      name: 'SafeRide Provider',
      email: 'saferide@test.io',
      role: 'provider',
    });

    // Admin verifies doctor1
    const verifyDocRes = await request(app)
      .patch(`/api/admin/doctors/${doctor1.user._id}/verify`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ status: 'verified' });
    assert.equal(verifyDocRes.status, 200);

    // Initialize X25519 key vaults for Patient A and Doctor 1
    patientAKeys = generateX25519KeyPair();
    doctor1Keys = generateX25519KeyPair();

    const initPatientVault = await request(app)
      .post('/api/security/keys/vault')
      .set('Authorization', `Bearer ${patientA.token}`)
      .send({
        identityPublicKey: patientAKeys.publicKey,
        encryptedPrivateKey: {
          ciphertext: 'client-encrypted-privkey-ciphertext',
          iv: '0123456789abcdef',
          authTag: 'fedcba9876543210fedcba98',
          salt: 'random-salt-16-bytes',
        },
      });
    assert.equal(initPatientVault.status, 201);

    const initDoctorVault = await request(app)
      .post('/api/security/keys/vault')
      .set('Authorization', `Bearer ${doctor1.token}`)
      .send({
        identityPublicKey: doctor1Keys.publicKey,
        encryptedPrivateKey: {
          ciphertext: 'doc-encrypted-privkey-ciphertext',
          iv: '0123456789abcdef',
          authTag: 'fedcba9876543210fedcba98',
          salt: 'random-salt-16-bytes',
        },
      });
    assert.equal(initDoctorVault.status, 201);
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  test('1. Argon2id password hashing & secrets are never returned in API responses', async () => {
    const rawUser = await User.findById(patientA.user._id).select('+password').lean();
    assert.ok(rawUser.password.startsWith('$argon2id$'), 'Password must be hashed with Argon2id');
    assert.equal(patientA.user.password, undefined, 'API response must never include password');
    assert.equal(patientA.user.fcmTokens, undefined, 'API response must never include fcmTokens');

    const meRes = await request(app)
      .get('/api/users/me')
      .set('Authorization', `Bearer ${patientA.token}`);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.password, undefined);
  });

  test('2. Tampered encrypted files fail AES-256-GCM authentication & wrong keys fail decryption', () => {
    const dek = generateDEK();
    const wrongDek = generateDEK();
    const sealed = encryptAES256GCM(originalPlaintext, dek);

    // Wrong key fails
    assert.throws(() => decryptAES256GCM(sealed, wrongDek));

    // Tampered ciphertext fails
    const tamperedCiphertext = Buffer.from(sealed.ciphertext);
    tamperedCiphertext[0] ^= 0xff;
    assert.throws(() =>
      decryptAES256GCM({ ...sealed, ciphertext: tamperedCiphertext }, dek)
    );

    // Tampered authTag fails
    const tamperedTag = Buffer.from(sealed.authTag);
    tamperedTag[0] ^= 0xff;
    assert.throws(() =>
      decryptAES256GCM({ ...sealed, authTag: tamperedTag }, dek)
    );

    // Wrong X25519 private key fails DEK unwrap
    const wrapped = wrapDEKForPublicKey(dek, doctor1Keys.publicKey);
    assert.throws(() =>
      unwrapDEKWithPrivateKey(wrapped, patientAKeys.privateKey, doctor1Keys.publicKey)
    );
  });

  test('3. File signature validation blocks spoofed executables & client uploads AYU1 ciphertext', async () => {
    // Executable MZ header disguised as PDF must be rejected
    const fakePdf = Buffer.from('MZ\x90\x00ThisIsAnExecutableNotAPDF');
    assert.throws(() => validateFileSignature(fakePdf, 'application/pdf'));

    // Client-side encrypts medical file with unique DEK
    patientADek = generateDEK();
    const sealed = encryptAES256GCM(originalPlaintext, patientADek);
    const ayuBlob = packEncryptedBlob(sealed);
    const wrappedOwnerKey = wrapDEKForPublicKey(patientADek, patientAKeys.publicKey);

    const uploadRes = await request(app)
      .post('/api/records/encrypted')
      .set('Authorization', `Bearer ${patientA.token}`)
      .field('title', 'Encrypted ECG Report')
      .field('category', 'Cardiology')
      .field('wrappedOwnerKey', JSON.stringify(wrappedOwnerKey))
      .field(
        'encryptionMetadata',
        JSON.stringify({ originalMimeType: 'text/plain', originalSize: originalPlaintext.length })
      )
      .attach('file', ayuBlob, {
        filename: 'encrypted.enc',
        contentType: 'application/x-ayuraksha-encrypted',
      });

    assert.equal(uploadRes.status, 201);
    patientARecordId = uploadRes.body.data._id;
    assert.equal(uploadRes.body.data.isEncrypted, true);

    // Verify stored vault file is ciphertext (AYU1) and contains NO plaintext
    const storedRecord = await Record.findById(patientARecordId).lean();
    const rawStored = await fetchEncryptedAssetBuffer(
      storedRecord.encryption.assetId,
      storedRecord.encryption.storageProvider
    );
    assert.equal(rawStored.subarray(0, 4).toString('ascii'), 'AYU1');
    assert.equal(rawStored.includes(originalPlaintext), false);

    // Verify public /uploads static route does not expose files
    const staticProbe = await request(app).get(`/uploads/${storedRecord.encryption.assetId}`);
    assert.equal(staticProbe.status, 404);
  });

  test('4. Patient B cannot access Patient A records (IDOR/BOLA blocked)', async () => {
    const metaRes = await request(app)
      .get(`/api/records/${patientARecordId}`)
      .set('Authorization', `Bearer ${patientB.token}`);
    assert.equal(metaRes.status, 404);

    const dlRes = await request(app)
      .get(`/api/records/${patientARecordId}/download`)
      .set('Authorization', `Bearer ${patientB.token}`);
    assert.equal(dlRes.status, 403);
  });

  test('5. Admin cannot bypass medical-record authorization', async () => {
    const adminAllRecords = await request(app)
      .get('/api/admin/records')
      .set('Authorization', `Bearer ${admin.token}`);
    assert.equal(adminAllRecords.status, 403);

    const adminRecordById = await request(app)
      .get(`/api/records/${patientARecordId}`)
      .set('Authorization', `Bearer ${admin.token}`);
    assert.equal(adminRecordById.status, 403);

    const adminDownload = await request(app)
      .get(`/api/records/${patientARecordId}/download`)
      .set('Authorization', `Bearer ${admin.token}`);
    assert.equal(adminDownload.status, 403);
  });

  test('6. Doctor without consent cannot access/decrypt; consent grant enables local decryption; revocation & expiry block future access', async () => {
    // Doctor without consent is blocked
    const noConsentRes = await request(app)
      .get(`/api/records/${patientARecordId}/download`)
      .set('Authorization', `Bearer ${doctor1.token}`);
    assert.equal(noConsentRes.status, 403);

    // Doctor requests consent
    const reqConsentRes = await request(app)
      .post('/api/consent/request')
      .set('Authorization', `Bearer ${doctor1.token}`)
      .send({
        patientId: patientA.user._id,
        recordIds: [patientARecordId],
        reason: 'Cardiology review',
        durationMinutes: 60,
      });
    assert.equal(reqConsentRes.status, 201);
    const consentId = reqConsentRes.body.data._id;

    // Patient fetches doctor's public key and wraps DEK locally
    const pubKeyRes = await request(app)
      .get(`/api/security/keys/public/${doctor1.user._id}`)
      .set('Authorization', `Bearer ${patientA.token}`);
    assert.equal(pubKeyRes.status, 200);
    const wrappedForDoctor = wrapDEKForPublicKey(
      patientADek,
      pubKeyRes.body.data.identityPublicKey
    );

    const approveRes = await request(app)
      .post(`/api/consent/${consentId}/approve`)
      .set('Authorization', `Bearer ${patientA.token}`)
      .send({
        approvedRecordIds: [patientARecordId],
        wrappedKeys: [{ recordId: patientARecordId, ...wrappedForDoctor }],
        durationMinutes: 60,
      });
    assert.equal(approveRes.status, 200);

    // Doctor downloads encrypted blob & unwraps DEK locally
    const dlRes = await request(app)
      .get(`/api/records/${patientARecordId}/download`)
      .set('Authorization', `Bearer ${doctor1.token}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    assert.equal(dlRes.status, 200);
    const wrappedHeader = JSON.parse(
      Buffer.from(dlRes.headers['x-wrapped-key'], 'base64url').toString('utf8')
    );
    const unwrappedDek = unwrapDEKWithPrivateKey(
      wrappedHeader,
      doctor1Keys.privateKey,
      doctor1Keys.publicKey
    );
    const unpacked = unpackEncryptedBlob(dlRes.body);
    const decrypted = decryptAES256GCM(unpacked, unwrappedDek);
    assert.deepEqual(decrypted, originalPlaintext);

    // Patient revokes consent -> future access immediately blocked
    const revokeRes = await request(app)
      .post(`/api/consent/${consentId}/revoke`)
      .set('Authorization', `Bearer ${patientA.token}`)
      .send({ reason: 'Consultation complete' });
    assert.equal(revokeRes.status, 200);

    const afterRevokeRes = await request(app)
      .get(`/api/records/${patientARecordId}/download`)
      .set('Authorization', `Bearer ${doctor1.token}`);
    assert.equal(afterRevokeRes.status, 403);

    // Expired consent cannot be reused
    const expiredGrant = await ConsentGrant.create({
      patientId: patientA.user._id,
      doctorId: doctor1.user._id,
      status: 'approved',
      approvedRecordIds: [patientARecordId],
      wrappedKeys: [{ recordId: patientARecordId, ...wrappedForDoctor }],
      approvedAt: new Date(Date.now() - 120 * 60 * 1000),
      expiresAt: new Date(Date.now() - 60 * 1000),
    });
    const afterExpiryRes = await request(app)
      .get(`/api/records/${patientARecordId}/download`)
      .set('Authorization', `Bearer ${doctor1.token}`);
    assert.equal(afterExpiryRes.status, 403);
    await ConsentGrant.deleteOne({ _id: expiredGrant._id });
  });

  test('7. Ambulance Driver A cannot access Driver B cases or opaque emergency references; expired references rejected', async () => {
    const provReg = await request(app)
      .post('/api/providers/register')
      .set('Authorization', `Bearer ${providerUser.token}`)
      .send({
        organizationName: 'SafeRide EMS',
        registrationDetails: { registrationNumber: 'SAFERIDE-2026-001' },
        contactDetails: {
          phone: '+919900001111',
          emergencyHotline: '+919900001999',
          email: 'ops@saferide.in',
          city: 'New Delhi',
        },
        baseLocation: { coordinates: [77.209, 28.6139], address: 'Delhi' },
      });
    assert.equal(provReg.status, 201);
    const providerId = provReg.body.data._id;

    await request(app)
      .patch(`/api/admin/providers/${providerId}/verify`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ status: 'verified' });

    const drvARes = await request(app)
      .post('/api/providers/drivers')
      .set('Authorization', `Bearer ${providerUser.token}`)
      .send({
        name: 'Driver A',
        email: 'drva.sec@test.io',
        phone: '+919900001112',
        licenseDetails: { licenseNumber: 'DL-SEC-001' },
      });
    assert.equal(drvARes.status, 201, JSON.stringify(drvARes.body));
    const drvBRes = await request(app)
      .post('/api/providers/drivers')
      .set('Authorization', `Bearer ${providerUser.token}`)
      .send({
        name: 'Driver B',
        email: 'drvb.sec@test.io',
        phone: '+919900001113',
        licenseDetails: { licenseNumber: 'DL-SEC-002' },
      });
    assert.equal(drvBRes.status, 201, JSON.stringify(drvBRes.body));

    const loginA = await request(app).post('/api/users/login').send({
      email: 'drva.sec@test.io',
      password: drvARes.body.onboardingCredentials.temporaryPassword,
    });
    const loginB = await request(app).post('/api/users/login').send({
      email: 'drvb.sec@test.io',
      password: drvBRes.body.onboardingCredentials.temporaryPassword,
    });
    driverA = { token: loginA.body.token, user: loginA.body.data.user, driverId: drvARes.body.data._id };
    driverB = { token: loginB.body.token, user: loginB.body.data.user, driverId: drvBRes.body.data._id };

    const emergency = await Emergency.create({
      emergencyId: 'EMG-SEC-TEST-001',
      patientId: patientA.user._id,
      emergencyType: 'HEART_ATTACK_CHEST_PAIN',
      status: 'DISPATCHED',
      assignedProviderId: providerId,
      assignedDriverId: driverA.driverId,
      pickupLocation: { type: 'Point', coordinates: [77.209, 28.6139] },
    });

    // Driver B cannot create an emergency reference for Driver A's case
    const drvBCreateRef = await request(app)
      .post(`/api/security/emergency-access/${emergency.emergencyId}`)
      .set('Authorization', `Bearer ${driverB.token}`)
      .send({ isOverride: true, justification: 'Attempting unauthorized access' });
    assert.equal(drvBCreateRef.status, 403);

    // Driver A creates an opaque emergency reference
    const drvACreateRef = await request(app)
      .post(`/api/security/emergency-access/${emergency.emergencyId}`)
      .set('Authorization', `Bearer ${driverA.token}`)
      .send({ isOverride: true, justification: 'Patient unresponsive on scene' });
    assert.equal(drvACreateRef.status, 201);
    const refId = drvACreateRef.body.data.referenceId;
    assert.ok(refId.startsWith('EMGREF-'));

    // Driver B cannot resolve Driver A's opaque reference
    const drvBResolve = await request(app)
      .get(`/api/security/emergency-access/resolve/${refId}`)
      .set('Authorization', `Bearer ${driverB.token}`);
    assert.equal(drvBResolve.status, 403);

    // Driver A resolves minimum emergency info
    const drvAResolve = await request(app)
      .get(`/api/security/emergency-access/resolve/${refId}`)
      .set('Authorization', `Bearer ${driverA.token}`);
    assert.equal(drvAResolve.status, 200);
    assert.equal(drvAResolve.body.data.minimumEmergencyInfo.name, 'Patient Alice');

    // Expired emergency reference is rejected
    await EmergencyAccessGrant.updateOne(
      { referenceId: refId },
      { $set: { expiresAt: new Date(Date.now() - 1000) } }
    );
    const expiredResolve = await request(app)
      .get(`/api/security/emergency-access/resolve/${refId}`)
      .set('Authorization', `Bearer ${driverA.token}`);
    assert.equal(expiredResolve.status, 403);
  });

  test('8. Refresh token rotation & audit log immutability', async () => {
    const refreshRes = await request(app)
      .post('/api/users/refresh-token')
      .set('Cookie', patientA.cookies);
    assert.equal(refreshRes.status, 200);
    assert.ok(refreshRes.body.token);

    // Audit logs cannot be modified or deleted
    await assert.rejects(
      SecurityAuditLog.updateMany({}, { $set: { outcome: 'SUCCESS' } })
    );
    await assert.rejects(SecurityAuditLog.deleteMany({}));
  });
});
