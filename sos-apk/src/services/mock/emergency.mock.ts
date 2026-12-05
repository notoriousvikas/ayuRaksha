import {
  AmbulanceProvider,
  BookingStatus,
  Coordinates,
  EmergencyBooking,
  EmergencyType,
  ResolvedLocation,
} from '../../types';

/**
 * STRICTLY ISOLATED DEVELOPMENT MOCK SERVICE.
 * Only invoked when EXPO_PUBLIC_USE_DEV_MOCKS=true in __DEV__.
 * Never mixed with production API responses.
 */

const mockStore = new Map<string, EmergencyBooking>();

function buildMockProvider(pickup: ResolvedLocation): AmbulanceProvider {
  const startLat = pickup.latitude + 0.012;
  const startLng = pickup.longitude + 0.011;
  return {
    id: 'dev-mock-provider-01',
    name: '[DEV MOCK] LifeLine ALS Ambulance',
    vehicleNumber: 'DL-01-EM-0112',
    category: 'ALS',
    driverName: 'Rajesh Sharma (Mock)',
    driverPhone: '+911120000112',
    contactAuthorized: true,
    distanceKm: 2.4,
    etaMinutes: 7,
    hospitalAffiliation: 'AyuRaksha Partner Trauma Unit (Mock)',
    currentLocation: {
      latitude: startLat,
      longitude: startLng,
    },
  };
}

export const emergencyMockService = {
  createSos(payload: {
    emergencyType: EmergencyType;
    pickupLocation: ResolvedLocation;
    notes?: string;
  }): EmergencyBooking {
    const id = `mock-sos-${Date.now()}`;
    const now = new Date().toISOString();
    const booking: EmergencyBooking = {
      id,
      emergencyType: payload.emergencyType,
      status: 'REQUESTED',
      createdAt: now,
      updatedAt: now,
      pickupLocation: payload.pickupLocation,
      notes: payload.notes,
      searchRadiusKm: 10,
      contactsNotified: true,
      notifiedContactCount: 1,
      isMock: true,
      statusTimestamps: {
        REQUESTED: now,
      },
    };
    mockStore.set(id, booking);
    return booking;
  },

  acceptBooking(bookingId: string): EmergencyBooking | null {
    const existing = mockStore.get(bookingId);
    if (!existing || !existing.pickupLocation) return null;
    const provider = buildMockProvider(existing.pickupLocation);
    const now = new Date().toISOString();
    const updated: EmergencyBooking = {
      ...existing,
      status: 'ACCEPTED',
      provider,
      etaMinutes: provider.etaMinutes,
      updatedAt: now,
      routeCoordinates: [
        provider.currentLocation!,
        {
          latitude: (provider.currentLocation!.latitude + existing.pickupLocation.latitude) / 2,
          longitude: (provider.currentLocation!.longitude + existing.pickupLocation.longitude) / 2,
        },
        {
          latitude: existing.pickupLocation.latitude,
          longitude: existing.pickupLocation.longitude,
        },
      ],
      statusTimestamps: {
        ...existing.statusTimestamps,
        ACCEPTED: now,
      },
    };
    mockStore.set(bookingId, updated);
    return updated;
  },

  advanceStatus(bookingId: string, nextStatus: BookingStatus): EmergencyBooking | null {
    const existing = mockStore.get(bookingId);
    if (!existing) return null;
    const now = new Date().toISOString();
    const etaByStatus: Partial<Record<BookingStatus, number>> = {
      DISPATCHED: 6,
      ON_THE_WAY: 4,
      ARRIVED: 0,
      PICKED_UP: 0,
      COMPLETED: 0,
    };
    const updated: EmergencyBooking = {
      ...existing,
      status: nextStatus,
      etaMinutes: etaByStatus[nextStatus] ?? existing.etaMinutes,
      updatedAt: now,
      statusTimestamps: {
        ...existing.statusTimestamps,
        [nextStatus]: now,
      },
    };
    mockStore.set(bookingId, updated);
    return updated;
  },

  stepAmbulanceLocation(bookingId: string): Coordinates | null {
    const existing = mockStore.get(bookingId);
    if (!existing?.provider?.currentLocation || !existing.pickupLocation) return null;
    const cur = existing.provider.currentLocation;
    const target = existing.pickupLocation;
    const nextLat = cur.latitude + (target.latitude - cur.latitude) * 0.2;
    const nextLng = cur.longitude + (target.longitude - cur.longitude) * 0.2;
    const nextCoords: Coordinates = { latitude: nextLat, longitude: nextLng };

    existing.provider.currentLocation = nextCoords;
    existing.routeCoordinates = [
      nextCoords,
      { latitude: target.latitude, longitude: target.longitude },
    ];
    if (existing.etaMinutes && existing.etaMinutes > 1) {
      existing.etaMinutes = Math.max(1, existing.etaMinutes - 1);
    }
    mockStore.set(bookingId, { ...existing });
    return nextCoords;
  },

  cancelBooking(bookingId: string): EmergencyBooking | null {
    const existing = mockStore.get(bookingId);
    if (!existing) return null;
    const now = new Date().toISOString();
    const updated: EmergencyBooking = {
      ...existing,
      status: 'CANCELLED',
      updatedAt: now,
      statusTimestamps: {
        ...existing.statusTimestamps,
        CANCELLED: now,
      },
    };
    mockStore.set(bookingId, updated);
    return updated;
  },

  getBooking(bookingId: string): EmergencyBooking | null {
    return mockStore.get(bookingId) || null;
  },

  getHistory(): EmergencyBooking[] {
    return Array.from(mockStore.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },
};
