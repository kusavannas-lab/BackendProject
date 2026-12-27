const express = require('express');
const { body } = require('express-validator');
const {
  getMovies,
  getMovieById,
  createMovie,
  updateMovie,
  deleteMovie
} = require('../01_Backend_Development/movieController');
const { protect } = require('../05_Authentication_Security/authMiddleware');
const { requireAdmin } = require('../05_Authentication_Security/adminMiddleware');
const { uploadPoster } = require('../01_Backend_Development/uploadMiddleware');
const { validateRequest } = require('../05_Authentication_Security/validationMiddleware');

const router = express.Router();

router.get('/', getMovies);
router.get('/:id', getMovieById);

router.post(
  '/',
  protect,
  requireAdmin,
  uploadPoster.single('poster'),
  [
    body('title').trim().notEmpty().withMessage('Movie title is required'),
    body('description').trim().notEmpty().withMessage('Movie description is required'),
    body('genre').trim().notEmpty().withMessage('Genre is required'),
    body('language').trim().notEmpty().withMessage('Language is required'),
    body('duration').isInt({ min: 1, max: 600 }).withMessage('Duration must be a positive number of minutes'),
    body('releaseDate').isISO8601().withMessage('Valid releaseDate (YYYY-MM-DD) is required'),
    body('status').optional().isIn(['now_showing', 'upcoming', 'inactive']).withMessage('Invalid movie status')
  ],
  validateRequest,
  createMovie
);

router.put(
  '/:id',
  protect,
  requireAdmin,
  uploadPoster.single('poster'),
  [
    body('title').optional().trim().notEmpty().withMessage('Movie title cannot be empty'),
    body('duration').optional().isInt({ min: 1, max: 600 }).withMessage('Duration must be 1 to 600 minutes'),
    body('releaseDate').optional().isISO8601().withMessage('Valid releaseDate is required'),
    body('status').optional().isIn(['now_showing', 'upcoming', 'inactive']).withMessage('Invalid movie status')
  ],
  validateRequest,
  updateMovie
);

router.delete('/:id', protect, requireAdmin, deleteMovie);

module.exports = router;
