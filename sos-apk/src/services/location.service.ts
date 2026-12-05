import * as Location from 'expo-location';
import { APP_CONFIG } from '../constants/config';
import { Coordinates, ResolvedLocation } from '../types';

export type PermissionState = 'granted' | 'denied' | 'undetermined';

export const locationService = {
  async getPermissionStatus(): Promise<PermissionState> {
    const { status } = await Location.getForegroundPermissionsAsync();
    if (status === Location.PermissionStatus.GRANTED) return 'granted';
    if (status === Location.PermissionStatus.DENIED) return 'denied';
    return 'undetermined';
  },

  async requestForegroundPermission(): Promise<PermissionState> {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status === Location.PermissionStatus.GRANTED) return 'granted';
    return 'denied';
  },

  async isLocationServicesEnabled(): Promise<boolean> {
    try {
      return await Location.hasServicesEnabledAsync();
    } catch {
      return false;
    }
  },

  async getCurrentLocation(): Promise<ResolvedLocation> {
    const status = await this.getPermissionStatus();
    if (status !== 'granted') {
      throw new Error('LOCATION_PERMISSION_DENIED');
    }

    const enabled = await this.isLocationServicesEnabled();
    if (!enabled) {
      throw new Error('LOCATION_SERVICES_DISABLED');
    }

    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });

    const base: ResolvedLocation = {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracy: position.coords.accuracy,
      heading: position.coords.heading,
      speed: position.coords.speed,
      timestamp: position.timestamp,
    };

    try {
      const addresses = await Location.reverseGeocodeAsync({
        latitude: base.latitude,
        longitude: base.longitude,
      });
      if (addresses.length > 0) {
        const addr = addresses[0];
        const parts = [addr.name, addr.street, addr.district, addr.city, addr.region]
          .filter(Boolean)
          .slice(0, 4);
        base.formattedAddress = parts.join(', ');
        base.city = addr.city || addr.subregion || undefined;
        base.state = addr.region || undefined;
        base.postalCode = addr.postalCode || undefined;
      }
    } catch {
      // Reverse geocoding can fail offline; coordinates remain valid
    }

    return base;
  },

  /**
   * Starts foreground GPS tracking ONLY during an active, consented emergency session.
   * Returns a cleanup function that stops location watching immediately.
   */
  async startEmergencyForegroundTracking(
    onLocation: (coords: Coordinates) => void
  ): Promise<() => void> {
    const status = await this.getPermissionStatus();
    if (status !== 'granted') {
      throw new Error('LOCATION_PERMISSION_DENIED');
    }

    const subscription = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.High,
        timeInterval: APP_CONFIG.locationUpdateIntervalMs,
        distanceInterval: 10,
      },
      (loc) => {
        onLocation({
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
          accuracy: loc.coords.accuracy,
          heading: loc.coords.heading,
          speed: loc.coords.speed,
          timestamp: loc.timestamp,
        });
      }
    );

    return () => {
      subscription.remove();
    };
  },
};
