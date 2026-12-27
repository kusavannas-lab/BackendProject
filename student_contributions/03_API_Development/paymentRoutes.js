const express = require('express');
const { body } = require('express-validator');
const { processPayment, getPaymentByBooking } = require('../04_Booking_Logic/paymentController');
const { protect } = require('../05_Authentication_Security/authMiddleware');
const { validateRequest } = require('../05_Authentication_Security/validationMiddleware');

const router = express.Router();

router.use(protect);

router.post(
  '/:bookingId/process',
  [
    body('paymentMethod')
      .isIn(['SIMULATED_CARD', 'SIMULATED_UPI', 'SIMULATED_NETBANKING', 'SIMULATED_WALLET'])
      .withMessage('Invalid simulated paymentMethod'),
    body('simulateOutcome')
      .optional()
      .isIn(['SUCCESS', 'FAIL'])
      .withMessage('simulateOutcome must be SUCCESS or FAIL')
  ],
  validateRequest,
  processPayment
);

router.get('/:bookingId', getPaymentByBooking);

module.exports = router;
