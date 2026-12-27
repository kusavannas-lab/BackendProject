const Show = require('../02_Database_Management/Show');
const Movie = require('../02_Database_Management/Movie');
const Hall = require('../02_Database_Management/Hall');
const Booking = require('../02_Database_Management/Booking');
const { getShowSeatsWithAvailability } = require('../04_Booking_Logic/bookingService');
const AppError = require('./AppError');
const asyncHandler = require('./asyncHandler');

/**
 * Builds UTC/local-consistent Date objects for show start and end times.
 */
function buildShowDateTimes(showDateStr, startTime, durationMinutes, explicitEndTime = null) {
  const baseDate = new Date(showDateStr);
  if (Number.isNaN(baseDate.getTime())) {
    throw new AppError('Invalid showDate format.', 400);
  }

  const normalizedDate = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate(),
    0, 0, 0, 0
  );

  const [startHour, startMin] = startTime.split(':').map(Number);
  const startDateTime = new Date(normalizedDate);
  startDateTime.setHours(startHour, startMin, 0, 0);

  let endDateTime;
  let computedEndTime;

  if (explicitEndTime) {
    const [endHour, endMin] = explicitEndTime.split(':').map(Number);
    endDateTime = new Date(normalizedDate);
    endDateTime.setHours(endHour, endMin, 0, 0);
    if (endDateTime <= startDateTime) {
      throw new AppError('Show end time must be after start time.', 400);
    }
    computedEndTime = explicitEndTime;
  } else {
    endDateTime = new Date(startDateTime.getTime() + durationMinutes * 60 * 1000);
    const eh = String(endDateTime.getHours()).padStart(2, '0');
    const em = String(endDateTime.getMinutes()).padStart(2, '0');
    computedEndTime = `${eh}:${em}`;
  }

  return {
    showDate: normalizedDate,
    startDateTime,
    endDateTime,
    endTime: computedEndTime
  };
}

/**
 * Checks whether another active show in the same hall overlaps the proposed window.
 */
async function checkHallOverlap(hallId, startDateTime, endDateTime, excludeShowId = null) {
  const query = {
    hall: hallId,
    status: 'active',
    startDateTime: { $lt: endDateTime },
    endDateTime: { $gt: startDateTime }
  };
  if (excludeShowId) {
    query._id = { $ne: excludeShowId };
  }
  return Show.findOne(query).populate('movie', 'title');
}

/**
 * GET /api/v1/shows
 */
const getShows = asyncHandler(async (req, res) => {
  const { movie, hall, date, status, upcoming } = req.query;
  const filter = {};

  if (movie) filter.movie = movie;
  if (hall) filter.hall = hall;
  if (status && status !== 'all') {
    filter.status = status;
  } else if (!status) {
    filter.status = 'active';
  }

  if (date) {
    const d = new Date(date);
    if (!Number.isNaN(d.getTime())) {
      const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
      const end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
      filter.showDate = { $gte: start, $lte: end };
    }
  }

  if (upcoming === 'true') {
    filter.startDateTime = { $gte: new Date() };
  }

  const shows = await Show.find(filter)
    .populate('movie', 'title duration language genre poster rating status')
    .populate('hall', 'hallNumber hallName totalSeats isActive')
    .sort({ startDateTime: 1 });

  return res.status(200).json({
    success: true,
    message: 'Shows retrieved successfully',
    data: { shows }
  });
});

/**
 * GET /api/v1/shows/:id
 */
const getShowById = asyncHandler(async (req, res, next) => {
  const show = await Show.findById(req.params.id)
    .populate('movie', 'title description duration language genre poster rating')
    .populate('hall', 'hallNumber hallName totalSeats rows seatsPerRow isActive');

  if (!show) {
    return next(new AppError('Show not found.', 404));
  }

  return res.status(200).json({
    success: true,
    message: 'Show retrieved successfully',
    data: { show }
  });
});

/**
 * GET /api/v1/shows/:id/seats
 */
const getShowSeats = asyncHandler(async (req, res) => {
  const data = await getShowSeatsWithAvailability(req.params.id);
  return res.status(200).json({
    success: true,
    message: 'Seat availability retrieved successfully',
    data
  });
});

/**
 * POST /api/v1/shows (Admin only)
 */
const createShow = asyncHandler(async (req, res, next) => {
  const { movie: movieId, hall: hallId, showDate, startTime, endTime, ticketPrice, status } = req.body;

  const [movie, hall] = await Promise.all([
    Movie.findById(movieId),
    Hall.findById(hallId)
  ]);

  if (!movie) {
    return next(new AppError('Referenced movie does not exist.', 404));
  }
  if (movie.status === 'inactive') {
    return next(new AppError('Cannot schedule a show for an inactive movie.', 400));
  }
  if (!hall) {
    return next(new AppError('Referenced cinema hall does not exist.', 404));
  }

  const timing = buildShowDateTimes(showDate, startTime, movie.duration, endTime);

  const overlapping = await checkHallOverlap(hall._id, timing.startDateTime, timing.endDateTime);
  if (overlapping) {
    return next(
      new AppError(
        `Schedule conflict in ${hall.hallName}: overlaps with "${overlapping.movie ? overlapping.movie.title : 'another show'}" (${overlapping.startTime} - ${overlapping.endTime}).`,
        409
      )
    );
  }

  const show = await Show.create({
    movie: movie._id,
    hall: hall._id,
    showDate: timing.showDate,
    startTime,
    endTime: timing.endTime,
    startDateTime: timing.startDateTime,
    endDateTime: timing.endDateTime,
    ticketPrice: Number(ticketPrice),
    status: status || 'active'
  });

  const populated = await Show.findById(show._id)
    .populate('movie', 'title duration language genre poster')
    .populate('hall', 'hallNumber hallName');

  return res.status(201).json({
    success: true,
    message: 'Show scheduled successfully',
    data: { show: populated }
  });
});

/**
 * PUT /api/v1/shows/:id (Admin only)
 */
const updateShow = asyncHandler(async (req, res, next) => {
  const show = await Show.findById(req.params.id);
  if (!show) {
    return next(new AppError('Show not found.', 404));
  }

  const targetMovieId = req.body.movie || show.movie;
  const targetHallId = req.body.hall || show.hall;
  const targetDate = req.body.showDate || show.showDate;
  const targetStartTime = req.body.startTime || show.startTime;
  const targetEndTime = req.body.endTime || null;

  const [movie, hall] = await Promise.all([
    Movie.findById(targetMovieId),
    Hall.findById(targetHallId)
  ]);

  if (!movie) return next(new AppError('Referenced movie does not exist.', 404));
  if (!hall) return next(new AppError('Referenced hall does not exist.', 404));

  const timing = buildShowDateTimes(
    targetDate,
    targetStartTime,
    movie.duration,
    targetEndTime || (req.body.startTime ? null : show.endTime)
  );

  const nextStatus = req.body.status || show.status;
  if (nextStatus === 'active') {
    const overlapping = await checkHallOverlap(hall._id, timing.startDateTime, timing.endDateTime, show._id);
    if (overlapping) {
      return next(
        new AppError(
          `Schedule conflict in ${hall.hallName}: overlaps with existing show (${overlapping.startTime} - ${overlapping.endTime}).`,
          409
        )
      );
    }
  }

  show.movie = movie._id;
  show.hall = hall._id;
  show.showDate = timing.showDate;
  show.startTime = targetStartTime;
  show.endTime = timing.endTime;
  show.startDateTime = timing.startDateTime;
  show.endDateTime = timing.endDateTime;
  if (req.body.ticketPrice !== undefined) show.ticketPrice = Number(req.body.ticketPrice);
  show.status = nextStatus;

  await show.save();

  const populated = await Show.findById(show._id)
    .populate('movie', 'title duration language genre poster')
    .populate('hall', 'hallNumber hallName');

  return res.status(200).json({
    success: true,
    message: 'Show updated successfully',
    data: { show: populated }
  });
});

/**
 * DELETE /api/v1/shows/:id (Admin only)
 */
const deleteShow = asyncHandler(async (req, res, next) => {
  const show = await Show.findById(req.params.id);
  if (!show) {
    return next(new AppError('Show not found.', 404));
  }

  const hasBookings = await Booking.exists({ show: show._id });
  if (hasBookings) {
    show.status = 'cancelled';
    await show.save();
    return res.status(200).json({
      success: true,
      message: 'Show has existing bookings and was marked as cancelled',
      data: { show }
    });
  }

  await Show.findByIdAndDelete(show._id);
  return res.status(200).json({
    success: true,
    message: 'Show deleted successfully',
    data: {}
  });
});

module.exports = {
  getShows,
  getShowById,
  getShowSeats,
  createShow,
  updateShow,
  deleteShow
};
