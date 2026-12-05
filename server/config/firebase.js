import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_SERVICE_ACCOUNT_PATH = path.join(
  __dirname,
  'firebase-service-account.json'
);

let firebaseApp = null;
let initAttempted = false;

function resolveServiceAccount() {
  // 1. Explicit path from environment
  if (process.env.FIREBASE_SERVICE_ACCOUNT_PATH) {
    const resolvedPath = path.resolve(process.env.FIREBASE_SERVICE_ACCOUNT_PATH);
    if (fs.existsSync(resolvedPath)) {
      return JSON.parse(fs.readFileSync(resolvedPath, 'utf8'));
    }
  }

  // 2. Default local config file (gitignored)
  if (fs.existsSync(DEFAULT_SERVICE_ACCOUNT_PATH)) {
    return JSON.parse(fs.readFileSync(DEFAULT_SERVICE_ACCOUNT_PATH, 'utf8'));
  }

  // 3. Raw JSON string in env (for cloud deployments)
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    return JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
  }

  // 4. Split env variables
  if (
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  ) {
    return {
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    };
  }

  return null;
}

function getFirebaseApp() {
  if (firebaseApp) return firebaseApp;
  if (initAttempted) return null;
  initAttempted = true;

  try {
    const existing = getApps();
    if (existing.length > 0) {
      firebaseApp = existing[0];
      return firebaseApp;
    }

    const serviceAccount = resolveServiceAccount();
    if (!serviceAccount) {
      return null;
    }

    firebaseApp = initializeApp({
      credential: cert(serviceAccount),
    });
    return firebaseApp;
  } catch (err) {
    console.error('Firebase Admin initialization failed:', err.message);
    return null;
  }
}

function isFirebaseConfigured() {
  return Boolean(getFirebaseApp());
}

function getFirebaseMessaging() {
  const app = getFirebaseApp();
  if (!app) return null;
  return getMessaging(app);
}

export { getFirebaseApp, getFirebaseMessaging, isFirebaseConfigured };
