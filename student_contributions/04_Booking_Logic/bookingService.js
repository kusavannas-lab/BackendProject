const crypto = require('crypto');
const mongoose = require('mongoose');
const Booking = require('../02_Database_Management/Booking');
const Show = require('../02_Database_Management/Show');
const SeatReservation = require('../02_Database_Management/SeatReservation');
const Payment = require('../02_Database_Management/Payment');
const { mallConfig } = require('../01_Backend_Development/mallConfig');
const AppError = require('../01_Backend_Development/AppError');

/**
 * Generates a unique human-readable booking ID (e.g. MC-20261217-A1B2C3).
 */
function generateBookingId() {
  const now = new Date();
  const datePart = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0')
  ].join('');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `MC-${datePart}-${randomPart}`;
}

/**
 * Calculates backend ticket price for a seat based on show base price and seat category.
 */
function calculateSeatPrice(show, seatDef, hall) {
  if (seatDef.category === 'Premium') {
    const multiplier = hall.premiumMultiplier || 1.4;
    return Math.round(show.ticketPrice * multiplier);
  }
  return show.ticketPrice;
}

/**
 * Releases any expired PENDING bookings and their temporary seat reservations.
 */
async function releaseExpiredReservations(showId = null) {
  const now = new Date();
  const bookingQuery = {
    bookingStatus: 'PENDING',
    expiresAt: { $ne: null, $lte: now }
  };
  if (showId) {
    bookingQuery.show = showId;
  }

  const expiredBookings = await Booking.find(bookingQuery).select('_id');
  if (expiredBookings.length > 0) {
    const expiredIds = expiredBookings.map((b) => b._id);
    await Booking.updateMany(
      { _id: { $in: expiredIds }, bookingStatus: 'PENDING' },
      { $set: { bookingStatus: 'EXPIRED' } }
    );
    await SeatReservation.deleteMany({ booking: { $in: expiredIds } });
  }

  const reservationQuery = {
    status: 'PENDING',
    expiresAt: { $ne: null, $lte: now }
  };
  if (showId) {
    reservationQuery.show = showId;
  }
  await SeatReservation.deleteMany(reservationQuery);
}

/**
 * Retrieves full seat layout with real-time availability for a show.
 */
async function getShowSeatsWithAvailability(showId) {
  await releaseExpiredReservations(showId);

  const show = await Show.findById(showId)
    .populate('movie', 'title duration language genre poster rating status')
    .populate('hall');

  if (!show) {
    throw new AppError('Show not found.', 404);
  }

  const reservations = await SeatReservation.find({ show: show._id }).select('seatNumber status');
  const reservedMap = new Map();
  for (const resv of reservations) {
    reservedMap.set(resv.seatNumber, resv.status);
  }

  const seats = show.hall.seatLayout.map((seat) => {
    const reservationStatus = reservedMap.get(seat.seatNumber) || null;
    const isAvailable = reservationStatus === null;
    return {
      seatNumber: seat.seatNumber,
      rowNumber: seat.rowNumber,
      rowLabel: seat.rowLabel,
      seatInRow: seat.seatInRow,
      category: seat.category,
      priceCategory: seat.priceCategory,
      price: calculateSeatPrice(show, seat, show.hall),
      status: isAvailable ? 'available' : reservationStatus === 'CONFIRMED' ? 'booked' : 'held',
      isAvailable
    };
  });

  return {
    show: {
      _id: show._id,
      showDate: show.showDate,
      startTime: show.startTime,
      endTime: show.endTime,
      startDateTime: show.startDateTime,
      ticketPrice: show.ticketPrice,
      status: show.status,
      movie: show.movie,
      hall: {
        _id: show.hall._id,
        hallNumber: show.hall.hallNumber,
        hallName: show.hall.hallName,
        rows: show.hall.rows,
        seatsPerRow: show.hall.seatsPerRow,
        totalSeats: show.hall.totalSeats,
        premiumMultiplier: show.hall.premiumMultiplier,
        isActive: show.hall.isActive
      }
    },
    seats
  };
}

/**
 * Validates seat availability on the backend, computes total price,
 * creates a PENDING booking, and atomically locks seats via SeatReservation.
 */
async function createPendingBooking({ userId, showId, seatNumbers }) {
  await releaseExpiredReservations(showId);

  const uniqueSeats = [...new Set((seatNumbers || []).map((s) => String(s).trim().toUpperCase()))].filter(Boolean);
  if (uniqueSeats.length === 0) {
    throw new AppError('Please select at least one valid seat.', 400);
  }
  if (uniqueSeats.length > 10) {
    throw new AppError('You can book at most 10 seats in a single booking.', 400);
  }

  const show = await Show.findById(showId).populate('movie').populate('hall');
  if (!show) {
    throw new AppError('Show not found.', 404);
  }

  if (show.status !== 'active') {
    throw new AppError('This show is not active for booking.', 400);
  }

  if (!show.hall || !show.hall.isActive) {
    throw new AppError('The selected cinema hall is currently inactive.', 400);
  }

  if (!show.movie || show.movie.status === 'inactive') {
    throw new AppError('The selected movie is not currently available for booking.', 400);
  }

  if (new Date(show.startDateTime) <= new Date()) {
    throw new AppError('Booking is closed because this show has already started or passed.', 400);
  }

  // Validate every requested seat against the hall's configured layout
  const seatLayoutMap = new Map(show.hall.seatLayout.map((s) => [s.seatNumber.toUpperCase(), s]));
  const seatDetails = [];
  let totalAmount = 0;

  for (const seatCode of uniqueSeats) {
    const seatDef = seatLayoutMap.get(seatCode);
    if (!seatDef) {
      throw new AppError(`Seat ${seatCode} does not exist in ${show.hall.hallName}.`, 400);
    }
    const price = calculateSeatPrice(show, seatDef, show.hall);
    seatDetails.push({
      seatNumber: seatDef.seatNumber,
      category: seatDef.category,
      price
    });
    totalAmount += price;
  }

  const expiresAt = new Date(Date.now() + mallConfig.bookingExpiryMinutes * 60 * 1000);

  const booking = await Booking.create({
    bookingId: generateBookingId(),
    user: userId,
    movie: show.movie._id,
    hall: show.hall._id,
    show: show._id,
    selectedSeats: seatDetails.map((s) => s.seatNumber),
    seatDetails,
    totalAmount,
    bookingStatus: 'PENDING',
    expiresAt
  });

  // Atomically reserve seats using the unique index { show, seatNumber }
  const reservationDocs = seatDetails.map((s) => ({
    show: show._id,
    seatNumber: s.seatNumber,
    booking: booking._id,
    status: 'PENDING',
    expiresAt
  }));

  try {
    await SeatReservation.insertMany(reservationDocs, { ordered: true });
  } catch (err) {
    // Roll back pending booking and any partial reservations on conflict
    await SeatReservation.deleteMany({ booking: booking._id });
    await Booking.findByIdAndDelete(booking._id);

    if (err.code === 11000) {
      throw new AppError('One or more selected seats are already booked or reserved. Please choose different seats.', 409);
    }
    throw err;
  }

  return Booking.findById(booking._id)
    .populate('movie', 'title duration language genre poster rating')
    .populate('hall', 'hallNumber hallName')
    .populate('show', 'showDate startTime endTime ticketPrice startDateTime');
}

/**
 * Helper to find a booking by either MongoDB ObjectId or custom MC-... bookingId.
 */
async function findBookingByIdentifier(identifier) {
  if (mongoose.Types.ObjectId.isValid(identifier)) {
    const byId = await Booking.findById(identifier);
    if (byId) return byId;
  }
  return Booking.findOne({ bookingId: identifier });
}

/**
 * Cancels an eligible PENDING or CONFIRMED booking and releases its seats.
 */
async function cancelBooking({ identifier, userId, isAdmin = false, reason = 'Cancelled by user' }) {
  const booking = await findBookingByIdentifier(identifier);
  if (!booking) {
    throw new AppError('Booking not found.', 404);
  }

  if (!isAdmin && booking.user.toString() !== userId.toString()) {
    throw new AppError('Access denied. You can only cancel your own bookings.', 403);
  }

  if (booking.bookingStatus === 'CANCELLED') {
    throw new AppError('This booking is already cancelled.', 400);
  }

  if (['FAILED', 'EXPIRED'].includes(booking.bookingStatus)) {
    throw new AppError(`Cannot cancel a booking with status ${booking.bookingStatus}.`, 400);
  }

  const show = await Show.findById(booking.show);
  if (show && booking.bookingStatus === 'CONFIRMED' && !isAdmin) {
    const cutoffMs = 30 * 60 * 1000; // 30 minutes before show start
    if (new Date(show.startDateTime).getTime() - Date.now() < cutoffMs) {
      throw new AppError('Confirmed bookings cannot be cancelled within 30 minutes of show start time.', 400);
    }
  }

  booking.bookingStatus = 'CANCELLED';
  booking.cancelledAt = new Date();
  booking.cancellationReason = reason;
  booking.expiresAt = null;
  await booking.save();

  // Release reserved/booked seats immediately
  await SeatReservation.deleteMany({ booking: booking._id });

  // Mark any successful simulated payment as REFUNDED
  await Payment.updateMany(
    { booking: booking._id, paymentStatus: 'SUCCESS' },
    { $set: { paymentStatus: 'REFUNDED' } }
  );

  return Booking.findById(booking._id)
    .populate('movie', 'title poster duration language')
    .populate('hall', 'hallNumber hallName')
    .populate('show', 'showDate startTime endTime');
}

module.exports = {
  releaseExpiredReservations,
  getShowSeatsWithAvailability,
  createPendingBooking,
  findBookingByIdentifier,
  cancelBooking
};
