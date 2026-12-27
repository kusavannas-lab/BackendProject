const express = require('express');
const { body } = require('express-validator');
const {
  getHalls,
  getHallById,
  updateHall,
  forbidHallCreationOrDeletion
} = require('../01_Backend_Development/hallController');
const { protect } = require('../05_Authentication_Security/authMiddleware');
const { requireAdmin } = require('../05_Authentication_Security/adminMiddleware');
const { validateRequest } = require('../05_Authentication_Security/validationMiddleware');

const router = express.Router();

router.get('/', getHalls);
router.get('/:id', getHallById);

// Explicitly prevent creating a 4th hall or deleting any of the 3 fixed halls
router.post('/', protect, requireAdmin, forbidHallCreationOrDeletion);
router.delete('/:id', protect, requireAdmin, forbidHallCreationOrDeletion);

router.put(
  '/:id',
  protect,
  requireAdmin,
  [
    body('hallName').optional().trim().notEmpty().withMessage('Hall name cannot be empty'),
    body('rows').optional().isInt({ min: 1, max: 20 }).withMessage('Rows must be between 1 and 20'),
    body('seatsPerRow').optional().isInt({ min: 1, max: 26 }).withMessage('Seats per row must be between 1 and 26'),
    body('premiumRows').optional().isInt({ min: 0, max: 20 }).withMessage('Premium rows must be 0 or greater'),
    body('premiumMultiplier').optional().isFloat({ min: 1, max: 5 }).withMessage('Premium multiplier must be between 1 and 5'),
    body('isActive').optional().isBoolean().withMessage('isActive must be a boolean')
  ],
  validateRequest,
  updateHall
);

module.exports = router;
