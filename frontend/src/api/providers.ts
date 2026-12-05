import api from './client';

export const providerApi = {
  register: async (payload: Record<string, any>) => {
    const res = await api.post('/providers/register', payload);
    return res.data;
  },

  getMe: async () => {
    const res = await api.get('/providers/me');
    return res.data;
  },

  updateAvailability: async (payload: Record<string, any>) => {
    const res = await api.patch('/providers/availability', payload);
    return res.data;
  },

  addAmbulance: async (payload: Record<string, any>) => {
    const res = await api.post('/providers/ambulances', payload);
    return res.data;
  },

  listAmbulances: async () => {
    const res = await api.get('/providers/ambulances');
    return res.data;
  },

  updateAmbulance: async (id: string, payload: Record<string, any>) => {
    const res = await api.patch(`/providers/ambulances/${id}`, payload);
    return res.data;
  },

  updateAmbulanceLocation: async (
    id: string,
    coordinates: [number, number],
    locationAccuracy?: number
  ) => {
    const res = await api.post(`/providers/ambulances/${id}/location`, {
      location: { type: 'Point', coordinates },
      locationAccuracy,
      timestamp: new Date().toISOString(),
    });
    return res.data;
  },

  addDriver: async (payload: Record<string, any>) => {
    const res = await api.post('/providers/drivers', payload);
    return res.data;
  },

  updateDriverDuty: async (
    id: string,
    payload: { dutyStatus?: string; locationSharingEnabled?: boolean }
  ) => {
    const res = await api.patch(`/providers/drivers/${id}/duty`, payload);
    return res.data;
  },

  addMedicalStaff: async (payload: Record<string, any>) => {
    const res = await api.post('/providers/medical-staff', payload);
    return res.data;
  },

  getEmergencyRequests: async () => {
    const res = await api.get('/providers/emergency-requests');
    return res.data;
  },

  acceptEmergencyRequest: async (
    emergencyId: string,
    payload?: { ambulanceId?: string; driverId?: string }
  ) => {
    const res = await api.post(
      `/providers/emergency-requests/${emergencyId}/accept`,
      payload || {}
    );
    return res.data;
  },

  rejectEmergencyRequest: async (emergencyId: string, reason = '') => {
    const res = await api.post(
      `/providers/emergency-requests/${emergencyId}/reject`,
      { reason }
    );
    return res.data;
  },

  updateEmergencyStatus: async (
    emergencyId: string,
    status: string,
    notes = ''
  ) => {
    const res = await api.patch(`/providers/emergencies/${emergencyId}/status`, {
      status,
      notes,
    });
    return res.data;
  },
};
