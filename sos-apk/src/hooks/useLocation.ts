import { useCallback, useEffect, useState } from 'react';
import { locationService, PermissionState } from '../services/location.service';
import { ResolvedLocation } from '../types';

export function useLocation() {
  const [permissionStatus, setPermissionStatus] = useState<PermissionState>('undetermined');
  const [location, setLocation] = useState<ResolvedLocation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkPermission = useCallback(async () => {
    const status = await locationService.getPermissionStatus();
    setPermissionStatus(status);
    return status;
  }, []);

  const fetchLocation = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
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
    }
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

  useEffect(() => {
    checkPermission().then((status) => {
      if (status === 'granted') {
        fetchLocation();
      }
    });
  }, [checkPermission, fetchLocation]);

  return {
    permissionStatus,
    location,
    loading,
    error,
    checkPermission,
    fetchLocation,
    requestPermissionAndFetch,
  };
}
