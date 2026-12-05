import { io, Socket } from 'socket.io-client';

function resolveSocketUrl() {
  const explicitSocketUrl = import.meta.env.VITE_SOCKET_URL as string | undefined;
  if (explicitSocketUrl) {
    return explicitSocketUrl.replace(/\/+$/, '');
  }

  const apiUrl = import.meta.env.VITE_API_URL as string | undefined;
  if (apiUrl && /^https?:\/\//i.test(apiUrl)) {
    return apiUrl.replace(/\/api\/?$/, '');
  }

  // In Vite local dev, connect Socket.IO directly to the Express server
  // instead of going through Vite's http-proxy WS layer (which throws ECONNABORTED on reload).
  if (
    import.meta.env.DEV &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ) {
    return `http://${window.location.hostname}:5000`;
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
