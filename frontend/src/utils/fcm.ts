import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import {
  getMessaging,
  getToken,
  onMessage,
  isSupported,
  Messaging,
  MessagePayload,
} from 'firebase/messaging';
import { emergencySosApi } from '../api/emergencySos';

const FCM_TOKEN_STORAGE_KEY = 'ayuraksha_fcm_token';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined;

let appInstance: FirebaseApp | null = null;
let messagingInstance: Messaging | null = null;

export function getMissingFirebaseWebVars(): string[] {
  const missing: string[] = [];
  if (!firebaseConfig.apiKey) missing.push('VITE_FIREBASE_API_KEY');
  if (!firebaseConfig.projectId) missing.push('VITE_FIREBASE_PROJECT_ID');
  if (!firebaseConfig.messagingSenderId) missing.push('VITE_FIREBASE_MESSAGING_SENDER_ID');
  if (!firebaseConfig.appId) missing.push('VITE_FIREBASE_APP_ID');
  if (!vapidKey) missing.push('VITE_FIREBASE_VAPID_KEY');
  return missing;
}

export function isWebPushConfigured(): boolean {
  return getMissingFirebaseWebVars().length === 0;
}

async function getFirebaseMessagingClient(): Promise<Messaging | null> {
  if (!isWebPushConfigured()) return null;
  const supported = await isSupported().catch(() => false);
  if (!supported) return null;

  if (!appInstance) {
    appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  }
  if (!messagingInstance) {
    messagingInstance = getMessaging(appInstance);
  }
  return messagingInstance;
}

export async function enableWebPushNotifications(): Promise<{
  ok: boolean;
  token?: string;
  error?: string;
}> {
  const missing = getMissingFirebaseWebVars();
  if (missing.length > 0) {
    return {
      ok: false,
      error: `Missing Firebase Web config in frontend/.env: ${missing.join(', ')}`,
    };
  }

  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return {
      ok: false,
      error: 'Web Push notifications are not supported in this browser.',
    };
  }

  const permission =
    Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission();

  if (permission !== 'granted') {
    return {
      ok: false,
      error: 'Browser notification permission was denied.',
    };
  }

  try {
    const messaging = await getFirebaseMessagingClient();
    if (!messaging) {
      return {
        ok: false,
        error: 'Firebase Messaging is not supported in this browser context (requires HTTPS or localhost).',
      };
    }

    const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    await navigator.serviceWorker.ready;
    const token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: registration,
    });

    if (!token) {
      return { ok: false, error: 'Failed to obtain FCM registration token.' };
    }

    await emergencySosApi.registerFcmToken(token);
    localStorage.setItem(FCM_TOKEN_STORAGE_KEY, token);
    return { ok: true, token };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'Failed to initialize Firebase Web Push.',
    };
  }
}

export async function subscribeForegroundMessages(
  handler: (payload: MessagePayload) => void
): Promise<() => void> {
  const messaging = await getFirebaseMessagingClient();
  if (!messaging) return () => {};
  return onMessage(messaging, handler);
}

export function getSavedFcmToken(): string | null {
  return localStorage.getItem(FCM_TOKEN_STORAGE_KEY);
}
