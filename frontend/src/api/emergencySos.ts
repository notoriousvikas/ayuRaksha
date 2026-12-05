import api from './client';

export type EmergencyCategory =
  | 'ROAD_ACCIDENT'
  | 'HEART_ATTACK_CHEST_PAIN'
  | 'BREATHING_DIFFICULTY'
  | 'INJURY_BLEEDING'
  | 'UNCONSCIOUSNESS'
  | 'OTHER_MEDICAL_EMERGENCY';

export interface CreateSOSPayload {
  emergencyType: EmergencyCategory;
  description?: string;
  location?: {
    type: 'Point';
    coordinates: [number, number]; // [longitude, latitude]
  };
  manualAddress?: string;
  locationAccuracy?: number;
  source?: 'MEDIVAULT_WEB' | 'MEDIVAULT_MOBILE' | 'MEDIVAULT_SOS_APK' | 'API';
  locationSharingConsent?: boolean;
}

export const emergencySosApi = {
  createSOS: async (payload: CreateSOSPayload, idempotencyKey: string) => {
    const res = await api.post('/emergency/sos', payload, {
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    });
    return res.data;
  },

  getHistory: async (page = 1, limit = 20) => {
    const res = await api.get('/emergency/history', { params: { page, limit } });
    return res.data;
  },

  getById: async (emergencyId: string) => {
    const res = await api.get(`/emergency/${emergencyId}`);
    return res.data;
  },

  getTrackingByToken: async (emergencyId: string, token: string) => {
    const res = await api.get(`/emergency/track/${emergencyId}`, {
      params: { token },
    });
    return res.data;
  },

  cancel: async (emergencyId: string, reason = '') => {
    const res = await api.post(`/emergency/${emergencyId}/cancel`, { reason });
    return res.data;
  },

  updateLocation: async (
    emergencyId: string,
    coordinates: [number, number],
    locationAccuracy?: number
  ) => {
    const res = await api.post(`/emergency/${emergencyId}/location`, {
      location: { type: 'Point', coordinates },
      locationAccuracy,
    });
    return res.data;
  },

  getEvents: async (emergencyId: string) => {
    const res = await api.get(`/emergency/${emergencyId}/events`);
    return res.data;
  },

  verifyArrival: async (
    emergencyId: string,
    payload: {
      ambulanceCoordinates?: [number, number];
      staffConfirmed: boolean;
      notes?: string;
    }
  ) => {
    const res = await api.post(`/emergency/${emergencyId}/verify-arrival`, payload);
    return res.data;
  },

  getMedicalHandoff: async (emergencyId: string) => {
    const res = await api.get(`/emergency/${emergencyId}/medical-handoff`);
    return res.data;
  },

  revokeHandoff: async (emergencyId: string, reason = '') => {
    const res = await api.post(`/emergency/${emergencyId}/medical-handoff/revoke`, {
      reason,
    });
    return res.data;
  },

  // Emergency Contacts CRUD
  listContacts: async () => {
    const res = await api.get('/emergency-contacts');
    return res.data;
  },

  createContact: async (payload: {
    contactName: string;
    phone: string;
    email?: string;
    relationship: string;
    isPrimary?: boolean;
    notificationConsent?: boolean;
  }) => {
    const res = await api.post('/emergency-contacts', payload);
    return res.data;
  },

  updateContact: async (id: string, payload: Record<string, any>) => {
    const res = await api.patch(`/emergency-contacts/${id}`, payload);
    return res.data;
  },

  deleteContact: async (id: string) => {
    const res = await api.delete(`/emergency-contacts/${id}`);
    return res.data;
  },

  registerFcmToken: async (token: string) => {
    const res = await api.post('/emergency/fcm-token', { token });
    return res.data;
  },

  unregisterFcmToken: async (token: string) => {
    const res = await api.delete('/emergency/fcm-token', { data: { token } });
    return res.data;
  },

  sendTestFcmPush: async () => {
    const res = await api.post('/emergency/fcm-test');
    return res.data;
  },
};
