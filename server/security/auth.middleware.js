import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { User } from '../modules/users/user.model.js';
import { Session } from './session.model.js';

/**
 * Verify JWT access token (from Authorization: Bearer header or HttpOnly cookie).
 * Enforces:
 * - HS256 algorithm allowlist
 * - User existence and isActive !== false
 * - tokenVersion match (immediate invalidation on password change / logout-all)
 * - Session revocation check (if sid is present in JWT)
 */
async function verifyAuth(req, res, next) {
  const authorization = req.headers.authorization;
  const bearerToken = authorization?.startsWith('Bearer ')
    ? authorization.slice(7).trim()
    : null;
  const cookieToken = req.cookies?.token || req.headers.cookie
    ?.split(';')
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith('token='))
    ?.slice('token='.length);
  const token = bearerToken || cookieToken;

  if (!token) {
    return res.status(401).json({ message: 'Authentication token required.' });
  }

  if (!process.env.JWT_SECRET) {
    return next(new Error('JWT_SECRET is not set in the environment.'));
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256'],
    });

    const user = await User.findById(payload.sub).select('isActive role tokenVersion').lean();
    if (!user) {
      return res.status(401).json({ message: 'Invalid or expired authentication token.' });
    }
    if (user.isActive === false) {
      return res.status(403).json({ message: 'This account has been deactivated.' });
    }
    if (
      payload.tv !== undefined &&
      user.tokenVersion !== undefined &&
      payload.tv !== user.tokenVersion
    ) {
      return res.status(401).json({ message: 'Session has been invalidated. Please log in again.' });
    }

    if (payload.sid) {
      const session = await Session.findOne({ sessionId: payload.sid }).select('revokedAt expiresAt').lean();
      if (session && (session.revokedAt || session.expiresAt < new Date())) {
        return res.status(401).json({ message: 'Session expired or revoked. Please log in again.' });
      }
    }

    req.user = {
      userId: payload.sub,
      role: user.role || payload.role,
      sessionId: payload.sid || null,
    };

    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired authentication token.' });
  }
}

/**
 * Login & registration brute-force protection.
 */
const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'test' ? 500 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'fail',
    message: 'Too many authentication attempts. Please try again later.',
  },
});

/**
 * General API rate limiter.
 */
const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: process.env.NODE_ENV === 'test' ? 1000 : 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'fail',
    message: 'Too many requests. Please slow down.',
  },
});

export { verifyAuth, authRateLimiter, apiRateLimiter };
