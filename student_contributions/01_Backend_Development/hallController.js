const Hall = require('../02_Database_Management/Hall');
const Show = require('../02_Database_Management/Show');
const { mallConfig, generateSeatLayout } = require('./mallConfig');
const AppError = require('./AppError');
const asyncHandler = require('./asyncHandler');

/**
 * GET /api/v1/halls
 * Returns the exact 3 cinema halls for this single mall along with upcoming shows.
 */
const getHalls = asyncHandler(async (req, res) => {
  const halls = await Hall.find().sort({ hallNumber: 1 }).lean();

  const upcomingShows = await Show.find({
    status: 'active',
    startDateTime: { $gte: new Date() }
  })
    .populate('movie', 'title language genre duration poster rating')
    .sort({ startDateTime: 1 })
    .lean();

  const hallsWithShows = halls.map((hall) => ({
    ...hall,
    upcomingShows: upcomingShows.filter((s) => String(s.hall) === String(hall._id))
  }));

  return res.status(200).json({
    success: true,
    message: 'Three cinema halls retrieved successfully',
    data: {
      mall: {
        name: mallConfig.mallName,
        address: mallConfig.mallAddress,
        mapsUrl: mallConfig.mallMapsUrl,
        totalHalls: halls.length
      },
      halls: hallsWithShows
    }
  });
});

/**
 * GET /api/v1/halls/:id
 */
const getHallById = asyncHandler(async (req, res, next) => {
  const hall = await Hall.findById(req.params.id);
  if (!hall) {
    return next(new AppError('Cinema hall not found.', 404));
  }

  return res.status(200).json({
    success: true,
    message: 'Hall retrieved successfully',
    data: { hall }
  });
});

/**
 * PUT /api/v1/halls/:id (Admin only)
 * Updates hall name, seating layout dimensions, premium configuration, or active status.
 * Never allows changing hallNumber or adding/removing halls.
 */
const updateHall = asyncHandler(async (req, res, next) => {
  const hall = await Hall.findById(req.params.id);
  if (!hall) {
    return next(new AppError('Cinema hall not found.', 404));
  }

  const { hallName, rows, seatsPerRow, premiumRows, premiumMultiplier, isActive } = req.body;

  if (hallName !== undefined) hall.hallName = hallName;
  if (isActive !== undefined) hall.isActive = Boolean(isActive);
  if (premiumMultiplier !== undefined) hall.premiumMultiplier = Number(premiumMultiplier);

  const newRows = rows !== undefined ? Number(rows) : hall.rows;
  const newSeatsPerRow = seatsPerRow !== undefined ? Number(seatsPerRow) : hall.seatsPerRow;
  const newPremiumRows = premiumRows !== undefined ? Number(premiumRows) : hall.premiumRows;

  if (
    rows !== undefined ||
    seatsPerRow !== undefined ||
    premiumRows !== undefined
  ) {
    hall.rows = newRows;
    hall.seatsPerRow = newSeatsPerRow;
    hall.premiumRows = Math.min(newPremiumRows, newRows);
    hall.totalSeats = newRows * newSeatsPerRow;
    hall.seatLayout = generateSeatLayout(newRows, newSeatsPerRow, hall.premiumRows);
  }

  await hall.save();

  return res.status(200).json({
    success: true,
    message: 'Hall configuration updated successfully',
    data: { hall }
  });
});

/**
 * Explicitly blocks any attempt to create a 4th hall or delete any of the 3 fixed halls.
 */
const forbidHallCreationOrDeletion = (req, res, next) => {
  return next(
    new AppError(
      'This single-mall system has exactly 3 fixed cinema halls. Creating additional halls or deleting existing halls is not permitted.',
      403
    )
  );
};

module.exports = {
  getHalls,
  getHallById,
  updateHall,
  forbidHallCreationOrDeletion
};
