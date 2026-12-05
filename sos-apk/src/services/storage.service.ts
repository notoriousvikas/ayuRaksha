import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/config';
import { EmergencyContact, MediVaultUser, NotificationSettings } from '../types';

export const storageService = {
  async saveToken(token: string): Promise<void> {
    await SecureStore.setItemAsync(STORAGE_KEYS.authToken, token);
  },

  async getToken(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(STORAGE_KEYS.authToken);
    } catch {
      return null;
    }
  },

  async deleteToken(): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(STORAGE_KEYS.authToken);
    } catch {
      // Ignore secure store errors during cleanup
    }
  },

  async saveUser(user: MediVaultUser): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEYS.cachedUser, JSON.stringify(user));
  },

  async getUser(): Promise<MediVaultUser | null> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.cachedUser);
      return raw ? (JSON.parse(raw) as MediVaultUser) : null;
    } catch {
      return null;
    }
  },

  async setOnboardingComplete(done: boolean): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEYS.onboardingComplete, done ? 'true' : 'false');
  },

  async isOnboardingComplete(): Promise<boolean> {
    try {
      const val = await AsyncStorage.getItem(STORAGE_KEYS.onboardingComplete);
      return val === 'true';
    } catch {
      return false;
    }
  },

  async setGuestMode(isGuest: boolean): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEYS.guestMode, isGuest ? 'true' : 'false');
  },

  async isGuestMode(): Promise<boolean> {
    try {
      const val = await AsyncStorage.getItem(STORAGE_KEYS.guestMode);
      return val === 'true';
    } catch {
      return false;
    }
  },

  async saveLocalContacts(contacts: EmergencyContact[]): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEYS.localContacts, JSON.stringify(contacts));
  },

  async getLocalContacts(): Promise<EmergencyContact[]> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.localContacts);
      return raw ? (JSON.parse(raw) as EmergencyContact[]) : [];
    } catch {
      return [];
    }
  },

  async saveNotificationPrefs(prefs: NotificationSettings): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEYS.notificationPrefs, JSON.stringify(prefs));
  },

  async getNotificationPrefs(): Promise<NotificationSettings> {
    const defaults: NotificationSettings = {
      emergencyUpdates: true,
      ambulanceArrivalAlerts: true,
      emergencyContactAlerts: true,
      hideMedicalDetailsOnLockScreen: true,
    };
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.notificationPrefs);
      return raw ? { ...defaults, ...(JSON.parse(raw) as Partial<NotificationSettings>) } : defaults;
    } catch {
      return defaults;
    }
  },

  async clearSensitiveState(): Promise<void> {
    await this.deleteToken();
    await AsyncStorage.multiRemove([
      STORAGE_KEYS.cachedUser,
      STORAGE_KEYS.guestMode,
    ]);
  },
};
