import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { Emergency } from '../modules/emergency/models/emergency.model.js';
import { EmergencyProvider } from '../modules/providers/models/emergency-provider.model.js';
import { Driver } from '../modules/providers/models/driver.model.js';

let ioInstance = null;

function extractToken(socket) {
  const authToken = socket.handshake.auth?.token;
  if (authToken) return authToken.replace(/^Bearer\s+/i, '');

  const header = socket.handshake.headers?.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);

  const cookie = socket.handshake.headers?.cookie;
  const cookieToken = cookie
    ?.split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith('token='))
    ?.slice('token='.length);

  return cookieToken || null;
}

async function canAccessEmergencyRoom(socket, emergencyId) {
  const emergency = await Emergency.findOne({ emergencyId }).lean();
  if (!emergency) return false;

  // Family contact tracking token access (read-only)
  if (socket.data.trackingToken) {
    return (
      socket.data.trackingEmergencyId === emergencyId &&
      emergency.trackingToken === socket.data.trackingToken
    );
  }

  const user = socket.data.user;
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (emergency.patientId.toString() === user.userId) return true;

  // Assigned provider owner or medical staff
  if (emergency.assignedProviderId) {
    const provider = await EmergencyProvider.findById(
      emergency.assignedProviderId
    ).lean();
    if (provider) {
      if (provider.ownerUserId.toString() === user.userId) return true;
      if (
        provider.medicalStaff?.some(
          (s) => s.userId && s.userId.toString() === user.userId
        )
      ) {
        return true;
      }
    }
  }

  // Assigned driver
  if (emergency.assignedDriverId) {
    const driver = await Driver.findById(emergency.assignedDriverId).lean();
    if (driver?.userId && driver.userId.toString() === user.userId) return true;
  }

  return false;
}

function initSocketServer(httpServer, allowedOrigins = []) {
  const io = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        if (
          !origin ||
          allowedOrigins.length === 0 ||
          allowedOrigins.includes(origin) ||
          (process.env.NODE_ENV !== 'production' &&
            /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin))
        ) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by Socket.IO CORS'));
      },
      credentials: true,
    },
  });

  // Authenticate every Socket.IO connection
  io.use((socket, next) => {
    const token = extractToken(socket);
    const trackingToken = socket.handshake.auth?.trackingToken;
    const trackingEmergencyId = socket.handshake.auth?.emergencyId;

    if (token) {
      try {
        if (!process.env.JWT_SECRET) {
          return next(new Error('Server JWT configuration missing'));
        }
        const payload = jwt.verify(token, process.env.JWT_SECRET, {
          algorithms: ['HS256'],
        });
        socket.data.user = {
          userId: payload.sub,
          role: payload.role,
        };
        return next();
      } catch {
        return next(new Error('Invalid or expired authentication token'));
      }
    }

    if (trackingToken && trackingEmergencyId) {
      socket.data.trackingToken = String(trackingToken);
      socket.data.trackingEmergencyId = String(trackingEmergencyId);
      return next();
    }

    return next(new Error('Authentication required for real-time tracking'));
  });

  io.on('connection', (socket) => {
    socket.on('emergency:join', async ({ emergencyId } = {}, ack) => {
      try {
        if (!emergencyId) {
          if (typeof ack === 'function') ack({ ok: false, error: 'emergencyId required' });
          return;
        }
        const allowed = await canAccessEmergencyRoom(socket, emergencyId);
        if (!allowed) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Forbidden' });
          return;
        }
        await socket.join(`emergency:${emergencyId}`);
        if (typeof ack === 'function') ack({ ok: true, room: `emergency:${emergencyId}` });
      } catch {
        if (typeof ack === 'function') ack({ ok: false, error: 'Unable to join room' });
      }
    });

    socket.on('emergency:leave', ({ emergencyId } = {}) => {
      if (emergencyId) {
        socket.leave(`emergency:${emergencyId}`);
      }
    });

    socket.on('provider:join', async ({ providerId } = {}, ack) => {
      try {
        const user = socket.data.user;
        if (!user || !providerId) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Forbidden' });
          return;
        }
        const provider = await EmergencyProvider.findById(providerId).lean();
        const isAllowed =
          user.role === 'admin' ||
          provider?.ownerUserId?.toString() === user.userId ||
          provider?.medicalStaff?.some((s) => s.userId?.toString() === user.userId);
        if (!isAllowed) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Forbidden' });
          return;
        }
        await socket.join(`provider:${providerId}`);
        if (typeof ack === 'function') ack({ ok: true, room: `provider:${providerId}` });
      } catch {
        if (typeof ack === 'function') ack({ ok: false, error: 'Unable to join provider room' });
      }
    });
  });

  ioInstance = io;
  return io;
}

function getIO() {
  return ioInstance;
}

function emitEmergencyEvent(emergencyId, eventName, payload) {
  if (!ioInstance || !emergencyId) return;
  ioInstance.to(`emergency:${emergencyId}`).emit(eventName, {
    emergencyId,
    timestamp: new Date().toISOString(),
    ...payload,
  });
}

function emitProviderEvent(providerId, eventName, payload) {
  if (!ioInstance || !providerId) return;
  ioInstance.to(`provider:${providerId.toString()}`).emit(eventName, {
    timestamp: new Date().toISOString(),
    ...payload,
  });
}

export { initSocketServer, getIO, emitEmergencyEvent, emitProviderEvent };
