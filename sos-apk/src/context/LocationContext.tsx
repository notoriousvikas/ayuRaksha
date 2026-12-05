import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { locationService, PermissionState } from '../services/location.service';
import { ResolvedLocation } from '../types';

interface LocationContextValue {
  permissionStatus: PermissionState;
  location: ResolvedLocation | null;
  loading: boolean;
  error: string | null;
  checkPermission: () => Promise<PermissionState>;
  fetchLocation: () => Promise<ResolvedLocation | null>;
  requestPermissionAndFetch: () => Promise<ResolvedLocation | null>;
}

const LocationContext = createContext<LocationContextValue | undefined>(undefined);

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const [permissionStatus, setPermissionStatus] = useState<PermissionState>('undetermined');
  const [location, setLocation] = useState<ResolvedLocation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inFlightRef = useRef<Promise<ResolvedLocation | null> | null>(null);

  const checkPermission = useCallback(async () => {
    const status = await locationService.getPermissionStatus();
    setPermissionStatus(status);
    return status;
  }, []);

  const fetchLocation = useCallback(async () => {
    if (inFlightRef.current) {
      return inFlightRef.current;
    }

    const task = (async () => {
      setLoading(true);
      setError(null);
      try {
        // Seed instantly with last known location while high-accuracy GPS resolves
        const quick = await locationService.getLastKnownLocation();
        if (quick) {
          setLocation((prev) => prev || quick);
        }

        const loc = await locationService.getCurrentLocation();
        setLocation(loc);
        return loc;
      } catch (err: unknown) {
        const msg = (err as Error)?.message;
        if (msg === 'LOCATION_PERMISSION_DENIED') {
          setPermissionStatus('denied');
          setError('Location permission is required to share your GPS coordinates.');
        } else if (msg === 'LOCATION_SERVICES_DISABLED') {
          setError('Device GPS is turned off. Please enable Location Services in Android settings.');
        } else {
          setError('Unable to fetch GPS location. Move near a window or retry.');
        }
        return null;
      } finally {
        setLoading(false);
        inFlightRef.current = null;
      }
    })();

    inFlightRef.current = task;
    return task;
  }, []);

  const requestPermissionAndFetch = useCallback(async () => {
    const status = await locationService.requestForegroundPermission();
    setPermissionStatus(status);
    if (status === 'granted') {
      return fetchLocation();
    }
    setError('Location access was denied. Enable it in Android Settings to share your location.');
    return null;
  }, [fetchLocation]);

  // Fetch GPS immediately when the app opens
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let status = await locationService.getPermissionStatus();
      if (cancelled) return;
      setPermissionStatus(status);

      if (status === 'undetermined') {
        status = await locationService.requestForegroundPermission();
        if (cancelled) return;
        setPermissionStatus(status);
      }

      if (status === 'granted') {
        await fetchLocation();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [fetchLocation]);

  // Refresh permission & GPS when returning from Android Settings
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        checkPermission().then((status) => {
          if (status === 'granted') {
            fetchLocation();
          }
        });
      }
    });
    return () => sub.remove();
  }, [checkPermission, fetchLocation]);

  return (
    <LocationContext.Provider
      value={{
        permissionStatus,
        location,
        loading,
        error,
        checkPermission,
        fetchLocation,
        requestPermissionAndFetch,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useLocationContext(): LocationContextValue {
  const ctx = useContext(LocationContext);
  if (!ctx) {
    throw new Error('useLocation must be used inside LocationProvider');
  }
  return ctx;
}
