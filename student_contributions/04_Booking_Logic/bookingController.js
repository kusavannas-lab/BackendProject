const Booking = require('../02_Database_Management/Booking');
const Payment = require('../02_Database_Management/Payment');
const bookingService = require('./bookingService');
const AppError = require('../01_Backend_Development/AppError');
const asyncHandler = require('../01_Backend_Development/asyncHandler');

/**
 * POST /api/v1/bookings
 * Creates a PENDING booking and atomically reserves selected seats.
 */
const createBooking = asyncHandler(async (req, res) => {
  const { showId, selectedSeats } = req.body;

  const booking = await bookingService.createPendingBooking({
    userId: req.user._id,
    showId,
    seatNumbers: selectedSeats
  });

  return res.status(201).json({
    success: true,
    message: 'Booking created in PENDING state. Complete simulated payment to confirm.',
    data: { booking }
  });
});

/**
 * GET /api/v1/bookings/my-bookings
 */
const getMyBookings = asyncHandler(async (req, res) => {
  await bookingService.releaseExpiredReservations();

  const bookings = await Booking.find({ user: req.user._id })
    .populate('movie', 'title poster duration language genre rating')
    .populate('hall', 'hallNumber hallName')
    .populate('show', 'showDate startTime endTime ticketPrice startDateTime')
    .sort({ createdAt: -1 });

  return res.status(200).json({
    success: true,
    message: 'Booking history retrieved successfully',
    data: { bookings }
  });
});

/**
 * GET /api/v1/bookings/:id
 * Customers can only view their own booking; admins can view any booking.
 */
const getBookingById = asyncHandler(async (req, res, next) => {
  await bookingService.releaseExpiredReservations();

  const rawBooking = await bookingService.findBookingByIdentifier(req.params.id);
  if (!rawBooking) {
    return next(new AppError('Booking not found.', 404));
  }

  if (
    req.user.role !== 'admin' &&
    rawBooking.user.toString() !== req.user._id.toString()
  ) {
    return next(new AppError('Access denied. You cannot view another customer\'s booking.', 403));
  }

  const booking = await Booking.findById(rawBooking._id)
    .populate('user', 'name email phone')
    .populate('movie', 'title poster duration language genre rating')
    .populate('hall', 'hallNumber hallName')
    .populate('show', 'showDate startTime endTime ticketPrice startDateTime');

  const payment = await Payment.findOne({ booking: booking._id }).sort({ paymentDate: -1 });

  return res.status(200).json({
    success: true,
    message: 'Booking details retrieved successfully',
    data: { booking, payment }
  });
});

/**
 * PATCH /api/v1/bookings/:id/cancel
 */
const cancelBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.cancelBooking({
    identifier: req.params.id,
    userId: req.user._id,
    isAdmin: req.user.role === 'admin',
    reason: req.body.reason || 'Cancelled by customer'
  });

  return res.status(200).json({
    success: true,
    message: 'Booking cancelled and seats released successfully',
    data: { booking }
  });
});

/**
 * GET /api/v1/admin/bookings (Admin only)
 */
const getAllBookingsAdmin = asyncHandler(async (req, res) => {
  await bookingService.releaseExpiredReservations();

  const { status, search, page = 1, limit = 50 } = req.query;
  const filter = {};
  if (status && status !== 'ALL') {
    filter.bookingStatus = status.toUpperCase();
  }
  if (search) {
    filter.bookingId = { $regex: search.trim(), $options: 'i' };
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
  const skip = (pageNum - 1) * limitNum;

  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .populate('user', 'name email phone')
      .populate('movie', 'title language genre')
      .populate('hall', 'hallNumber hallName')
      .populate('show', 'showDate startTime endTime')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    Booking.countDocuments(filter)
  ]);

  return res.status(200).json({
    success: true,
    message: 'All bookings retrieved successfully',
    data: {
      bookings,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum)
      }
    }
  });
});

module.exports = {
  createBooking,
  getMyBookings,
  getBookingById,
  cancelBooking,
  getAllBookingsAdmin
};
