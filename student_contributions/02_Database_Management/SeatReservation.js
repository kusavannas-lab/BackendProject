const mongoose = require('mongoose');

/**
 * Show-specific seat reservation lock collection.
 * The unique compound index on { show, seatNumber } guarantees at the database level
 * that two customers can never reserve or book the same seat for the same show.
 */
const seatReservationSchema = new mongoose.Schema(
  {
    show: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Show',
      required: true
    },
    seatNumber: {
      type: String,
      required: true,
      trim: true
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true
    },
    status: {
      type: String,
      enum: ['PENDING', 'CONFIRMED'],
      default: 'PENDING'
    },
    expiresAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

seatReservationSchema.index({ show: 1, seatNumber: 1 }, { unique: true });
seatReservationSchema.index({ booking: 1 });
seatReservationSchema.index({ status: 1, expiresAt: 1 });

module.exports = mongoose.model('SeatReservation', seatReservationSchema);
