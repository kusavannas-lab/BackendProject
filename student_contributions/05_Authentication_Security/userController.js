const User = require('../02_Database_Management/User');
const Booking = require('../02_Database_Management/Booking');
const { releaseExpiredReservations } = require('../04_Booking_Logic/bookingService');
const AppError = require('../01_Backend_Development/AppError');
const asyncHandler = require('../01_Backend_Development/asyncHandler');

/**
 * GET /api/v1/users/profile
 */
const getProfile = asyncHandler(async (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'User profile retrieved',
    data: { user: req.user }
  });
});

/**
 * PUT /api/v1/users/profile
 */
const updateProfile = asyncHandler(async (req, res, next) => {
  const { name, phone, password } = req.body;

  const user = await User.findById(req.user._id).select('+password');
  if (!user) {
    return next(new AppError('User not found.', 404));
  }

  if (name) user.name = name;
  if (phone) user.phone = phone;
  if (password) user.password = password;

  await user.save();

  return res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    data: {
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        createdAt: user.createdAt
      }
    }
  });
});

/**
 * GET /api/v1/users/bookings
 */
const getUserBookings = asyncHandler(async (req, res) => {
  await releaseExpiredReservations();

  const bookings = await Booking.find({ user: req.user._id })
    .populate('movie', 'title poster duration language genre rating')
    .populate('hall', 'hallNumber hallName')
    .populate('show', 'showDate startTime endTime ticketPrice startDateTime')
    .sort({ createdAt: -1 });

  return res.status(200).json({
    success: true,
    message: 'Customer bookings retrieved',
    data: { bookings }
  });
});

/**
 * GET /api/v1/admin/customers (Admin only)
 */
const getAllCustomersAdmin = asyncHandler(async (req, res) => {
  const customers = await User.find({ role: 'customer' })
    .select('-password')
    .sort({ createdAt: -1 })
    .lean();

  const bookingStats = await Booking.aggregate([
    {
      $group: {
        _id: '$user',
        totalBookings: { $sum: 1 },
        confirmedBookings: {
          $sum: { $cond: [{ $eq: ['$bookingStatus', 'CONFIRMED'] }, 1, 0] }
        },
        totalSpent: {
          $sum: { $cond: [{ $eq: ['$bookingStatus', 'CONFIRMED'] }, '$totalAmount', 0] }
        }
      }
    }
  ]);

  const statsMap = new Map(bookingStats.map((s) => [String(s._id), s]));

  const enriched = customers.map((c) => {
    const stat = statsMap.get(String(c._id)) || {
      totalBookings: 0,
      confirmedBookings: 0,
      totalSpent: 0
    };
    return {
      ...c,
      totalBookings: stat.totalBookings,
      confirmedBookings: stat.confirmedBookings,
      totalSpent: stat.totalSpent
    };
  });

  return res.status(200).json({
    success: true,
    message: 'Customers retrieved successfully',
    data: { customers: enriched }
  });
});

module.exports = {
  getProfile,
  updateProfile,
  getUserBookings,
  getAllCustomersAdmin
};
