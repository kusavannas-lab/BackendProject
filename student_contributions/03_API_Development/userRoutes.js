const express = require('express');
const { body } = require('express-validator');
const { getProfile, updateProfile, getUserBookings } = require('../05_Authentication_Security/userController');
const { protect } = require('../05_Authentication_Security/authMiddleware');
const { validateRequest } = require('../05_Authentication_Security/validationMiddleware');

const router = express.Router();

router.use(protect);

router.get('/profile', getProfile);

router.put(
  '/profile',
  [
    body('name').optional().trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2 to 80 characters'),
    body('phone').optional().trim().isLength({ min: 7, max: 20 }).withMessage('Phone must be 7 to 20 characters'),
    body('password').optional().isLength({ min: 6 }).withMessage('New password must be at least 6 characters')
  ],
  validateRequest,
  updateProfile
);

router.get('/bookings', getUserBookings);

module.exports = router;
