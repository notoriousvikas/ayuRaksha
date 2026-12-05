import { io, Socket } from 'socket.io-client';

function resolveSocketUrl() {
  const apiUrl = import.meta.env.VITE_API_URL as string | undefined;
  if (apiUrl && /^https?:\/\//i.test(apiUrl)) {
    return apiUrl.replace(/\/api\/?$/, '');
  }
  return window.location.origin;
}

export function createEmergencySocket(options?: {
  trackingToken?: string;
  emergencyId?: string;
}): Socket {
  const token =
    localStorage.getItem('ayuraksha_token') ||
    localStorage.getItem('medivault_token') ||
    undefined;

  return io(resolveSocketUrl(), {
    transports: ['websocket', 'polling'],
    withCredentials: true,
    auth: options?.trackingToken
      ? {
          trackingToken: options.trackingToken,
          emergencyId: options.emergencyId,
        }
      : { token },
  });
}
