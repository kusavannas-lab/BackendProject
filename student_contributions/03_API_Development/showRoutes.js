const express = require('express');
const { body } = require('express-validator');
const {
  getShows,
  getShowById,
  getShowSeats,
  createShow,
  updateShow,
  deleteShow
} = require('../01_Backend_Development/showController');
const { protect } = require('../05_Authentication_Security/authMiddleware');
const { requireAdmin } = require('../05_Authentication_Security/adminMiddleware');
const { validateRequest } = require('../05_Authentication_Security/validationMiddleware');

const router = express.Router();

router.get('/', getShows);
router.get('/:id/seats', getShowSeats);
router.get('/:id', getShowById);

router.post(
  '/',
  protect,
  requireAdmin,
  [
    body('movie').isMongoId().withMessage('Valid movie ID is required'),
    body('hall').isMongoId().withMessage('Valid hall ID is required'),
    body('showDate').isISO8601().withMessage('Valid showDate (YYYY-MM-DD) is required'),
    body('startTime').matches(/^([01]\d|2[0-3]):([0-5]\d)$/).withMessage('startTime must be in HH:MM 24-hour format'),
    body('endTime').optional().matches(/^([01]\d|2[0-3]):([0-5]\d)$/).withMessage('endTime must be in HH:MM 24-hour format'),
    body('ticketPrice').isFloat({ min: 1 }).withMessage('ticketPrice must be a positive number')
  ],
  validateRequest,
  createShow
);

router.put(
  '/:id',
  protect,
  requireAdmin,
  [
    body('movie').optional().isMongoId().withMessage('Valid movie ID is required'),
    body('hall').optional().isMongoId().withMessage('Valid hall ID is required'),
    body('showDate').optional().isISO8601().withMessage('Valid showDate is required'),
    body('startTime').optional().matches(/^([01]\d|2[0-3]):([0-5]\d)$/).withMessage('startTime must be HH:MM'),
    body('endTime').optional().matches(/^([01]\d|2[0-3]):([0-5]\d)$/).withMessage('endTime must be HH:MM'),
    body('ticketPrice').optional().isFloat({ min: 1 }).withMessage('ticketPrice must be positive'),
    body('status').optional().isIn(['active', 'cancelled', 'completed']).withMessage('Invalid show status')
  ],
  validateRequest,
  updateShow
);

router.delete('/:id', protect, requireAdmin, deleteShow);

module.exports = router;
