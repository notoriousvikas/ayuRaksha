import { apiClient } from './api';
import { AmbulanceCategory, BookingStatus, Coordinates } from '../types';

export interface ProviderOrganization {
  _id: string;
  providerId: string;
  organizationName: string;
  verificationStatus: 'PENDING' | 'UNDER_REVIEW' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED';
  isAvailable: boolean;
  contactDetails?: {
    phone?: string;
    emergencyHotline?: string;
    email?: string;
    city?: string;
    state?: string;
  };
}

export interface FleetAmbulance {
  _id: string;
  vehicleNumber: string;
  ambulanceType: AmbulanceCategory;
  availability: 'AVAILABLE' | 'BUSY' | 'OFFLINE' | 'MAINTENANCE';
  verificationStatus: string;
  currentBookingId?: string | null;
  location?: { type?: string; coordinates?: [number, number] };
  locationUpdatedAt?: string | null;
  assignedDriverId?: {
    _id: string;
    name: string;
    phone: string;
    dutyStatus: string;
  } | null;
}

export interface ProviderPendingOffer {
  emergencyId: string;
  emergencyType: string;
  priority: string;
  requiredAmbulanceType: AmbulanceCategory;
  pickupLocation?: { type?: string; coordinates?: [number, number] };
  manualAddress?: string;
  status: string;
  distanceMeters?: number | null;
  suggestedAmbulanceId?: string | null;
  requestedAt: string;
}

export interface ProviderAssignedEmergency {
  emergencyId: string;
  emergencyType: string;
  priority: string;
  requiredAmbulanceType: AmbulanceCategory;
  pickupLocation?: { type?: string; coordinates?: [number, number] };
  manualAddress?: string;
  status: BookingStatus;
  arrivalVerification?: {
    isVerified?: boolean;
    verifiedAt?: string;
    gpsDistanceMeters?: number;
  };
  assignedAmbulanceId?: {
    _id: string;
    vehicleNumber: string;
    ambulanceType: AmbulanceCategory;
    location?: { type?: string; coordinates?: [number, number] };
  };
  assignedDriverId?: {
    _id: string;
    name: string;
    phone: string;
  };
  createdAt: string;
}

export interface MedicalHandoffSummary {
  emergencyId: string;
  accessMetadata?: {
    expiresAt?: string;
    clinicalDisclaimer?: string;
  };
  patientIdentity?: {
    name?: string;
    age?: number | null;
    bloodGroup?: string | null;
    organDonor?: boolean;
  };
  knownAllergies?: { items?: string[] };
  existingConditions?: { items?: string[]; notes?: string | null };
  currentMedications?: { items?: Array<{ name: string; dosage?: string; frequency?: string }> };
  emergencyContacts?: Array<{ name: string; phone: string; relationship: string }>;
}

export const providerService = {
  async getMyProvider(): Promise<{
    provider: ProviderOrganization;
    ambulances: FleetAmbulance[];
  }> {
    const res = await apiClient.get('/api/providers/me');
    const data = res.data?.data || {};
    return {
      provider: data.provider,
      ambulances: Array.isArray(data.ambulances) ? data.ambulances : [],
    };
  },

  async updateAvailability(isAvailable: boolean): Promise<ProviderOrganization> {
    const res = await apiClient.patch('/api/providers/availability', { isAvailable });
    return res.data?.data;
  },

  async updateAmbulanceAvailability(
    ambulanceId: string,
    availability: FleetAmbulance['availability']
  ): Promise<FleetAmbulance> {
    const res = await apiClient.patch(`/api/providers/ambulances/${ambulanceId}`, {
      availability,
    });
    return res.data?.data;
  },

  async updateAmbulanceLocation(ambulanceId: string, coords: Coordinates): Promise<void> {
    await apiClient.post(`/api/providers/ambulances/${ambulanceId}/location`, {
      location: {
        type: 'Point',
        coordinates: [coords.longitude, coords.latitude],
      },
      locationAccuracy:
        typeof coords.accuracy === 'number' && Number.isFinite(coords.accuracy)
          ? Math.round(coords.accuracy)
          : undefined,
      timestamp: new Date().toISOString(),
    });
  },

  async getEmergencyRequests(): Promise<{
    pendingOffers: ProviderPendingOffer[];
    assignedEmergencies: ProviderAssignedEmergency[];
  }> {
    const res = await apiClient.get('/api/providers/emergency-requests');
    const data = res.data?.data || {};
    return {
      pendingOffers: Array.isArray(data.pendingOffers) ? data.pendingOffers : [],
      assignedEmergencies: Array.isArray(data.assignedEmergencies) ? data.assignedEmergencies : [],
    };
  },

  async acceptEmergencyRequest(
    emergencyId: string,
    payload?: { ambulanceId?: string; driverId?: string }
  ): Promise<void> {
    await apiClient.post(`/api/providers/emergency-requests/${emergencyId}/accept`, payload || {});
  },

  async rejectEmergencyRequest(emergencyId: string, reason = ''): Promise<void> {
    await apiClient.post(`/api/providers/emergency-requests/${emergencyId}/reject`, { reason });
  },

  async updateEmergencyStatus(
    emergencyId: string,
    status: BookingStatus,
    notes = ''
  ): Promise<void> {
    await apiClient.patch(`/api/providers/emergencies/${emergencyId}/status`, {
      status,
      notes,
    });
  },

  async verifyArrival(
    emergencyId: string,
    coords?: Coordinates | null,
    notes = 'Verified on scene via AyuRaksha SOS APK'
  ): Promise<void> {
    await apiClient.post(`/api/emergency/${emergencyId}/verify-arrival`, {
      ambulanceCoordinates: coords ? [coords.longitude, coords.latitude] : undefined,
      staffConfirmed: true,
      notes,
    });
  },

  async getMedicalHandoff(emergencyId: string): Promise<MedicalHandoffSummary> {
    const res = await apiClient.get(`/api/emergency/${emergencyId}/medical-handoff`);
    return res.data?.data;
  },
};
