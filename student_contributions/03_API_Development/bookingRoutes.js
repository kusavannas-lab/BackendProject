const express = require('express');
const { body } = require('express-validator');
const {
  createBooking,
  getMyBookings,
  getBookingById,
  cancelBooking
} = require('../04_Booking_Logic/bookingController');
const { protect } = require('../05_Authentication_Security/authMiddleware');
const { validateRequest } = require('../05_Authentication_Security/validationMiddleware');

const router = express.Router();

router.use(protect);

router.post(
  '/',
  [
    body('showId').isMongoId().withMessage('Valid showId is required'),
    body('selectedSeats')
      .isArray({ min: 1, max: 10 })
      .withMessage('selectedSeats must be an array of 1 to 10 seats')
  ],
  validateRequest,
  createBooking
);

router.get('/my-bookings', getMyBookings);
router.get('/:id', getBookingById);
router.patch('/:id/cancel', cancelBooking);

module.exports = router;
