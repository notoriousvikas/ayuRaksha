import api from './client';

export const driverApi = {
  getDashboard: async () => {
    const res = await api.get('/driver/me');
    return res.data;
  },

  updateDuty: async (payload: {
    dutyStatus?: 'ON_DUTY' | 'OFF_DUTY' | 'ON_TRIP';
    isAvailable?: boolean;
    locationSharingEnabled?: boolean;
  }) => {
    const res = await api.patch('/driver/duty', payload);
    return res.data;
  },

  submitLocation: async (payload: {
    latitude: number;
    longitude: number;
    accuracy?: number | null;
    speed?: number | null;
    heading?: number | null;
    timestamp?: string;
  }) => {
    const res = await api.post('/driver/location', payload);
    return res.data;
  },

  listTrips: async (params?: {
    scope?: 'active' | 'history';
    status?: string;
    page?: number;
    limit?: number;
  }) => {
    const res = await api.get('/driver/trips', { params });
    return res.data;
  },

  getTripDetail: async (tripId: string) => {
    const res = await api.get(`/driver/trips/${tripId}`);
    return res.data;
  },

  updateTripStatus: async (
    tripId: string,
    status: string,
    notes = '',
    coordinates?: [number, number] | null
  ) => {
    const res = await api.patch(`/driver/trips/${tripId}/status`, {
      status,
      notes,
      coordinates,
    });
    return res.data;
  },

  updateTripHospital: async (
    tripId: string,
    payload: { name?: string; address?: string; phone?: string; coordinates?: [number, number] }
  ) => {
    const res = await api.patch(`/driver/trips/${tripId}/hospital`, payload);
    return res.data;
  },
};
