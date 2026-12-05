import { io, Socket } from 'socket.io-client';
import { getActiveSocketUrl } from '../constants/config';
import { storageService } from './storage.service';
import { AmbulanceProvider, BookingStatus, Coordinates } from '../types';
import { geoPointToCoords } from './emergency.service';

export interface EmergencySocketHandlers {
  onConnect?: () => void;
  onDisconnect?: (reason: string) => void;
  onStatusUpdated?: (payload: {
    emergencyId: string;
    status: BookingStatus;
    previousStatus?: BookingStatus;
    matchedProvidersCount?: number;
    assignedProvider?: {
      id?: string;
      organizationName?: string;
      phone?: string;
    };
    assignedAmbulance?: {
      id?: string;
      vehicleNumber?: string;
      ambulanceType?: AmbulanceProvider['category'];
      location?: { type?: string; coordinates?: [number, number] };
    };
    timestamp?: string;
  }) => void;
  onAmbulanceLocation?: (payload: {
    emergencyId: string;
    location: Coordinates;
    locationUpdatedAt?: string;
  }) => void;
  onPatientLocation?: (payload: {
    emergencyId: string;
    location: Coordinates;
    locationUpdatedAt?: string;
  }) => void;
}

class EmergencySocketService {
  private socket: Socket | null = null;
  private activeEmergencyId: string | null = null;
  private activeProviderId: string | null = null;

  async connect(emergencyId: string, handlers: EmergencySocketHandlers): Promise<void> {
    this.disconnect();
    this.activeEmergencyId = emergencyId;

    const token = await storageService.getToken();

    this.socket = io(getActiveSocketUrl(), {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
      timeout: 10000,
      auth: token ? { token } : undefined,
    });

    this.socket.on('connect', () => {
      if (this.activeEmergencyId) {
        this.socket?.emit('emergency:join', { emergencyId: this.activeEmergencyId });
      }
      handlers.onConnect?.();
    });

    this.socket.on('disconnect', (reason) => {
      handlers.onDisconnect?.(reason);
    });

    this.socket.on('emergency:status_updated', (payload) => {
      const targetId = payload?.emergencyId || payload?.bookingId || emergencyId;
      handlers.onStatusUpdated?.({
        ...payload,
        emergencyId: targetId,
      });
    });

    // Backend emits 'emergency:ambulance_location' with GeoJSON { type: 'Point', coordinates: [lng, lat] }
    this.socket.on('emergency:ambulance_location', (payload) => {
      const coords =
        geoPointToCoords(payload?.location) ||
        (typeof payload?.location?.latitude === 'number' ? payload.location : undefined);
      if (!coords) return;
      handlers.onAmbulanceLocation?.({
        emergencyId: payload?.emergencyId || emergencyId,
        location: coords,
        locationUpdatedAt: payload?.locationUpdatedAt,
      });
    });

    this.socket.on('emergency:patient_location', (payload) => {
      const coords = geoPointToCoords(payload?.location);
      if (!coords) return;
      handlers.onPatientLocation?.({
        emergencyId: payload?.emergencyId || emergencyId,
        location: coords,
        locationUpdatedAt: payload?.locationUpdatedAt,
      });
    });
  }

  async connectProviderRoom(
    providerId: string,
    onEmergencyRequest: (payload: Record<string, unknown>) => void
  ): Promise<() => void> {
    const token = await storageService.getToken();
    const providerSocket = io(getActiveSocketUrl(), {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      auth: token ? { token } : undefined,
    });

    this.activeProviderId = providerId;

    providerSocket.on('connect', () => {
      providerSocket.emit('provider:join', { providerId });
    });

    providerSocket.on('provider:emergency_request', (payload) => {
      onEmergencyRequest(payload || {});
    });

    return () => {
      providerSocket.removeAllListeners();
      providerSocket.disconnect();
      if (this.activeProviderId === providerId) {
        this.activeProviderId = null;
      }
    };
  }

  isConnected(): boolean {
    return Boolean(this.socket?.connected);
  }

  disconnect(): void {
    if (this.socket) {
      if (this.activeEmergencyId) {
        this.socket.emit('emergency:leave', { emergencyId: this.activeEmergencyId });
      }
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    this.activeEmergencyId = null;
  }
}

export const socketService = new EmergencySocketService();
