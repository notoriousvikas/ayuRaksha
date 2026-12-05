import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { Emergency } from '../modules/emergency/models/emergency.model.js';
import { EmergencyProvider } from '../modules/providers/models/emergency-provider.model.js';
import { Driver } from '../modules/providers/models/driver.model.js';
import { Ambulance } from '../modules/providers/models/ambulance.model.js';
import { User } from '../modules/users/user.model.js';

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
  io.use(async (socket, next) => {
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

        // Verify user account is still active
        const userDoc = await User.findById(payload.sub).select('isActive role').lean();
        if (!userDoc || userDoc.isActive === false) {
          return next(new Error('Account is deactivated or not found'));
        }

        socket.data.user = {
          userId: payload.sub,
          role: userDoc.role || payload.role,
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

    // Dedicated authenticated Driver room (never trusts client-supplied driverId/providerId)
    socket.on('driver:join', async (_payload, ack) => {
      try {
        const user = socket.data.user;
        if (!user || user.role !== 'driver') {
          if (typeof ack === 'function') ack({ ok: false, error: 'Driver role required' });
          return;
        }
        const driver = await Driver.findOne({ userId: user.userId, isActive: true }).lean();
        if (!driver) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Active driver profile not found' });
          return;
        }
        socket.data.driverId = driver._id.toString();
        socket.data.driverProviderId = driver.providerId.toString();
        await socket.join(`driver:${driver._id.toString()}`);

        emitProviderEvent(driver.providerId, 'fleet:driver_connected', {
          driverId: driver._id,
          driverName: driver.name,
          ambulanceId: driver.assignedAmbulanceId,
          dutyStatus: driver.dutyStatus,
        });

        if (typeof ack === 'function') {
          ack({ ok: true, room: `driver:${driver._id.toString()}` });
        }
      } catch {
        if (typeof ack === 'function') ack({ ok: false, error: 'Unable to join driver room' });
      }
    });

    // Live GPS update over Socket.IO from authenticated on-duty driver
    socket.on('driver:location_update', async (payload = {}, ack) => {
      try {
        const user = socket.data.user;
        if (!user || user.role !== 'driver') {
          if (typeof ack === 'function') ack({ ok: false, error: 'Forbidden: Driver authentication required' });
          return;
        }

        const driver = await Driver.findOne({ userId: user.userId, isActive: true });
        if (!driver) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Active driver profile not found' });
          return;
        }

        if (driver.dutyStatus === 'OFF_DUTY' || !driver.locationSharingEnabled) {
          if (typeof ack === 'function') {
            ack({ ok: false, error: 'Location sharing disabled while off duty' });
          }
          return;
        }

        if (!driver.assignedAmbulanceId) {
          if (typeof ack === 'function') ack({ ok: false, error: 'No ambulance assigned to driver' });
          return;
        }

        const ambulance = await Ambulance.findOne({
          _id: driver.assignedAmbulanceId,
          providerId: driver.providerId,
          assignedDriverId: driver._id,
        });
        if (!ambulance) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Assigned ambulance authorization failed' });
          return;
        }

        const lat = Number(payload.latitude);
        const lng = Number(payload.longitude);
        const coordinates =
          Array.isArray(payload.coordinates) && payload.coordinates.length === 2
            ? payload.coordinates
            : [lng, lat];

        const { recordAmbulanceGpsUpdate } = await import(
          '../modules/providers/services/fleet.service.js'
        );

        const result = await recordAmbulanceGpsUpdate({
          ambulance,
          driver,
          coordinates,
          accuracy: payload.accuracy != null ? Number(payload.accuracy) : null,
          speed: payload.speed != null ? Number(payload.speed) : null,
          heading: payload.heading != null ? Number(payload.heading) : null,
          timestamp: payload.timestamp || new Date().toISOString(),
        });

        if (typeof ack === 'function') ack({ ok: true, data: result });
      } catch (err) {
        if (typeof ack === 'function') {
          ack({ ok: false, error: err?.message || 'Failed to process GPS update' });
        }
      }
    });

    // Handle driver disconnect gracefully without faking or erasing last known location
    socket.on('disconnect', () => {
      if (socket.data.driverId && socket.data.driverProviderId) {
        emitProviderEvent(socket.data.driverProviderId, 'fleet:driver_disconnected', {
          driverId: socket.data.driverId,
          disconnectedAt: new Date().toISOString(),
        });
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

function emitDriverEvent(driverId, eventName, payload) {
  if (!ioInstance || !driverId) return;
  ioInstance.to(`driver:${driverId.toString()}`).emit(eventName, {
    timestamp: new Date().toISOString(),
    ...payload,
  });
}

export {
  initSocketServer,
  getIO,
  emitEmergencyEvent,
  emitProviderEvent,
  emitDriverEvent,
};
