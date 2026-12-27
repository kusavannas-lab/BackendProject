const express = require('express');
const { getDashboard, getReports, exportReportsCsv } = require('../01_Backend_Development/reportController');
const { getAllBookingsAdmin } = require('../04_Booking_Logic/bookingController');
const { getAllCustomersAdmin } = require('../05_Authentication_Security/userController');
const { getAllPaymentsAdmin } = require('../04_Booking_Logic/paymentController');
const { protect } = require('../05_Authentication_Security/authMiddleware');
const { requireAdmin } = require('../05_Authentication_Security/adminMiddleware');

const router = express.Router();

// All admin routes require valid JWT + admin role
router.use(protect, requireAdmin);

router.get('/dashboard', getDashboard);
router.get('/bookings', getAllBookingsAdmin);
router.get('/customers', getAllCustomersAdmin);
router.get('/payments', getAllPaymentsAdmin);
router.get('/reports', getReports);
router.get('/reports/export', exportReportsCsv);

module.exports = router;
