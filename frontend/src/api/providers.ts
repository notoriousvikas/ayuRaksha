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

  getOverview: async () => {
    const res = await api.get('/providers/overview');
    return res.data;
  },

  updateProfile: async (payload: Record<string, any>) => {
    const res = await api.patch('/providers/profile', payload);
    return res.data;
  },

  updateAvailability: async (payload: Record<string, any>) => {
    const res = await api.patch('/providers/availability', payload);
    return res.data;
  },

  getAnalytics: async () => {
    const res = await api.get('/providers/analytics');
    return res.data;
  },

  // Fleet / Ambulances
  addAmbulance: async (payload: Record<string, any>) => {
    const res = await api.post('/providers/ambulances', payload);
    return res.data;
  },

  listAmbulances: async () => {
    const res = await api.get('/providers/ambulances');
    return res.data;
  },

  getAmbulanceDetail: async (id: string) => {
    const res = await api.get(`/providers/ambulances/${id}`);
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

  getAmbulanceLocations: async (id: string, params?: { page?: number; limit?: number; tripId?: string }) => {
    const res = await api.get(`/providers/ambulances/${id}/locations`, { params });
    return res.data;
  },

  // Drivers & Staff
  listDrivers: async () => {
    const res = await api.get('/providers/drivers');
    return res.data;
  },

  addDriver: async (payload: Record<string, any>) => {
    const res = await api.post('/providers/drivers', payload);
    return res.data;
  },

  updateDriver: async (id: string, payload: Record<string, any>) => {
    const res = await api.patch(`/providers/drivers/${id}`, payload);
    return res.data;
  },

  updateDriverDuty: async (
    id: string,
    payload: { dutyStatus?: string; locationSharingEnabled?: boolean }
  ) => {
    const res = await api.patch(`/providers/drivers/${id}/duty`, payload);
    return res.data;
  },

  resetDriverPassword: async (id: string) => {
    const res = await api.post(`/providers/drivers/${id}/reset-password`);
    return res.data;
  },

  addMedicalStaff: async (payload: Record<string, any>) => {
    const res = await api.post('/providers/medical-staff', payload);
    return res.data;
  },

  // Emergency Dispatch
  getEmergencyRequests: async () => {
    const res = await api.get('/providers/emergency-requests');
    return res.data;
  },

  acceptEmergencyRequest: async (
    emergencyId: string,
    payload?: { ambulanceId?: string; driverId?: string; destinationHospital?: any }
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

  // Emergency Trips
  listTrips: async (params?: { scope?: 'active' | 'history'; status?: string; page?: number; limit?: number; ambulanceId?: string; driverId?: string }) => {
    const res = await api.get('/providers/trips', { params });
    return res.data;
  },

  createTrip: async (payload: Record<string, any>) => {
    const res = await api.post('/providers/trips', payload);
    return res.data;
  },

  getTripDetail: async (tripId: string) => {
    const res = await api.get(`/providers/trips/${tripId}`);
    return res.data;
  },

  updateTripStatus: async (tripId: string, status: string, notes = '') => {
    const res = await api.patch(`/providers/trips/${tripId}/status`, { status, notes });
    return res.data;
  },

  updateTripHospital: async (
    tripId: string,
    payload: { name?: string; address?: string; phone?: string; coordinates?: [number, number] }
  ) => {
    const res = await api.patch(`/providers/trips/${tripId}/hospital`, payload);
    return res.data;
  },
};
