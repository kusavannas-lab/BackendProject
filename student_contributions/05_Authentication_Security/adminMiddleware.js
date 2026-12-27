const AppError = require('../01_Backend_Development/AppError');

/**
 * Role-based authorization middleware restricting access to administrators only.
 * Must be placed after `protect` middleware.
 */
const requireAdmin = (req, res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401));
  }

  if (req.user.role !== 'admin') {
    return next(new AppError('Access denied. Administrator privileges required.', 403));
  }

  return next();
};

module.exports = { requireAdmin };
