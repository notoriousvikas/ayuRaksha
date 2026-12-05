import { apiClient } from './api';
import { authService } from './auth.service';
import { storageService } from './storage.service';
import { emergencyMockService } from './mock/emergency.mock';
import { APP_CONFIG } from '../constants/config';
import {
  AmbulanceCategory,
  AmbulanceProvider,
  BookingStatus,
  Coordinates,
  EmergencyBooking,
  EmergencyContact,
  EmergencyMedicalProfile,
  EmergencyType,
  MediVaultUser,
  ResolvedLocation,
} from '../types';

export interface CreateSosPayload {
  emergencyType: EmergencyType;
  pickupLocation?: ResolvedLocation | null;
  manualAddress?: string;
  notes?: string;
  idempotencyKey?: string;
}

export class EmergencyServiceUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EmergencyServiceUnavailableError';
  }
}

interface BackendGeoPoint {
  type?: string;
  coordinates?: [number, number]; // [lng, lat]
}

interface BackendEmergencyDoc {
  _id?: string;
  emergencyId: string;
  emergencyType: EmergencyType;
  description?: string;
  status: BookingStatus;
  priority?: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  requiredAmbulanceType?: AmbulanceCategory;
  pickupLocation?: BackendGeoPoint;
  manualAddress?: string;
  locationAccuracy?: number;
  searchRadiusKm?: number;
  arrivalVerification?: {
    isVerified?: boolean;
    verifiedAt?: string;
    gpsDistanceMeters?: number;
    staffConfirmed?: boolean;
    notes?: string;
  };
  assignedProviderId?:
    | {
        _id?: string;
        providerId?: string;
        organizationName?: string;
        contactDetails?: { phone?: string; emergencyHotline?: string };
      }
    | string
    | null;
  assignedAmbulanceId?:
    | {
        _id?: string;
        vehicleNumber?: string;
        ambulanceType?: AmbulanceCategory;
        location?: BackendGeoPoint;
        locationUpdatedAt?: string;
      }
    | string
    | null;
  assignedDriverId?:
    | {
        _id?: string;
        name?: string;
        phone?: string;
        dutyStatus?: string;
      }
    | string
    | null;
  acceptedAt?: string;
  dispatchedAt?: string;
  arrivedAt?: string;
  pickedUpAt?: string;
  completedAt?: string;
  cancelledAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

interface BackendEmergencyEvent {
  newStatus?: string;
  timestamp?: string;
}

function generateIdempotencyKey(): string {
  return `apk-sos-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function geoPointToCoords(point?: BackendGeoPoint | null): Coordinates | undefined {
  const coords = point?.coordinates;
  if (!Array.isArray(coords) || coords.length !== 2) return undefined;
  const [lng, lat] = coords;
  if (typeof lng !== 'number' || typeof lat !== 'number') return undefined;
  return { latitude: lat, longitude: lng };
}

export function mapBackendEmergencyToBooking(
  raw: BackendEmergencyDoc,
  extras?: {
    events?: BackendEmergencyEvent[];
    matchedProvidersCount?: number;
    familyNotificationsCount?: number;
  }
): EmergencyBooking {
  const pickupCoords = geoPointToCoords(raw.pickupLocation);
  const pickupLocation: ResolvedLocation | null = pickupCoords
    ? {
        ...pickupCoords,
        accuracy: raw.locationAccuracy,
        formattedAddress: raw.manualAddress || undefined,
      }
    : null;

  let provider: AmbulanceProvider | undefined;
  const rawProvider =
    raw.assignedProviderId && typeof raw.assignedProviderId === 'object'
      ? raw.assignedProviderId
      : null;
  const rawAmbulance =
    raw.assignedAmbulanceId && typeof raw.assignedAmbulanceId === 'object'
      ? raw.assignedAmbulanceId
      : null;
  const rawDriver =
    raw.assignedDriverId && typeof raw.assignedDriverId === 'object'
      ? raw.assignedDriverId
      : null;

  if (rawProvider || rawAmbulance) {
    const driverOrHotline =
      rawDriver?.phone ||
      rawProvider?.contactDetails?.emergencyHotline ||
      rawProvider?.contactDetails?.phone;

    provider = {
      id: rawProvider?._id || rawProvider?.providerId || 'assigned-provider',
      name: rawProvider?.organizationName || 'Verified Ambulance Provider',
      vehicleNumber: rawAmbulance?.vehicleNumber || 'Assigned Vehicle',
      category: rawAmbulance?.ambulanceType || raw.requiredAmbulanceType || 'BLS',
      driverName: rawDriver?.name,
      driverPhone: driverOrHotline,
      contactAuthorized: Boolean(driverOrHotline),
      currentLocation: geoPointToCoords(rawAmbulance?.location),
    };
  }

  const statusTimestamps: Partial<Record<BookingStatus, string>> = {};
  if (raw.createdAt) statusTimestamps.REQUESTED = raw.createdAt;
  if (raw.acceptedAt) statusTimestamps.ACCEPTED = raw.acceptedAt;
  if (raw.dispatchedAt) statusTimestamps.DISPATCHED = raw.dispatchedAt;
  if (raw.arrivedAt) statusTimestamps.ARRIVED = raw.arrivedAt;
  if (raw.pickedUpAt) statusTimestamps.PICKED_UP = raw.pickedUpAt;
  if (raw.completedAt) statusTimestamps.COMPLETED = raw.completedAt;
  if (raw.cancelledAt) statusTimestamps.CANCELLED = raw.cancelledAt;

  if (Array.isArray(extras?.events)) {
    for (const evt of extras.events) {
      if (evt.newStatus && evt.timestamp) {
        statusTimestamps[evt.newStatus as BookingStatus] = evt.timestamp;
      }
    }
  }

  const notifiedCount = extras?.familyNotificationsCount;

  return {
    id: raw.emergencyId,
    mongoId: raw._id,
    emergencyType: raw.emergencyType,
    status: raw.status,
    priority: raw.priority,
    requiredAmbulanceType: raw.requiredAmbulanceType,
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || raw.createdAt || new Date().toISOString(),
    pickupLocation,
    manualAddress: raw.manualAddress,
    notes: raw.description || undefined,
    searchRadiusKm: raw.searchRadiusKm ?? APP_CONFIG.defaultSearchRadiusKm,
    matchedProvidersCount: extras?.matchedProvidersCount,
    provider,
    contactsNotified: typeof notifiedCount === 'number' ? notifiedCount > 0 : undefined,
    notifiedContactCount: notifiedCount,
    arrivalVerification: raw.arrivalVerification
      ? {
          isVerified: Boolean(raw.arrivalVerification.isVerified),
          verifiedAt: raw.arrivalVerification.verifiedAt,
          gpsDistanceMeters: raw.arrivalVerification.gpsDistanceMeters,
          staffConfirmed: raw.arrivalVerification.staffConfirmed,
          notes: raw.arrivalVerification.notes,
        }
      : undefined,
    statusTimestamps,
  };
}

/**
 * Maps a real MediVault User document into an EmergencyMedicalProfile.
 * Never fabricates missing medical fields or assumes empty means "none".
 */
export function mapMediVaultUserToMedicalProfile(
  user: MediVaultUser,
  override?: {
    emergencyUrl?: string;
    activeMedications?: Array<{ name?: string; dosage?: string }>;
    emergencyContacts?: EmergencyContact[];
  }
): EmergencyMedicalProfile {
  const isAccountVerified = Boolean(user.isVerified || user.verificationStatus === 'verified');

  const bloodGroup = user.bloodGroup?.trim()
    ? {
        value: user.bloodGroup.trim(),
        source: isAccountVerified ? ('VERIFIED' as const) : ('PATIENT_REPORTED' as const),
      }
    : { value: null, source: 'UNAVAILABLE' as const };

  const age =
    typeof user.age === 'number' && user.age > 0
      ? { value: user.age, source: 'PATIENT_REPORTED' as const }
      : { value: null, source: 'UNAVAILABLE' as const };

  const allergies =
    Array.isArray(user.allergies) && user.allergies.length > 0
      ? { value: user.allergies, source: 'PATIENT_REPORTED' as const }
      : { value: null, source: 'UNAVAILABLE' as const };

  const conditions =
    Array.isArray(user.emergencyInfo?.criticalConditions) &&
    user.emergencyInfo.criticalConditions.length > 0
      ? { value: user.emergencyInfo.criticalConditions, source: 'PATIENT_REPORTED' as const }
      : { value: null, source: 'UNAVAILABLE' as const };

  const medsList = (override?.activeMedications || [])
    .map((m) => (m.name ? (m.dosage ? `${m.name} (${m.dosage})` : m.name) : ''))
    .filter(Boolean);

  const medications =
    medsList.length > 0
      ? { value: medsList, source: 'VERIFIED' as const }
      : { value: null, source: 'UNAVAILABLE' as const };

  const emergencyContacts: EmergencyContact[] =
    override?.emergencyContacts ||
    (user.emergencyContacts || []).map((c, idx) => ({
      id: `mv-contact-${idx}-${c.phone || idx}`,
      name: c.name || 'Unnamed Contact',
      relationship: c.relationship || 'Emergency Contact',
      phone: c.phone || '',
      isPrimary: idx === 0,
    }));

  const qrProfileUrl =
    override?.emergencyUrl ||
    (user.emergencyToken
      ? `${APP_CONFIG.mediVaultWebUrl}/emergency/${user.emergencyToken}`
      : undefined);

  return {
    fullName: user.name,
    age,
    bloodGroup,
    allergies,
    conditions,
    medications,
    surgeries: { value: null, source: 'UNAVAILABLE' },
    emergencyContacts,
    notes: user.emergencyInfo?.notes,
    organDonor: user.emergencyInfo?.organDonor,
    primaryPhysician: user.emergencyInfo?.primaryPhysician,
    emergencyToken: user.emergencyToken,
    qrProfileUrl,
    lastSyncedAt: user.updatedAt,
  };
}

export const emergencyService = {
  async createSos(payload: CreateSosPayload): Promise<EmergencyBooking> {
    if (APP_CONFIG.useDevMocks && payload.pickupLocation) {
      return emergencyMockService.createSos({
        emergencyType: payload.emergencyType,
        pickupLocation: payload.pickupLocation,
        notes: payload.notes,
      });
    }

    const idempotencyKey = payload.idempotencyKey || generateIdempotencyKey();
    const requestBody: Record<string, unknown> = {
      emergencyType: payload.emergencyType,
      description: payload.notes?.trim() || '',
      source: 'MEDIVAULT_SOS_APK',
      locationSharingConsent: true,
    };

    if (payload.pickupLocation) {
      requestBody.location = {
        type: 'Point',
        coordinates: [payload.pickupLocation.longitude, payload.pickupLocation.latitude],
      };
      if (
        typeof payload.pickupLocation.accuracy === 'number' &&
        Number.isFinite(payload.pickupLocation.accuracy)
      ) {
        requestBody.locationAccuracy = Math.round(payload.pickupLocation.accuracy);
      }
    }

    const address =
      payload.manualAddress?.trim() || payload.pickupLocation?.formattedAddress?.trim();
    if (address) {
      requestBody.manualAddress = address;
    }

    try {
      const res = await apiClient.post('/api/emergency/sos', requestBody, {
        headers: {
          'Idempotency-Key': idempotencyKey,
        },
      });
      const data = res.data?.data || {};
      const rawEmergency: BackendEmergencyDoc = data.emergency || data;
      return mapBackendEmergencyToBooking(rawEmergency, {
        matchedProvidersCount: data.matchedProvidersCount,
        familyNotificationsCount: Array.isArray(data.familyNotifications)
          ? data.familyNotifications.length
          : undefined,
      });
    } catch (error: unknown) {
      const status = (error as { response?: { status?: number } })?.response?.status;
      if (status === 404 || status === 501) {
        throw new EmergencyServiceUnavailableError(
          'Live ambulance dispatch API (/api/emergency/sos) is not active on this server yet. Please call 112 immediately for emergency help.'
        );
      }
      throw error;
    }
  },

  async getEmergencyById(bookingId: string): Promise<EmergencyBooking> {
    if (APP_CONFIG.useDevMocks && bookingId.startsWith('mock-sos-')) {
      const mockBooking = emergencyMockService.getBooking(bookingId);
      if (!mockBooking) throw new Error('Mock emergency booking not found.');
      return mockBooking;
    }

    const res = await apiClient.get(`/api/emergency/${bookingId}`);
    const data = res.data?.data || res.data;
    const rawEmergency: BackendEmergencyDoc = data?.emergency || data;
    const events: BackendEmergencyEvent[] = Array.isArray(data?.events) ? data.events : [];
    const notifications = Array.isArray(data?.notifications) ? data.notifications : [];
    return mapBackendEmergencyToBooking(rawEmergency, {
      events,
      familyNotificationsCount: notifications.length > 0 ? notifications.length : undefined,
    });
  },

  async cancelEmergency(bookingId: string, reason?: string): Promise<EmergencyBooking> {
    if (APP_CONFIG.useDevMocks && bookingId.startsWith('mock-sos-')) {
      const cancelled = emergencyMockService.cancelBooking(bookingId);
      if (!cancelled) throw new Error('Mock emergency booking not found.');
      return cancelled;
    }

    const res = await apiClient.post(`/api/emergency/${bookingId}/cancel`, { reason });
    const rawEmergency: BackendEmergencyDoc = res.data?.data || res.data;
    return mapBackendEmergencyToBooking(rawEmergency);
  },

  async sendLocationUpdate(bookingId: string, coords: Coordinates): Promise<void> {
    if (APP_CONFIG.useDevMocks && bookingId.startsWith('mock-sos-')) {
      return;
    }

    await apiClient.post(`/api/emergency/${bookingId}/location`, {
      location: {
        type: 'Point',
        coordinates: [coords.longitude, coords.latitude],
      },
      locationAccuracy:
        typeof coords.accuracy === 'number' && Number.isFinite(coords.accuracy)
          ? Math.round(coords.accuracy)
          : undefined,
    });
  },

  async getEmergencyHistory(): Promise<{ items: EmergencyBooking[]; endpointAvailable: boolean }> {
    if (APP_CONFIG.useDevMocks) {
      return { items: emergencyMockService.getHistory(), endpointAvailable: true };
    }

    try {
      const res = await apiClient.get('/api/emergency/history');
      const rawItems = (res.data?.data || res.data || []) as BackendEmergencyDoc[];
      const items = Array.isArray(rawItems)
        ? rawItems.map((doc) => mapBackendEmergencyToBooking(doc))
        : [];
      return { items, endpointAvailable: true };
    } catch (error: unknown) {
      const status = (error as { response?: { status?: number } })?.response?.status;
      if (status === 404 || status === 501) {
        return { items: [], endpointAvailable: false };
      }
      throw error;
    }
  },

  async getEmergencyMedicalProfile(user: MediVaultUser | null): Promise<EmergencyMedicalProfile | null> {
    if (!user) return null;

    let emergencyContacts: EmergencyContact[] | undefined;
    try {
      emergencyContacts = await this.getEmergencyContacts(user);
    } catch {
      emergencyContacts = undefined;
    }

    try {
      const res = await apiClient.get('/api/emergency/me');
      const payload = res.data?.data;
      if (payload) {
        const mergedUser: MediVaultUser = {
          ...user,
          name: payload.patient?.name || user.name,
          age: payload.patient?.age ?? user.age,
          bloodGroup: payload.patient?.bloodGroup ?? user.bloodGroup,
          allergies: payload.patient?.allergies ?? user.allergies,
          emergencyToken: payload.emergencyToken || user.emergencyToken,
          emergencyInfo: payload.emergencyInfo || user.emergencyInfo,
          emergencyContacts: payload.emergencyContacts || user.emergencyContacts,
        };
        return mapMediVaultUserToMedicalProfile(mergedUser, {
          emergencyUrl: payload.emergencyUrl,
          activeMedications: payload.activeMedications,
          emergencyContacts,
        });
      }
    } catch {
      // Fallback to /api/users/me below
    }

    try {
      const freshUser = await authService.getCurrentUser();
      return mapMediVaultUserToMedicalProfile(freshUser, { emergencyContacts });
    } catch {
      return mapMediVaultUserToMedicalProfile(user, { emergencyContacts });
    }
  },

  async getEmergencyContacts(user: MediVaultUser | null): Promise<EmergencyContact[]> {
    if (!user) {
      return storageService.getLocalContacts();
    }

    try {
      const res = await apiClient.get('/api/emergency-contacts');
      const data = res.data?.data;
      if (Array.isArray(data)) {
        return data.map((c: Record<string, unknown>) => ({
          id: String(c._id || ''),
          name: String(c.contactName || 'Unnamed Contact'),
          relationship: String(c.relationship || 'Emergency Contact'),
          phone: String(c.phone || ''),
          email: c.email ? String(c.email) : undefined,
          isPrimary: Boolean(c.isPrimary),
          notificationConsent:
            c.notificationConsent === undefined ? true : Boolean(c.notificationConsent),
        }));
      }
    } catch {
      // Fallback to real MediVault user.emergencyContacts
    }

    try {
      const freshUser = await authService.getCurrentUser();
      return (freshUser.emergencyContacts || []).map((c, idx) => ({
        id: `mv-contact-${idx}-${c.phone || idx}`,
        name: c.name || 'Unnamed Contact',
        relationship: c.relationship || 'Emergency Contact',
        phone: c.phone || '',
        isPrimary: idx === 0,
      }));
    } catch {
      return (user.emergencyContacts || []).map((c, idx) => ({
        id: `mv-contact-${idx}-${c.phone || idx}`,
        name: c.name || 'Unnamed Contact',
        relationship: c.relationship || 'Emergency Contact',
        phone: c.phone || '',
        isPrimary: idx === 0,
      }));
    }
  },

  async createEmergencyContact(
    user: MediVaultUser | null,
    contact: Omit<EmergencyContact, 'id'>
  ): Promise<EmergencyContact[]> {
    if (!user) {
      const current = await storageService.getLocalContacts();
      const next: EmergencyContact[] = [
        ...(contact.isPrimary ? current.map((c) => ({ ...c, isPrimary: false })) : current),
        {
          ...contact,
          id: `contact-${Date.now()}`,
          isPrimary: Boolean(contact.isPrimary || current.length === 0),
        },
      ];
      await storageService.saveLocalContacts(next);
      return next;
    }

    await apiClient.post('/api/emergency-contacts', {
      contactName: contact.name.trim(),
      phone: contact.phone.trim(),
      email: contact.email?.trim() || undefined,
      relationship: contact.relationship.trim() || 'Emergency Contact',
      isPrimary: Boolean(contact.isPrimary),
      notificationConsent:
        contact.notificationConsent === undefined ? true : Boolean(contact.notificationConsent),
    });

    return this.getEmergencyContacts(user);
  },

  async updateEmergencyContact(
    user: MediVaultUser | null,
    contactId: string,
    updates: Partial<EmergencyContact>
  ): Promise<EmergencyContact[]> {
    if (!user) {
      const current = await storageService.getLocalContacts();
      const next = current.map((c) => {
        if (c.id === contactId) {
          return { ...c, ...updates };
        }
        return updates.isPrimary ? { ...c, isPrimary: false } : c;
      });
      await storageService.saveLocalContacts(next);
      return next;
    }

    if (contactId.startsWith('mv-contact-')) {
      return this.createEmergencyContact(user, {
        name: updates.name || 'Emergency Contact',
        phone: updates.phone || '',
        email: updates.email,
        relationship: updates.relationship || 'Emergency Contact',
        isPrimary: updates.isPrimary,
        notificationConsent: updates.notificationConsent,
      });
    }

    await apiClient.patch(`/api/emergency-contacts/${contactId}`, {
      ...(updates.name !== undefined ? { contactName: updates.name.trim() } : {}),
      ...(updates.phone !== undefined ? { phone: updates.phone.trim() } : {}),
      ...(updates.email !== undefined ? { email: updates.email.trim() } : {}),
      ...(updates.relationship !== undefined
        ? { relationship: updates.relationship.trim() || 'Emergency Contact' }
        : {}),
      ...(updates.isPrimary !== undefined ? { isPrimary: Boolean(updates.isPrimary) } : {}),
      ...(updates.notificationConsent !== undefined
        ? { notificationConsent: Boolean(updates.notificationConsent) }
        : {}),
    });

    return this.getEmergencyContacts(user);
  },

  async deleteEmergencyContact(
    user: MediVaultUser | null,
    contactId: string
  ): Promise<EmergencyContact[]> {
    if (!user) {
      const current = await storageService.getLocalContacts();
      const filtered = current.filter((c) => c.id !== contactId);
      if (filtered.length > 0 && !filtered.some((c) => c.isPrimary)) {
        filtered[0].isPrimary = true;
      }
      await storageService.saveLocalContacts(filtered);
      return filtered;
    }

    if (!contactId.startsWith('mv-contact-')) {
      await apiClient.delete(`/api/emergency-contacts/${contactId}`);
    }
    return this.getEmergencyContacts(user);
  },

  async saveEmergencyContacts(
    user: MediVaultUser | null,
    contacts: EmergencyContact[]
  ): Promise<EmergencyContact[]> {
    const ordered = [...contacts].sort((a, b) => (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0));

    if (!user) {
      await storageService.saveLocalContacts(ordered);
      return ordered;
    }

    const updatedUser = await authService.updateUserProfile(user._id, {
      emergencyContacts: ordered.map((c) => ({
        name: c.name.trim(),
        relationship: c.relationship.trim() || 'Emergency Contact',
        phone: c.phone.trim(),
      })),
    });

    return (updatedUser.emergencyContacts || []).map((c, idx) => ({
      id: `mv-contact-${idx}-${c.phone || idx}`,
      name: c.name || 'Unnamed Contact',
      relationship: c.relationship || 'Emergency Contact',
      phone: c.phone || '',
      isPrimary: idx === 0,
    }));
  },
};
