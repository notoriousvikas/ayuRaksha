import api from './client';

export const adminApi = {
  getOverview: async () => {
    const res = await api.get('/admin/overview');
    return res.data;
  },

  getAllDoctors: async () => {
    const res = await api.get('/admin/doctors');
    return res.data;
  },

  getPendingDoctors: async () => {
    const res = await api.get('/admin/doctors/pending');
    return res.data;
  },

  verifyDoctor: async (id: string, status: string, notes = '') => {
    const res = await api.patch(`/admin/doctors/${id}/verify`, { status, notes });
    return res.data;
  },

  getAllUsers: async () => {
    const res = await api.get('/admin/users');
    return res.data;
  },

  updateUserRole: async (id: string, role: string) => {
    const res = await api.patch(`/admin/users/${id}/role`, { role });
    return res.data;
  },

  deleteUser: async (id: string) => {
    const res = await api.delete(`/admin/users/${id}`);
    return res.data;
  },

  // Emergency & Ambulance Provider Management
  getProviders: async (status?: string) => {
    const res = await api.get('/admin/providers', {
      params: status && status !== 'all' ? { status } : undefined,
    });
    return res.data;
  },

  verifyProvider: async (id: string, notes = '') => {
    const res = await api.patch(`/admin/providers/${id}/verify`, { notes });
    return res.data;
  },

  rejectProvider: async (id: string, notes = '') => {
    const res = await api.patch(`/admin/providers/${id}/reject`, { notes });
    return res.data;
  },

  suspendProvider: async (id: string, notes = '') => {
    const res = await api.patch(`/admin/providers/${id}/suspend`, { notes });
    return res.data;
  },

  getEmergencies: async (status?: string) => {
    const res = await api.get('/admin/emergencies', {
      params: status && status !== 'all' ? { status } : undefined,
    });
    return res.data;
  },

  getEmergencyEvents: async (emergencyId: string) => {
    const res = await api.get(`/admin/emergencies/${emergencyId}/events`);
    return res.data;
  },

  getFailedNotifications: async () => {
    const res = await api.get('/admin/notifications/failed');
    return res.data;
  },

  getEmergencyAudit: async () => {
    const res = await api.get('/admin/emergency-audit');
    return res.data;
  },
};
