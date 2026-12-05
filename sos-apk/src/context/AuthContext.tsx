import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService, LoginPayload, RegisterPayload } from '../services/auth.service';
import { storageService } from '../services/storage.service';
import { onUnauthorized } from '../services/api';
import { MediVaultUser } from '../types';

interface AuthContextValue {
  user: MediVaultUser | null;
  isAuthenticated: boolean;
  isGuest: boolean;
  isOnboardingComplete: boolean;
  isInitializing: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  continueAsGuest: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
  refreshUser: () => Promise<MediVaultUser | null>;
  setUserLocally: (user: MediVaultUser) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<MediVaultUser | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [isOnboardingComplete, setIsOnboardingComplete] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);

  const bootstrap = useCallback(async () => {
    try {
      const [onboardingDone, token, cachedUser, guestFlag] = await Promise.all([
        storageService.isOnboardingComplete(),
        storageService.getToken(),
        storageService.getUser(),
        storageService.isGuestMode(),
      ]);

      setIsOnboardingComplete(onboardingDone);

      if (token) {
        if (cachedUser) {
          setUser(cachedUser);
        }
        try {
          const freshUser = await authService.getCurrentUser();
          setUser(freshUser);
          setIsGuest(false);
        } catch {
          // Keep cached user when offline; 401 is handled by interceptor
        }
      } else if (guestFlag) {
        setIsGuest(true);
      }
    } finally {
      setIsInitializing(false);
    }
  }, []);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    return onUnauthorized(() => {
      setUser(null);
      setIsGuest(false);
    });
  }, []);

  const login = useCallback(async (payload: LoginPayload) => {
    const res = await authService.login(payload);
    setUser(res.user);
    setIsGuest(false);
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const res = await authService.register(payload);
    setUser(res.user);
    setIsGuest(false);
  }, []);

  const continueAsGuest = useCallback(async () => {
    await storageService.setGuestMode(true);
    setUser(null);
    setIsGuest(true);
  }, []);

  const completeOnboarding = useCallback(async () => {
    await storageService.setOnboardingComplete(true);
    setIsOnboardingComplete(true);
  }, []);

  const refreshUser = useCallback(async () => {
    const token = await storageService.getToken();
    if (!token) return null;
    const fresh = await authService.getCurrentUser();
    setUser(fresh);
    return fresh;
  }, []);

  const setUserLocally = useCallback((updated: MediVaultUser) => {
    setUser(updated);
    storageService.saveUser(updated).catch(() => {});
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    setIsGuest(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isGuest,
        isOnboardingComplete,
        isInitializing,
        login,
        register,
        continueAsGuest,
        completeOnboarding,
        refreshUser,
        setUserLocally,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
