const Hall = require('../02_Database_Management/Hall');
const { mallConfig } = require('./mallConfig');
const reportService = require('./reportService');
const asyncHandler = require('./asyncHandler');

/**
 * GET /api/v1/mall
 * Public endpoint exposing configured mall name, address, and the 3 halls summary.
 */
const getMallInfo = asyncHandler(async (req, res) => {
  const halls = await Hall.find().select('hallNumber hallName totalSeats rows seatsPerRow isActive').sort({ hallNumber: 1 });
  return res.status(200).json({
    success: true,
    message: 'Mall configuration retrieved',
    data: {
      mallName: mallConfig.mallName,
      mallAddress: mallConfig.mallAddress,
      mallMapsUrl: mallConfig.mallMapsUrl,
      totalHalls: halls.length,
      halls
    }
  });
});

/**
 * GET /api/v1/admin/dashboard (Admin only)
 */
const getDashboard = asyncHandler(async (req, res) => {
  const stats = await reportService.getDashboardStats();
  return res.status(200).json({
    success: true,
    message: 'Admin dashboard statistics retrieved',
    data: stats
  });
});

/**
 * GET /api/v1/admin/reports (Admin only)
 */
const getReports = asyncHandler(async (req, res) => {
  const report = await reportService.getBookingReport(req.query);
  return res.status(200).json({
    success: true,
    message: 'Booking report generated successfully',
    data: report
  });
});

/**
 * GET /api/v1/admin/reports/export (Admin only)
 * Streams CSV report directly to HTTP response using Node.js Streams.
 */
const exportReportsCsv = (req, res) => {
  reportService.streamBookingsCsv(res, req.query);
};

module.exports = {
  getMallInfo,
  getDashboard,
  getReports,
  exportReportsCsv
};
