import { AppError } from '../middleware/error.middleware.js';
import { User } from '../modules/users/user.model.js';
import { logSecurityEvent } from './audit.service.js';

/**
 * Restrict route access by user role(s).
 */
const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }

    if (!roles.includes(req.user.role)) {
      logSecurityEvent({
        eventType: 'UNAUTHORIZED_ACCESS',
        actorId: req.user.userId,
        actorRole: req.user.role,
        resourceType: 'route',
        resourceId: req.originalUrl,
        outcome: 'DENIED',
        req,
        metadata: { requiredRoles: roles },
      });
      return next(
        new AppError('Forbidden: You do not have permission to perform this action.', 403)
      );
    }

    next();
  };
};

/**
 * Ensure a doctor account has been verified by an admin.
 */
const requireVerifiedDoctor = async (req, res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401));
  }

  if (req.user.role !== 'doctor') {
    return next(new AppError('Forbidden: Doctor access required.', 403));
  }

  try {
    const user = await User.findById(req.user.userId);
    if (!user) {
      return next(new AppError('User not found.', 404));
    }

    if (!user.isVerified || user.verificationStatus !== 'verified') {
      return next(
        new AppError(
          'Forbidden: Doctor account is pending verification by an administrator.',
          403
        )
      );
    }

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Explicitly block administrators from bypassing patient medical-record
 * authorization. Admins manage platform operations (verification, system health),
 * NEVER patient medical documents.
 */
const blockAdminMedicalBypass = (req, res, next) => {
  if (req.user?.role === 'admin') {
    logSecurityEvent({
      eventType: 'UNAUTHORIZED_ACCESS',
      actorId: req.user.userId,
      actorRole: 'admin',
      resourceType: 'medical_record',
      resourceId: req.params?.id || req.originalUrl,
      outcome: 'DENIED',
      req,
      metadata: { reason: 'Admin medical-record bypass is prohibited' },
    });
    return next(
      new AppError(
        'Forbidden: Administrators are not authorized to access or decrypt patient medical records.',
        403
      )
    );
  }
  next();
};

export {
  authorizeRoles,
  authorizeRoles as restrictTo,
  requireVerifiedDoctor,
  blockAdminMedicalBypass,
};
