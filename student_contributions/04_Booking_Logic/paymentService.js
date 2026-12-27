const crypto = require('crypto');
const Booking = require('../02_Database_Management/Booking');
const Payment = require('../02_Database_Management/Payment');
const SeatReservation = require('../02_Database_Management/SeatReservation');
const { findBookingByIdentifier, releaseExpiredReservations } = require('./bookingService');
const AppError = require('../01_Backend_Development/AppError');

function generateTransactionId() {
  const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `SIM-TXN-${Date.now()}-${rand}`;
}

/**
 * Processes a SIMULATED payment for a PENDING booking.
 * Never collects or processes real payment card credentials.
 */
async function processSimulatedPayment({ identifier, userId, paymentMethod, simulateOutcome = 'SUCCESS' }) {
  await releaseExpiredReservations();

  const booking = await findBookingByIdentifier(identifier);
  if (!booking) {
    throw new AppError('Booking not found.', 404);
  }

  if (booking.user.toString() !== userId.toString()) {
    throw new AppError('Access denied. You can only pay for your own bookings.', 403);
  }

  if (booking.bookingStatus === 'CONFIRMED') {
    throw new AppError('This booking is already confirmed.', 409);
  }

  if (booking.bookingStatus === 'EXPIRED') {
    throw new AppError('Your seat reservation expired. Please create a new booking.', 400);
  }

  if (booking.bookingStatus !== 'PENDING') {
    throw new AppError(`Payment cannot be processed for a booking with status ${booking.bookingStatus}.`, 400);
  }

  if (booking.expiresAt && new Date(booking.expiresAt) <= new Date()) {
    booking.bookingStatus = 'EXPIRED';
    await booking.save();
    await SeatReservation.deleteMany({ booking: booking._id });
    throw new AppError('Your seat reservation expired. Please create a new booking.', 400);
  }

  const normalizedOutcome = String(simulateOutcome || 'SUCCESS').toUpperCase();
  const transactionId = generateTransactionId();

  if (normalizedOutcome === 'FAIL' || normalizedOutcome === 'FAILED') {
    const payment = await Payment.create({
      booking: booking._id,
      user: userId,
      amount: booking.totalAmount,
      paymentMethod,
      transactionId,
      paymentStatus: 'FAILED',
      isSimulated: true,
      failureReason: 'Simulated payment declined for testing'
    });

    booking.bookingStatus = 'FAILED';
    booking.expiresAt = null;
    await booking.save();

    // Release temporary seat locks immediately on failed payment
    await SeatReservation.deleteMany({ booking: booking._id });

    return {
      succeeded: false,
      booking,
      payment
    };
  }

  const payment = await Payment.create({
    booking: booking._id,
    user: userId,
    amount: booking.totalAmount,
    paymentMethod,
    transactionId,
    paymentStatus: 'SUCCESS',
    isSimulated: true
  });

  booking.bookingStatus = 'CONFIRMED';
  booking.expiresAt = null;
  await booking.save();

  await SeatReservation.updateMany(
    { booking: booking._id },
    { $set: { status: 'CONFIRMED', expiresAt: null } }
  );

  const populatedBooking = await Booking.findById(booking._id)
    .populate('movie', 'title duration language genre poster rating')
    .populate('hall', 'hallNumber hallName')
    .populate('show', 'showDate startTime endTime ticketPrice');

  return {
    succeeded: true,
    booking: populatedBooking,
    payment
  };
}

module.exports = {
  processSimulatedPayment
};
