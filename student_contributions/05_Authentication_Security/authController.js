const jwt = require('jsonwebtoken');
const User = require('../02_Database_Management/User');
const AppError = require('../01_Backend_Development/AppError');
const asyncHandler = require('../01_Backend_Development/asyncHandler');

function signToken(user) {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
  );
}

function sanitizeUser(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    createdAt: user.createdAt
  };
}

/**
 * POST /api/v1/auth/register
 * Registers a new customer account. Public admin registration is disabled.
 */
const register = asyncHandler(async (req, res, next) => {
  const { name, email, phone, password } = req.body;

  const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
  if (existingUser) {
    return next(new AppError('An account with this email already exists.', 409));
  }

  const user = await User.create({
    name,
    email,
    phone,
    password,
    role: 'customer'
  });

  const token = signToken(user);

  return res.status(201).json({
    success: true,
    message: 'Customer registered successfully',
    data: {
      token,
      user: sanitizeUser(user)
    }
  });
});

/**
 * POST /api/v1/auth/login
 * Authenticates customer or administrator using email and password.
 */
const login = asyncHandler(async (req, res, next) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
  if (!user) {
    return next(new AppError('Invalid email or password.', 401));
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    return next(new AppError('Invalid email or password.', 401));
  }

  const token = signToken(user);

  return res.status(200).json({
    success: true,
    message: 'Login successful',
    data: {
      token,
      user: sanitizeUser(user)
    }
  });
});

/**
 * GET /api/v1/auth/me
 * Returns the currently authenticated user.
 */
const getMe = asyncHandler(async (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'Authenticated user retrieved',
    data: {
      user: req.user
    }
  });
});

module.exports = {
  register,
  login,
  getMe
};
