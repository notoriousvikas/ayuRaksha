import { User } from './user.model.js';
import { Session } from '../../security/session.model.js';
import {
  generateToken,
  signAccessToken,
  setAuthCookies,
  clearAuthCookies,
  rotateRefreshSession,
  revokeSession,
  revokeAllUserSessions,
} from '../../utils/generateToken.js';
import { logSecurityEvent } from '../../security/audit.service.js';
import { sha256Hex } from '../../security/encryption.service.js';
import { AppError, catchAsync } from '../../middleware/error.middleware.js';

const register = catchAsync(async (req, res) => {
  const {
    name,
    email,
    password,
    role = 'patient',
    age,
    bloodGroup,
    emergencyContacts,
    allergies,
    specialization,
    licenseNumber,
  } = req.body;

  if (!name || !email || !password) {
    throw new AppError('Name, email, and password are required.', 400);
  }

  if (String(password).length < 8) {
    throw new AppError('Password must be at least 8 characters long.', 400);
  }

  const normalizedEmail = email.toLowerCase().trim();
  const existingUser = await User.findOne({ email: normalizedEmail });

  if (existingUser) {
    throw new AppError('An account with this email already exists.', 409);
  }

  // Prevent unauthenticated admin self-registration in non-test environments
  const allowAdminSelfRegister =
    process.env.NODE_ENV === 'test' ||
    process.env.ALLOW_ADMIN_SELF_REGISTER === 'true';

  if (role === 'admin' && !allowAdminSelfRegister) {
    await logSecurityEvent({
      eventType: 'UNAUTHORIZED_ACCESS',
      actorRole: 'anonymous',
      resourceType: 'user_register',
      outcome: 'DENIED',
      req,
      metadata: { attemptedRole: 'admin', emailHash: sha256Hex(normalizedEmail) },
    });
    throw new AppError('Forbidden: Administrator accounts cannot be self-registered.', 403);
  }

  const allowedRoles = allowAdminSelfRegister
    ? ['patient', 'doctor', 'admin', 'provider', 'driver', 'paramedic']
    : ['patient', 'doctor', 'provider', 'paramedic'];
  const userRole = allowedRoles.includes(role) ? role : 'patient';
  const isDoctor = userRole === 'doctor';
  const isAdmin = userRole === 'admin';

  let parsedContacts = emergencyContacts;
  if (typeof emergencyContacts === 'string') {
    try {
      parsedContacts = JSON.parse(emergencyContacts);
    } catch {
      parsedContacts = [];
    }
  }

  let parsedAllergies = allergies;
  if (typeof allergies === 'string') {
    try {
      parsedAllergies = JSON.parse(allergies);
    } catch {
      parsedAllergies = [allergies];
    }
  }

  const user = await User.create({
    name,
    email: normalizedEmail,
    password,
    role: userRole,
    age,
    bloodGroup,
    emergencyContacts: Array.isArray(parsedContacts) ? parsedContacts : [],
    allergies: Array.isArray(parsedAllergies) ? parsedAllergies : [],
    specialization: isDoctor ? specialization : undefined,
    licenseNumber: isDoctor ? licenseNumber : undefined,
    isVerified: isAdmin,
    verificationStatus: isDoctor ? 'pending' : isAdmin ? 'verified' : 'none',
  });

  await logSecurityEvent({
    eventType: 'LOGIN_SUCCESS',
    actorId: user._id,
    actorRole: user.role,
    targetUserId: user._id,
    resourceType: 'user_session',
    outcome: 'SUCCESS',
    req,
    metadata: { action: 'register' },
  });

  return generateToken(res, user, 'Account created successfully.', 201, req);
});

const login = catchAsync(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new AppError('Email and password are required.', 400);
  }

  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail }).select(
    '+password +tokenVersion'
  );

  if (!user || !(await user.comparePassword(password))) {
    await logSecurityEvent({
      eventType: 'LOGIN_FAILURE',
      actorId: user?._id || null,
      actorRole: user?.role || 'anonymous',
      resourceType: 'user_session',
      outcome: 'FAILURE',
      req,
      metadata: { emailHash: sha256Hex(normalizedEmail) },
    });
    throw new AppError('Invalid email or password.', 401);
  }

  if (user.isActive === false) {
    await logSecurityEvent({
      eventType: 'LOGIN_FAILURE',
      actorId: user._id,
      actorRole: user.role,
      resourceType: 'user_session',
      outcome: 'DENIED',
      req,
      metadata: { reason: 'account_deactivated' },
    });
    throw new AppError(
      'This account has been deactivated. Contact your fleet administrator.',
      403
    );
  }

  await logSecurityEvent({
    eventType: 'LOGIN_SUCCESS',
    actorId: user._id,
    actorRole: user.role,
    targetUserId: user._id,
    resourceType: 'user_session',
    outcome: 'SUCCESS',
    req,
  });

  return generateToken(res, user, 'User logged in successfully.', 200, req);
});

const refreshToken = catchAsync(async (req, res) => {
  const rawRefresh = req.cookies?.refreshToken || req.body?.refreshToken;
  if (!rawRefresh) {
    throw new AppError('Refresh token is required.', 401);
  }

  const rotated = await rotateRefreshSession(rawRefresh, req);
  if (!rotated) {
    clearAuthCookies(res);
    throw new AppError('Invalid or expired refresh token.', 401);
  }

  if (rotated.reuseDetected) {
    clearAuthCookies(res);
    await logSecurityEvent({
      eventType: 'SESSION_REVOKED',
      actorId: rotated.userId,
      resourceType: 'user_session',
      outcome: 'DENIED',
      req,
      metadata: { reason: 'refresh_token_reuse_detected' },
    });
    throw new AppError('Refresh token reuse detected. All sessions revoked.', 401);
  }

  const user = await User.findById(rotated.userId).select('+tokenVersion');
  if (!user || user.isActive === false) {
    clearAuthCookies(res);
    throw new AppError('Account unavailable.', 401);
  }

  const accessToken = signAccessToken(user, rotated.sessionId);
  setAuthCookies(res, accessToken, rotated.refreshToken);

  await logSecurityEvent({
    eventType: 'TOKEN_REFRESH',
    actorId: user._id,
    actorRole: user.role,
    resourceType: 'user_session',
    resourceId: rotated.sessionId,
    outcome: 'SUCCESS',
    req,
  });

  res.status(200).json({
    success: true,
    token: accessToken,
    data: { token: accessToken },
  });
});

const logout = catchAsync(async (req, res) => {
  if (req.user?.sessionId) {
    await revokeSession(req.user.sessionId);
  }
  clearAuthCookies(res);

  await logSecurityEvent({
    eventType: 'LOGOUT',
    actorId: req.user?.userId || null,
    actorRole: req.user?.role || 'anonymous',
    resourceType: 'user_session',
    resourceId: req.user?.sessionId || null,
    outcome: 'SUCCESS',
    req,
  });

  res.status(200).json({ success: true, message: 'Logged out successfully.' });
});

const logoutAll = catchAsync(async (req, res) => {
  await User.findByIdAndUpdate(req.user.userId, { $inc: { tokenVersion: 1 } });
  await revokeAllUserSessions(req.user.userId);
  clearAuthCookies(res);

  await logSecurityEvent({
    eventType: 'SESSION_REVOKED',
    actorId: req.user.userId,
    actorRole: req.user.role,
    targetUserId: req.user.userId,
    resourceType: 'user_session',
    outcome: 'SUCCESS',
    req,
    metadata: { scope: 'all_sessions' },
  });

  res.status(200).json({ success: true, message: 'All sessions revoked.' });
});

const changePassword = catchAsync(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) {
    throw new AppError('currentPassword and newPassword are required.', 400);
  }
  if (String(newPassword).length < 8) {
    throw new AppError('New password must be at least 8 characters long.', 400);
  }

  const user = await User.findById(req.user.userId).select('+password');
  if (!user) throw new AppError('User not found.', 404);

  const valid = await user.comparePassword(currentPassword);
  if (!valid) {
    throw new AppError('Current password is incorrect.', 401);
  }

  user.password = newPassword;
  user.mustChangePassword = false;
  await user.save();
  // Revoke all other sessions while keeping the current session active
  await Session.updateMany(
    {
      userId: user._id,
      sessionId: { $ne: req.user?.sessionId || null },
      revokedAt: null,
    },
    { $set: { revokedAt: new Date() } }
  );

  await logSecurityEvent({
    eventType: 'PASSWORD_CHANGED',
    actorId: user._id,
    actorRole: user.role,
    targetUserId: user._id,
    resourceType: 'user_account',
    outcome: 'SUCCESS',
    req,
  });

  res.status(200).json({
    status: 'success',
    message: 'Password updated successfully.',
  });
});

const getMe = catchAsync(async (req, res) => {
  const user = await User.findById(req.user.userId);
  if (!user) throw new AppError('User not found.', 404);

  res.status(200).json({ status: 'success', data: user });
});

const listUsers = catchAsync(async (req, res) => {
  if (req.user.role === 'admin') {
    const users = await User.find().sort({ createdAt: -1 });
    return res.status(200).json({ status: 'success', results: users.length, data: users });
  }

  const user = await User.findById(req.user.userId);
  if (!user) throw new AppError('User not found.', 404);

  res.status(200).json({ status: 'success', data: [user] });
});

const getUser = catchAsync(async (req, res) => {
  const isSelf = req.params.id === req.user.userId;
  const isAdmin = req.user.role === 'admin';

  if (!isSelf && !isAdmin) {
    throw new AppError('Forbidden: Access denied.', 403);
  }

  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found.', 404);

  res.status(200).json({ status: 'success', data: user });
});

const updateUser = catchAsync(async (req, res) => {
  const isSelf = req.params.id === req.user.userId;
  const isAdmin = req.user.role === 'admin';

  if (!isSelf && !isAdmin) {
    throw new AppError('Forbidden: You can only update your own profile.', 403);
  }

  const targetUserId = req.params.id;

  const {
    name,
    age,
    bloodGroup,
    emergencyContacts,
    allergies,
    specialization,
    licenseNumber,
  } = req.body;

  const updateFields = {};
  if (name !== undefined) updateFields.name = name;
  if (age !== undefined) updateFields.age = age;
  if (bloodGroup !== undefined) updateFields.bloodGroup = bloodGroup;

  if (emergencyContacts !== undefined) {
    let parsedContacts = emergencyContacts;
    if (typeof emergencyContacts === 'string') {
      try {
        parsedContacts = JSON.parse(emergencyContacts);
      } catch {
        parsedContacts = [];
      }
    }
    updateFields.emergencyContacts = Array.isArray(parsedContacts)
      ? parsedContacts
      : [];
  }

  if (allergies !== undefined) {
    let parsedAllergies = allergies;
    if (typeof allergies === 'string') {
      try {
        parsedAllergies = JSON.parse(allergies);
      } catch {
        parsedAllergies = [allergies];
      }
    }
    updateFields.allergies = Array.isArray(parsedAllergies)
      ? parsedAllergies
      : [];
  }

  if (specialization !== undefined) updateFields.specialization = specialization;
  if (licenseNumber !== undefined) updateFields.licenseNumber = licenseNumber;
  if (req.body.isAvailableForBooking !== undefined) updateFields.isAvailableForBooking = Boolean(req.body.isAvailableForBooking);
  if (req.body.workingHours !== undefined) updateFields.workingHours = req.body.workingHours;
  if (req.body.workingDays !== undefined) updateFields.workingDays = req.body.workingDays;
  if (req.body.consultationFee !== undefined) updateFields.consultationFee = Number(req.body.consultationFee);
  if (req.body.hospitalOrClinic !== undefined) updateFields.hospitalOrClinic = req.body.hospitalOrClinic;
  if (req.body.bio !== undefined) updateFields.bio = req.body.bio;

  if (req.body.location !== undefined) {
    const loc = req.body.location;
    if (typeof loc === 'object' && loc !== null) {
      updateFields.location = {
        address: loc.address !== undefined ? String(loc.address).trim() : '',
        city: loc.city !== undefined ? String(loc.city).trim() : '',
        state: loc.state !== undefined ? String(loc.state).trim() : '',
        country: loc.country !== undefined ? String(loc.country).trim() : 'India',
        postalCode: loc.postalCode !== undefined ? String(loc.postalCode).trim() : '',
        latitude: typeof loc.latitude === 'number' ? loc.latitude : undefined,
        longitude: typeof loc.longitude === 'number' ? loc.longitude : undefined,
        accuracy: typeof loc.accuracy === 'number' ? loc.accuracy : undefined,
        isAllowed: Boolean(loc.isAllowed),
        updatedAt: new Date(),
      };
    }
  }

  const user = await User.findByIdAndUpdate(targetUserId, updateFields, {
    new: true,
    runValidators: true,
  });

  if (!user) throw new AppError('User not found.', 404);

  res.status(200).json({ status: 'success', data: user });
});

const deleteUser = catchAsync(async (req, res) => {
  const isSelf = req.params.id === req.user.userId;
  const isAdmin = req.user.role === 'admin';

  if (!isSelf && !isAdmin) {
    throw new AppError('Forbidden: Access denied.', 403);
  }

  const user = await User.findByIdAndDelete(req.params.id);
  if (!user) throw new AppError('User not found.', 404);

  res.status(204).end();
});

export {
  register,
  login,
  refreshToken,
  logout,
  logoutAll,
  changePassword,
  getMe,
  listUsers,
  getUser,
  updateUser,
  deleteUser,
};
