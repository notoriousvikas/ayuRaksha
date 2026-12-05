import { NativeModules, Platform } from 'react-native';
import * as ExpoLinking from 'expo-linking';

const DEFAULT_BACKEND_URL = 'http://10.0.2.2:5000';

/**
 * Extracts the Metro bundler host IP when running on a physical device or LAN in __DEV__
 * so that physical phones don't get stuck on Android-Emulator-only 10.0.2.2.
 */
function getDevMetroHost(): string | null {
  try {
    const scriptUrl: string | undefined = NativeModules?.SourceCode?.scriptURL;
    if (scriptUrl) {
      const match = scriptUrl.match(/^https?:\/\/([^/:]+)(?::\d+)?/i);
      if (match?.[1]) return match[1];
    }
  } catch {
    // ignore
  }

  try {
    const linkingUrl = ExpoLinking.createURL('/');
    const match = linkingUrl.match(/^[a-z0-9+.-]+:\/\/([^/:]+)(?::\d+)?/i);
    if (match?.[1]) return match[1];
  } catch {
    // ignore
  }

  return null;
}

function resolveBackendUrl(raw?: string): string {
  let cleaned = (raw || DEFAULT_BACKEND_URL).trim().replace(/\/+$/, '');
  // Ensure the APK never accidentally targets frontend (3000) or AI service (8000)
  cleaned = cleaned.replace(/:(3000|8000)(\/|$)/, ':5000$2');

  // If configured for Android Emulator (10.0.2.2) or localhost, automatically swap in
  // the real Metro LAN IP when running on a physical device or web browser.
  if (/^https?:\/\/(10\.0\.2\.2|localhost|127\.0\.0\.1)(:\d+)?$/i.test(cleaned)) {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.hostname) {
      return `http://${window.location.hostname}:5000`;
    }
    const metroHost = getDevMetroHost();
    if (
      metroHost &&
      metroHost !== 'localhost' &&
      metroHost !== '127.0.0.1' &&
      metroHost !== '10.0.2.2'
    ) {
      return `http://${metroHost}:5000`;
    }
  }

  return cleaned;
}

const resolvedApiBaseUrl = resolveBackendUrl(process.env.EXPO_PUBLIC_API_URL);
const resolvedSocketUrl = resolveBackendUrl(
  process.env.EXPO_PUBLIC_SOCKET_URL || process.env.EXPO_PUBLIC_API_URL
);

export const APP_CONFIG = {
  appName: 'AyuRaksha SOS',
  tagline: 'Help is closer than you think.',
  emergencyHelpline: '112',
  apiBaseUrl: resolvedApiBaseUrl,
  socketUrl: resolvedSocketUrl,
  mediVaultWebUrl: (
    process.env.EXPO_PUBLIC_MEDIVAULT_WEB_URL || resolvedApiBaseUrl
  ).replace(/\/+$/, ''),
  /**
   * Isolated development mock switch.
   * ONLY active when explicitly set to 'true' in .env AND running in __DEV__.
   * Never mixes mock data into production API responses.
   */
  useDevMocks:
    typeof __DEV__ !== 'undefined' &&
    __DEV__ &&
    process.env.EXPO_PUBLIC_USE_DEV_MOCKS === 'true',
  deepLinkScheme: 'ayurakshasos',
  sosHoldDurationMs: 1500,
  locationUpdateIntervalMs: 5000,
  defaultSearchRadiusKm: 10,
} as const;

export const STORAGE_KEYS = {
  authToken: 'ayuraksha_sos_jwt_token',
  cachedUser: 'ayuraksha_sos_user_profile',
  onboardingComplete: 'ayuraksha_sos_onboarding_done',
  guestMode: 'ayuraksha_sos_guest_mode',
  localContacts: 'ayuraksha_sos_guest_contacts',
  notificationPrefs: 'ayuraksha_sos_notification_prefs',
  customApiUrl: 'ayuraksha_sos_custom_api_url',
} as const;

let runtimeApiBaseUrl: string = resolvedApiBaseUrl;
let runtimeSocketUrl: string = resolvedSocketUrl;

export function getActiveApiBaseUrl(): string {
  return runtimeApiBaseUrl;
}

export function getActiveSocketUrl(): string {
  return runtimeSocketUrl;
}

export function setRuntimeBackendUrl(rawUrl?: string | null): string {
  if (!rawUrl || !rawUrl.trim()) {
    runtimeApiBaseUrl = resolvedApiBaseUrl;
    runtimeSocketUrl = resolvedSocketUrl;
    return runtimeApiBaseUrl;
  }
  const normalized = resolveBackendUrl(rawUrl);
  runtimeApiBaseUrl = normalized;
  runtimeSocketUrl = normalized;
  return runtimeApiBaseUrl;
}
