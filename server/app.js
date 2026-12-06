import 'dotenv/config';

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import userRoutes from './modules/users/user.routes.js';
import recordRoutes from './modules/records/record.routes.js';
import prescriptionRoutes from './modules/prescriptions/prescription.routes.js';
import timelineEventRoutes from './modules/timeline-events/timeline-event.routes.js';
import emergencyRoutes from './modules/emergency/emergency.routes.js';
import emergencyContactRoutes from './modules/emergency/emergency-contact.routes.js';
import providerRoutes from './modules/providers/provider.routes.js';
import driverRoutes from './modules/drivers/driver.routes.js';
import appointmentRoutes from './modules/appointments/appointment.routes.js';
import consultationRoutes from './modules/consultations/consultation.routes.js';
import adminRoutes from './modules/admin/admin.routes.js';
import aiRoutes from './modules/ai/ai.routes.js';
import chatRoutes from './modules/chat/chat.routes.js';
import hotspotRoutes from './modules/hotspot/hotspot.routes.js';
import securityRoutes from './security/security.routes.js';
import consentRoutes from './modules/consent/consent.routes.js';
import auditRoutes from './modules/audit/audit.routes.js';
import { apiRateLimiter } from './security/auth.middleware.js';
import { errorHandler } from './middleware/error.middleware.js';

const app = express();

// Trust first reverse-proxy hop (Render, Railway, Fly, Nginx, Cloudflare) so
// express-rate-limit and req.ip resolve client IPs accurately.
app.set('trust proxy', 1);

// Set FRONTEND_URL / CLIENT_URL on the backend deployment to the frontend origin(s).
// Multiple comma-separated origins can be used for production and preview deployments.
const allowedOrigins = Array.from(
  new Set(
    [process.env.FRONTEND_URL, process.env.CLIENT_URL]
      .filter(Boolean)
      .flatMap((value) => value.split(','))
      .map((origin) => origin.trim())
      .filter(Boolean)
  )
);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  })
);
app.use(cookieParser());

app.use(cors({
  origin(origin, callback) {
    // Requests without an Origin header (health checks, mobile apps, server-to-server) are allowed.
    if (!origin) {
      return callback(null, true);
    }
    if (allowedOrigins.includes(origin) || (process.env.NODE_ENV !== 'production' && allowedOrigins.length === 0)) {
      return callback(null, true);
    }
    const err = new Error('Origin is not allowed by CORS');
    err.statusCode = 403;
    return callback(err);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Origin', 'X-Requested-With', 'Content-Type', 'Accept', 'Authorization', 'Idempotency-Key'],
  exposedHeaders: ['X-Wrapped-Key', 'X-Original-Mime-Type', 'X-Ciphertext-Sha256'],
}));

app.use('/api', apiRateLimiter);
app.use(express.json({ strict: false, limit: '2mb' }));
// Gracefully recover if client sends empty or non-object JSON body
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    req.body = {};
    return next();
  }
  next(err);
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    phase: 4,
    service: 'ayuraksha-server',
    db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    uptime: Math.floor(process.uptime()),
  });
});

// Note: Public static `/uploads` serving has been removed for privacy-first security.
// Encrypted medical documents are served exclusively via authenticated `/api/records/:id/download`.

app.use('/api/users', userRoutes);
app.use('/api/records', recordRoutes);
app.use('/api/prescriptions', prescriptionRoutes);
app.use('/api/timeline-events', timelineEventRoutes);
app.use('/api/emergency', emergencyRoutes);
app.use('/api/emergency-contacts', emergencyContactRoutes);
app.use('/api/providers', providerRoutes);
app.use('/api/driver', driverRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/consultations', consultationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/jagruti', hotspotRoutes);
app.use('/api/security', securityRoutes);
app.use('/api/consent', consentRoutes);
app.use('/api/audit', auditRoutes);
// Direct shortcut so scanned physical QR codes can hit /emergency/:token
app.use('/emergency', emergencyRoutes);

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found.' });
});

app.use(errorHandler);

export { allowedOrigins };
export default app;
