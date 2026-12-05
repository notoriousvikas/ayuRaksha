import { apiClient } from './api';
import { storageService } from './storage.service';
import { MediVaultUser } from '../types';
import { APP_CONFIG, getActiveApiBaseUrl } from '../constants/config';
import { sanitizeErrorMessage } from '../utils/formatters';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  age?: number;
  bloodGroup?: string;
}

export interface AuthResponse {
  token: string;
  user: MediVaultUser;
  message?: string;
}

/**
 * Connects directly to the existing MediVault - AyuRaksha Express backend:
 * - POST /api/users/login
 * - POST /api/users/register
 * - GET  /api/users/me
 * - PATCH /api/users/:id
 * - GET  /api/health
 */
export const authService = {
  async checkHealth(): Promise<{ online: boolean; service?: string; url: string; error?: string }> {
    const url = getActiveApiBaseUrl();
    try {
      const res = await apiClient.get('/api/health', { timeout: 6000 });
      return {
        online: res.status === 200 && res.data?.status === 'ok',
        service: res.data?.service,
        url,
      };
    } catch (err) {
      return {
        online: false,
        url,
        error: sanitizeErrorMessage(err, `Unable to reach ${url}`),
      };
    }
  },

  async login(payload: LoginPayload): Promise<AuthResponse> {
    const res = await apiClient.post('/api/users/login', {
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
    });

    const token: string = res.data?.token || res.data?.data?.token;
    const user: MediVaultUser = res.data?.data?.user || res.data?.user;

    if (!token || !user) {
      throw new Error('Unexpected authentication response from MediVault server.');
    }

    await storageService.saveToken(token);
    await storageService.saveUser(user);
    await storageService.setGuestMode(false);

    return { token, user, message: res.data?.message };
  },

  async register(payload: RegisterPayload): Promise<AuthResponse> {
    const res = await apiClient.post('/api/users/register', {
      name: payload.name.trim(),
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
      role: 'patient',
      age: payload.age,
      bloodGroup: payload.bloodGroup,
    });

    const token: string = res.data?.token || res.data?.data?.token;
    const user: MediVaultUser = res.data?.data?.user || res.data?.user;

    if (!token || !user) {
      throw new Error('Unexpected registration response from MediVault server.');
    }

    await storageService.saveToken(token);
    await storageService.saveUser(user);
    await storageService.setGuestMode(false);

    return { token, user, message: res.data?.message };
  },

  async getCurrentUser(): Promise<MediVaultUser> {
    const res = await apiClient.get('/api/users/me');
    const user: MediVaultUser = res.data?.data || res.data;
    await storageService.saveUser(user);
    return user;
  },

  async updateUserProfile(
    userId: string,
    updates: Partial<{
      name: string;
      age: number;
      bloodGroup: string;
      allergies: string[];
      emergencyContacts: Array<{ name: string; relationship: string; phone: string }>;
      location: {
        address?: string;
        city?: string;
        state?: string;
        postalCode?: string;
        latitude?: number;
        longitude?: number;
        accuracy?: number;
        isAllowed?: boolean;
      };
    }>
  ): Promise<MediVaultUser> {
    const res = await apiClient.patch(`/api/users/${userId}`, updates);
    const user: MediVaultUser = res.data?.data || res.data;
    await storageService.saveUser(user);
    return user;
  },

  async requestPasswordReset(email: string): Promise<{ message: string; isMock?: boolean }> {
    try {
      const res = await apiClient.post('/api/auth/forgot-password', {
        email: email.trim().toLowerCase(),
      });
      return { message: res.data?.message || 'Verification code sent to your email.' };
    } catch (error: unknown) {
      const status = (error as { response?: { status?: number } })?.response?.status;
      if (status === 404 && APP_CONFIG.useDevMocks) {
        return {
          message: 'DEV MOCK: Enter OTP 123456 to preview verification.',
          isMock: true,
        };
      }
      if (status === 404) {
        throw new Error(
          'Password reset is not yet enabled on this MediVault server. Please contact MediVault support or sign in with your existing credentials.'
        );
      }
      throw error;
    }
  },

  async verifyOtp(
    email: string,
    otp: string,
    purpose: 'reset' | 'verify'
  ): Promise<{ verified: boolean; message: string }> {
    try {
      const res = await apiClient.post('/api/auth/verify-otp', {
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
        purpose,
      });
      return {
        verified: true,
        message: res.data?.message || 'Verification successful.',
      };
    } catch (error: unknown) {
      const status = (error as { response?: { status?: number } })?.response?.status;
      if (status === 404 && APP_CONFIG.useDevMocks) {
        if (otp.trim() === '123456') {
          return { verified: true, message: 'DEV MOCK: OTP verified.' };
        }
        throw new Error('DEV MOCK: Invalid code. Use 123456 in dev mock mode.');
      }
      if (status === 404) {
        throw new Error('OTP verification endpoint is not yet enabled on this server.');
      }
      throw error;
    }
  },

  async logout(): Promise<void> {
    await storageService.clearSensitiveState();
  },
};
