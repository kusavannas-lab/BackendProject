const Payment = require('../02_Database_Management/Payment');
const { findBookingByIdentifier } = require('./bookingService');
const { processSimulatedPayment } = require('./paymentService');
const AppError = require('../01_Backend_Development/AppError');
const asyncHandler = require('../01_Backend_Development/asyncHandler');

/**
 * POST /api/v1/payments/:bookingId/process
 * Processes a simulated payment for a PENDING booking.
 */
const processPayment = asyncHandler(async (req, res) => {
  const { paymentMethod, simulateOutcome } = req.body;

  const result = await processSimulatedPayment({
    identifier: req.params.bookingId,
    userId: req.user._id,
    paymentMethod,
    simulateOutcome
  });

  if (!result.succeeded) {
    return res.status(402).json({
      success: false,
      message: 'Simulated payment failed. Selected seats have been released.',
      data: {
        booking: result.booking,
        payment: result.payment
      }
    });
  }

  return res.status(200).json({
    success: true,
    message: 'Simulated payment succeeded and booking confirmed',
    data: {
      booking: result.booking,
      payment: result.payment
    }
  });
});

/**
 * GET /api/v1/payments/:bookingId
 */
const getPaymentByBooking = asyncHandler(async (req, res, next) => {
  const booking = await findBookingByIdentifier(req.params.bookingId);
  if (!booking) {
    return next(new AppError('Booking not found.', 404));
  }

  if (req.user.role !== 'admin' && booking.user.toString() !== req.user._id.toString()) {
    return next(new AppError('Access denied. You can only view payments for your own bookings.', 403));
  }

  const payments = await Payment.find({ booking: booking._id }).sort({ paymentDate: -1 });

  return res.status(200).json({
    success: true,
    message: 'Payment details retrieved successfully',
    data: { payments }
  });
});

/**
 * GET /api/v1/admin/payments (Admin only)
 */
const getAllPaymentsAdmin = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filter = {};
  if (status && status !== 'ALL') {
    filter.paymentStatus = status.toUpperCase();
  }

  const payments = await Payment.find(filter)
    .populate('user', 'name email')
    .populate({
      path: 'booking',
      select: 'bookingId bookingStatus selectedSeats totalAmount',
      populate: { path: 'movie', select: 'title' }
    })
    .sort({ paymentDate: -1 })
    .limit(100);

  return res.status(200).json({
    success: true,
    message: 'Payment records retrieved successfully',
    data: { payments }
  });
});

module.exports = {
  processPayment,
  getPaymentByBooking,
  getAllPaymentsAdmin
};
