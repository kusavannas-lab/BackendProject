const Movie = require('../02_Database_Management/Movie');
const Show = require('../02_Database_Management/Show');
const Booking = require('../02_Database_Management/Booking');
const AppError = require('./AppError');
const asyncHandler = require('./asyncHandler');

function parseCastInput(castInput) {
  if (!castInput) return [];
  if (Array.isArray(castInput)) {
    return castInput.map((c) => String(c).trim()).filter(Boolean);
  }
  return String(castInput)
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean);
}

/**
 * GET /api/v1/movies
 * Supports search by title, filter by language/genre/status, and pagination.
 */
const getMovies = asyncHandler(async (req, res) => {
  const { search, language, genre, status, page = 1, limit = 20 } = req.query;

  const filter = {};
  if (search) {
    filter.title = { $regex: search.trim(), $options: 'i' };
  }
  if (language) {
    filter.language = { $regex: `^${language.trim()}$`, $options: 'i' };
  }
  if (genre) {
    filter.genre = { $regex: genre.trim(), $options: 'i' };
  }
  if (status && status !== 'all') {
    filter.status = status;
  } else if (!status) {
    filter.status = { $ne: 'inactive' };
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [movies, total] = await Promise.all([
    Movie.find(filter).sort({ releaseDate: -1, createdAt: -1 }).skip(skip).limit(limitNum),
    Movie.countDocuments(filter)
  ]);

  return res.status(200).json({
    success: true,
    message: 'Movies retrieved successfully',
    data: {
      movies,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum)
      }
    }
  });
});

/**
 * GET /api/v1/movies/:id
 * Returns movie details and its upcoming active shows across the 3 halls.
 */
const getMovieById = asyncHandler(async (req, res, next) => {
  const movie = await Movie.findById(req.params.id);
  if (!movie) {
    return next(new AppError('Movie not found.', 404));
  }

  const shows = await Show.find({
    movie: movie._id,
    status: 'active',
    startDateTime: { $gte: new Date() }
  })
    .populate('hall', 'hallNumber hallName totalSeats isActive')
    .sort({ startDateTime: 1 });

  return res.status(200).json({
    success: true,
    message: 'Movie details retrieved',
    data: {
      movie,
      shows
    }
  });
});

/**
 * POST /api/v1/movies (Admin only)
 */
const createMovie = asyncHandler(async (req, res) => {
  const { title, description, genre, language, duration, releaseDate, cast, rating, status, posterUrl } = req.body;

  const poster = req.file
    ? `/uploads/posters/${req.file.filename}`
    : (posterUrl || '/images/default-poster.svg');

  const movie = await Movie.create({
    title,
    description,
    genre,
    language,
    duration: Number(duration),
    releaseDate,
    cast: parseCastInput(cast),
    rating: rating || 'UA',
    status: status || 'now_showing',
    poster
  });

  return res.status(201).json({
    success: true,
    message: 'Movie created successfully',
    data: { movie }
  });
});

/**
 * PUT /api/v1/movies/:id (Admin only)
 */
const updateMovie = asyncHandler(async (req, res, next) => {
  const movie = await Movie.findById(req.params.id);
  if (!movie) {
    return next(new AppError('Movie not found.', 404));
  }

  const updatableFields = ['title', 'description', 'genre', 'language', 'duration', 'releaseDate', 'rating', 'status'];
  for (const field of updatableFields) {
    if (req.body[field] !== undefined) {
      movie[field] = field === 'duration' ? Number(req.body[field]) : req.body[field];
    }
  }

  if (req.body.cast !== undefined) {
    movie.cast = parseCastInput(req.body.cast);
  }

  if (req.file) {
    movie.poster = `/uploads/posters/${req.file.filename}`;
  } else if (req.body.posterUrl) {
    movie.poster = req.body.posterUrl;
  }

  await movie.save();

  return res.status(200).json({
    success: true,
    message: 'Movie updated successfully',
    data: { movie }
  });
});

/**
 * DELETE /api/v1/movies/:id (Admin only)
 * Deactivates the movie or deletes it if no bookings reference it and ?hard=true.
 */
const deleteMovie = asyncHandler(async (req, res, next) => {
  const movie = await Movie.findById(req.params.id);
  if (!movie) {
    return next(new AppError('Movie not found.', 404));
  }

  const hasBookings = await Booking.exists({ movie: movie._id });
  if (req.query.hard === 'true' && !hasBookings) {
    await Show.deleteMany({ movie: movie._id });
    await Movie.findByIdAndDelete(movie._id);
    return res.status(200).json({
      success: true,
      message: 'Movie permanently deleted',
      data: {}
    });
  }

  movie.status = 'inactive';
  await movie.save();

  return res.status(200).json({
    success: true,
    message: 'Movie deactivated successfully',
    data: { movie }
  });
});

module.exports = {
  getMovies,
  getMovieById,
  createMovie,
  updateMovie,
  deleteMovie
};
