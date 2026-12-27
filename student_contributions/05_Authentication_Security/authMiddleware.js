const jwt = require('jsonwebtoken');
const User = require('../02_Database_Management/User');
const AppError = require('../01_Backend_Development/AppError');
const asyncHandler = require('../01_Backend_Development/asyncHandler');

/**
 * Verifies the Bearer JWT token in the Authorization header and attaches
 * the authenticated user record (without password) to req.user.
 */
const protect = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError('Authentication required. Please provide a valid Bearer token.', 401));
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    return next(new AppError('Authentication token is missing.', 401));
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    return next(new AppError('Invalid or expired authentication token.', 401));
  }

  const user = await User.findById(decoded.id).select('-password');
  if (!user) {
    return next(new AppError('The user belonging to this token no longer exists.', 401));
  }

  req.user = user;
  return next();
});

module.exports = { protect };
