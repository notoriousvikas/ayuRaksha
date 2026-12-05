import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  BookingStatus,
  Coordinates,
  EmergencyBooking,
  EmergencyType,
  ResolvedLocation,
} from '../types';
import { emergencyService, geoPointToCoords } from '../services/emergency.service';
import { emergencyMockService } from '../services/mock/emergency.mock';
import { socketService } from '../services/socket.service';
import { locationService } from '../services/location.service';
import { APP_CONFIG } from '../constants/config';
import { isTerminalBookingStatus } from '../constants/emergency';

interface EmergencyContextValue {
  activeBooking: EmergencyBooking | null;
  history: EmergencyBooking[];
  historyLoading: boolean;
  historyEndpointAvailable: boolean;
  isSocketConnected: boolean;
  isSharingLiveLocation: boolean;
  createSosRequest: (payload: {
    emergencyType: EmergencyType;
    pickupLocation?: ResolvedLocation | null;
    manualAddress?: string;
    notes?: string;
    idempotencyKey?: string;
  }) => Promise<EmergencyBooking>;
  refreshActiveBooking: (bookingId?: string) => Promise<EmergencyBooking | null>;
  cancelActiveEmergency: (reason?: string) => Promise<void>;
  refreshHistory: () => Promise<void>;
  clearActiveBooking: () => void;
  /** Dev-mock only helper to advance simulated emergency lifecycle */
  devAdvanceMockStatus: (nextStatus: BookingStatus) => void;
}

const EmergencyContext = createContext<EmergencyContextValue | undefined>(undefined);

export function EmergencyProvider({ children }: { children: React.ReactNode }) {
  const [activeBooking, setActiveBooking] = useState<EmergencyBooking | null>(null);
  const [history, setHistory] = useState<EmergencyBooking[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyEndpointAvailable, setHistoryEndpointAvailable] = useState(true);
  const [isSocketConnected, setIsSocketConnected] = useState(false);
  const [isSharingLiveLocation, setIsSharingLiveLocation] = useState(false);

  const stopLocationWatchRef = useRef<(() => void) | null>(null);
  const mockIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopRealtimeSession = useCallback(() => {
    if (stopLocationWatchRef.current) {
      stopLocationWatchRef.current();
      stopLocationWatchRef.current = null;
    }
    if (mockIntervalRef.current) {
      clearInterval(mockIntervalRef.current);
      mockIntervalRef.current = null;
    }
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
    socketService.disconnect();
    setIsSocketConnected(false);
    setIsSharingLiveLocation(false);
  }, []);

  const refreshActiveBooking = useCallback(
    async (bookingId?: string) => {
      const id = bookingId || activeBooking?.id;
      if (!id) return null;
      const latest = await emergencyService.getEmergencyById(id);
      setActiveBooking(latest);
      setHistory((prev) =>
        prev.some((item) => item.id === latest.id)
          ? prev.map((item) => (item.id === latest.id ? latest : item))
          : [latest, ...prev]
      );
      if (isTerminalBookingStatus(latest.status)) {
        stopRealtimeSession();
      }
      return latest;
    },
    [activeBooking?.id, stopRealtimeSession]
  );

  const startRealtimeSession = useCallback(
    async (booking: EmergencyBooking) => {
      stopRealtimeSession();

      if (isTerminalBookingStatus(booking.status)) {
        return;
      }

      // Start foreground GPS sharing ONLY during an active, consented emergency
      try {
        const stopWatch = await locationService.startEmergencyForegroundTracking(
          (coords: Coordinates) => {
            emergencyService.sendLocationUpdate(booking.id, coords).catch(() => {});
          }
        );
        stopLocationWatchRef.current = stopWatch;
        setIsSharingLiveLocation(true);
      } catch {
        setIsSharingLiveLocation(false);
      }

      if (APP_CONFIG.useDevMocks && booking.isMock) {
        setIsSocketConnected(true);
        mockIntervalRef.current = setInterval(() => {
          const moved = emergencyMockService.stepAmbulanceLocation(booking.id);
          if (moved) {
            const updated = emergencyMockService.getBooking(booking.id);
            if (updated) {
              setActiveBooking({ ...updated });
            }
          }
        }, 4000);
        return;
      }

      await socketService.connect(booking.id, {
        onConnect: () => setIsSocketConnected(true),
        onDisconnect: () => setIsSocketConnected(false),
        onStatusUpdated: (payload) => {
          setActiveBooking((prev) => {
            if (!prev || prev.id !== payload.emergencyId) return prev;

            const updatedProvider = payload.assignedProvider
              ? {
                  id: payload.assignedProvider.id || prev.provider?.id || 'assigned-provider',
                  name:
                    payload.assignedProvider.organizationName ||
                    prev.provider?.name ||
                    'Verified Ambulance Provider',
                  vehicleNumber:
                    payload.assignedAmbulance?.vehicleNumber ||
                    prev.provider?.vehicleNumber ||
                    'Assigned Vehicle',
                  category:
                    payload.assignedAmbulance?.ambulanceType ||
                    prev.provider?.category ||
                    prev.requiredAmbulanceType ||
                    'BLS',
                  driverName: prev.provider?.driverName,
                  driverPhone: payload.assignedProvider.phone || prev.provider?.driverPhone,
                  contactAuthorized: Boolean(
                    payload.assignedProvider.phone || prev.provider?.driverPhone
                  ),
                  currentLocation:
                    geoPointToCoords(payload.assignedAmbulance?.location) ||
                    prev.provider?.currentLocation,
                }
              : prev.provider;

            const updated: EmergencyBooking = {
              ...prev,
              status: payload.status,
              matchedProvidersCount: payload.matchedProvidersCount ?? prev.matchedProvidersCount,
              provider: updatedProvider,
              updatedAt: payload.timestamp || new Date().toISOString(),
              statusTimestamps: {
                ...prev.statusTimestamps,
                [payload.status]: payload.timestamp || new Date().toISOString(),
              },
            };

            if (isTerminalBookingStatus(payload.status)) {
              stopRealtimeSession();
            }
            return updated;
          });

          // Fetch full populated emergency (driver info, ambulance location, audit events)
          emergencyService
            .getEmergencyById(booking.id)
            .then((fresh) => {
              setActiveBooking(fresh);
              setHistory((prev) =>
                prev.map((item) => (item.id === fresh.id ? fresh : item))
              );
              if (isTerminalBookingStatus(fresh.status)) {
                stopRealtimeSession();
              }
            })
            .catch(() => {});
        },
        onAmbulanceLocation: (payload) => {
          setActiveBooking((prev) => {
            if (!prev || prev.id !== payload.emergencyId || !prev.provider) return prev;
            return {
              ...prev,
              provider: {
                ...prev.provider,
                currentLocation: payload.location,
              },
            };
          });
        },
        onPatientLocation: (payload) => {
          setActiveBooking((prev) => {
            if (!prev || prev.id !== payload.emergencyId) return prev;
            return {
              ...prev,
              pickupLocation: prev.pickupLocation
                ? {
                    ...prev.pickupLocation,
                    latitude: payload.location.latitude,
                    longitude: payload.location.longitude,
                  }
                : {
                    latitude: payload.location.latitude,
                    longitude: payload.location.longitude,
                  },
            };
          });
        },
      });

      // Safe API polling fallback when Socket.IO is temporarily disconnected
      pollIntervalRef.current = setInterval(() => {
        if (!socketService.isConnected()) {
          emergencyService
            .getEmergencyById(booking.id)
            .then((fresh) => {
              setActiveBooking(fresh);
              if (isTerminalBookingStatus(fresh.status)) {
                stopRealtimeSession();
              }
            })
            .catch(() => {});
        }
      }, 12000);
    },
    [stopRealtimeSession]
  );

  useEffect(() => {
    return () => stopRealtimeSession();
  }, [stopRealtimeSession]);

  const createSosRequest = useCallback(
    async (payload: {
      emergencyType: EmergencyType;
      pickupLocation?: ResolvedLocation | null;
      manualAddress?: string;
      notes?: string;
      idempotencyKey?: string;
    }) => {
      const booking = await emergencyService.createSos(payload);
      setActiveBooking(booking);
      setHistory((prev) => [booking, ...prev.filter((item) => item.id !== booking.id)]);
      await startRealtimeSession(booking);
      return booking;
    },
    [startRealtimeSession]
  );

  const cancelActiveEmergency = useCallback(
    async (reason?: string) => {
      if (!activeBooking) return;
      const cancelled = await emergencyService.cancelEmergency(activeBooking.id, reason);
      setActiveBooking(cancelled);
      setHistory((prev) => prev.map((b) => (b.id === cancelled.id ? cancelled : b)));
      stopRealtimeSession();
    },
    [activeBooking, stopRealtimeSession]
  );

  const refreshHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await emergencyService.getEmergencyHistory();
      setHistory(res.items);
      setHistoryEndpointAvailable(res.endpointAvailable);

      // Restore any ongoing emergency from the backend automatically
      const ongoing = res.items.find((item) => !isTerminalBookingStatus(item.status));
      if (ongoing && (!activeBooking || activeBooking.id !== ongoing.id)) {
        setActiveBooking(ongoing);
        startRealtimeSession(ongoing).catch(() => {});
      }
    } catch {
      // Keep existing history if network temporarily fails
    } finally {
      setHistoryLoading(false);
    }
  }, [activeBooking, startRealtimeSession]);

  const clearActiveBooking = useCallback(() => {
    stopRealtimeSession();
    setActiveBooking(null);
  }, [stopRealtimeSession]);

  const devAdvanceMockStatus = useCallback(
    (nextStatus: BookingStatus) => {
      if (!APP_CONFIG.useDevMocks || !activeBooking?.isMock) return;
      let updated: EmergencyBooking | null = null;
      if (nextStatus === 'ACCEPTED') {
        updated = emergencyMockService.acceptBooking(activeBooking.id);
      } else {
        updated = emergencyMockService.advanceStatus(activeBooking.id, nextStatus);
      }
      if (updated) {
        setActiveBooking({ ...updated });
        setHistory((prev) => prev.map((b) => (b.id === updated!.id ? { ...updated! } : b)));
        if (isTerminalBookingStatus(updated.status)) {
          stopRealtimeSession();
        }
      }
    },
    [activeBooking, stopRealtimeSession]
  );

  return (
    <EmergencyContext.Provider
      value={{
        activeBooking,
        history,
        historyLoading,
        historyEndpointAvailable,
        isSocketConnected,
        isSharingLiveLocation,
        createSosRequest,
        refreshActiveBooking,
        cancelActiveEmergency,
        refreshHistory,
        clearActiveBooking,
        devAdvanceMockStatus,
      }}
    >
      {children}
    </EmergencyContext.Provider>
  );
}

export function useEmergency(): EmergencyContextValue {
  const ctx = useContext(EmergencyContext);
  if (!ctx) {
    throw new Error('useEmergency must be used inside EmergencyProvider');
  }
  return ctx;
}
