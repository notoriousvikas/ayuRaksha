import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { Session } from '../security/session.model.js';
import { sha256Hex } from '../security/encryption.service.js';

const ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
const REFRESH_TTL_DAYS = Number(process.env.REFRESH_TOKEN_TTL_DAYS || 7);

function signAccessToken(user, sessionId) {
  const { JWT_SECRET } = process.env;
  if (!JWT_SECRET) {
    throw new Error('JWT_SECRET is not set in the environment.');
  }

  return jwt.sign(
    {
      role: user.role,
      sid: sessionId,
      tv: user.tokenVersion ?? 0,
    },
    JWT_SECRET,
    {
      subject: user._id.toString(),
      expiresIn: ACCESS_EXPIRES_IN,
      algorithm: 'HS256',
      jwtid: crypto.randomUUID(),
    }
  );
}

function setAuthCookies(res, accessToken, refreshToken) {
  const isProd = process.env.NODE_ENV === 'production';

  res.cookie('token', accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'strict',
    maxAge: 15 * 60 * 1000, // 15 minutes
  });

  if (refreshToken) {
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'strict',
      path: '/api/users',
      maxAge: REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000,
    });
  }
}

function clearAuthCookies(res) {
  const isProd = process.env.NODE_ENV === 'production';
  res.clearCookie('token', {
    httpOnly: true,
    secure: isProd,
    sameSite: 'strict',
  });
  res.clearCookie('refreshToken', {
    httpOnly: true,
    secure: isProd,
    sameSite: 'strict',
    path: '/api/users',
  });
}

async function createSessionTokens(user, req = null) {
  const sessionId = crypto.randomUUID();
  const rawRefreshToken = `${sessionId}.${crypto.randomBytes(48).toString('hex')}`;
  const refreshTokenHash = sha256Hex(rawRefreshToken);
  const expiresAt = new Date(Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);

  await Session.create({
    userId: user._id,
    sessionId,
    refreshTokenHash,
    expiresAt,
    ipAddress: req?.ip || null,
    userAgent: req?.headers?.['user-agent']
      ? String(req.headers['user-agent']).slice(0, 256)
      : null,
  });

  const accessToken = signAccessToken(user, sessionId);
  return { accessToken, refreshToken: rawRefreshToken, sessionId };
}

async function generateToken(res, user, message, statusCode = 200, req = null) {
  const { accessToken, refreshToken } = await createSessionTokens(user, req);
  setAuthCookies(res, accessToken, refreshToken);

  return res.status(statusCode).json({
    success: true,
    token: accessToken,
    message,
    data: { user: user.toJSON(), token: accessToken },
  });
}

async function rotateRefreshSession(rawRefreshToken, req = null) {
  if (!rawRefreshToken || typeof rawRefreshToken !== 'string') {
    return null;
  }

  const refreshTokenHash = sha256Hex(rawRefreshToken);
  const existing = await Session.findOne({ refreshTokenHash });

  if (!existing) {
    return null;
  }

  // Reuse detection: if a revoked refresh token is presented, revoke all user sessions
  if (existing.revokedAt) {
    await Session.updateMany(
      { userId: existing.userId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    return { reuseDetected: true, userId: existing.userId };
  }

  if (existing.expiresAt < new Date()) {
    existing.revokedAt = new Date();
    await existing.save();
    return null;
  }

  const newSessionId = crypto.randomUUID();
  const newRawRefreshToken = `${newSessionId}.${crypto.randomBytes(48).toString('hex')}`;
  const newRefreshTokenHash = sha256Hex(newRawRefreshToken);
  const expiresAt = new Date(Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);

  existing.revokedAt = new Date();
  existing.replacedBySessionId = newSessionId;
  await existing.save();

  await Session.create({
    userId: existing.userId,
    sessionId: newSessionId,
    refreshTokenHash: newRefreshTokenHash,
    expiresAt,
    ipAddress: req?.ip || null,
    userAgent: req?.headers?.['user-agent']
      ? String(req.headers['user-agent']).slice(0, 256)
      : null,
  });

  return {
    userId: existing.userId,
    sessionId: newSessionId,
    refreshToken: newRawRefreshToken,
  };
}

async function revokeSession(sessionId) {
  if (!sessionId) return;
  await Session.updateOne(
    { sessionId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

async function revokeAllUserSessions(userId) {
  await Session.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

export {
  generateToken,
  signAccessToken,
  setAuthCookies,
  clearAuthCookies,
  createSessionTokens,
  rotateRefreshSession,
  revokeSession,
  revokeAllUserSessions,
};
