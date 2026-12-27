const { Transform } = require('stream');
const User = require('../02_Database_Management/User');
const Movie = require('../02_Database_Management/Movie');
const Hall = require('../02_Database_Management/Hall');
const Show = require('../02_Database_Management/Show');
const Booking = require('../02_Database_Management/Booking');
const Payment = require('../02_Database_Management/Payment');

/**
 * Escapes a single CSV field cleanly according to RFC 4180.
 */
function csvEscape(value) {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Builds a MongoDB filter object from admin report query parameters.
 */
function buildBookingReportFilter({ status, date, fromDate, toDate } = {}) {
  const filter = {};

  if (status && status !== 'ALL') {
    filter.bookingStatus = status.toUpperCase();
  }

  if (date) {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);
    filter.createdAt = { $gte: start, $lte: end };
  } else if (fromDate || toDate) {
    filter.createdAt = {};
    if (fromDate) {
      const start = new Date(fromDate);
      start.setHours(0, 0, 0, 0);
      filter.createdAt.$gte = start;
    }
    if (toDate) {
      const end = new Date(toDate);
      end.setHours(23, 59, 59, 999);
      filter.createdAt.$lte = end;
    }
  }

  return filter;
}

/**
 * Aggregates statistics for the Admin Dashboard.
 */
async function getDashboardStats() {
  const [
    totalCustomers,
    totalMovies,
    totalHalls,
    totalShows,
    totalBookings,
    confirmedBookings,
    cancelledBookings,
    pendingBookings,
    failedBookings,
    revenueAgg,
    hallBreakdown,
    movieBreakdown
  ] = await Promise.all([
    User.countDocuments({ role: 'customer' }),
    Movie.countDocuments(),
    Hall.countDocuments(),
    Show.countDocuments(),
    Booking.countDocuments(),
    Booking.countDocuments({ bookingStatus: 'CONFIRMED' }),
    Booking.countDocuments({ bookingStatus: 'CANCELLED' }),
    Booking.countDocuments({ bookingStatus: 'PENDING' }),
    Booking.countDocuments({ bookingStatus: { $in: ['FAILED', 'EXPIRED'] } }),
    Payment.aggregate([
      { $match: { paymentStatus: 'SUCCESS' } },
      { $group: { _id: null, totalRevenue: { $sum: '$amount' } } }
    ]),
    Booking.aggregate([
      { $match: { bookingStatus: 'CONFIRMED' } },
      {
        $lookup: {
          from: 'halls',
          localField: 'hall',
          foreignField: '_id',
          as: 'hallInfo'
        }
      },
      { $unwind: '$hallInfo' },
      {
        $group: {
          _id: '$hallInfo.hallNumber',
          hallName: { $first: '$hallInfo.hallName' },
          bookingsCount: { $sum: 1 },
          ticketsCount: { $sum: { $size: '$selectedSeats' } },
          revenue: { $sum: '$totalAmount' }
        }
      },
      { $sort: { _id: 1 } }
    ]),
    Booking.aggregate([
      { $match: { bookingStatus: 'CONFIRMED' } },
      {
        $lookup: {
          from: 'movies',
          localField: 'movie',
          foreignField: '_id',
          as: 'movieInfo'
        }
      },
      { $unwind: '$movieInfo' },
      {
        $group: {
          _id: '$movieInfo._id',
          title: { $first: '$movieInfo.title' },
          bookingsCount: { $sum: 1 },
          ticketsCount: { $sum: { $size: '$selectedSeats' } },
          revenue: { $sum: '$totalAmount' }
        }
      },
      { $sort: { revenue: -1 } },
      { $limit: 6 }
    ])
  ]);

  const totalSimulatedRevenue = revenueAgg.length > 0 ? revenueAgg[0].totalRevenue : 0;

  return {
    totalCustomers,
    totalMovies,
    totalHalls,
    totalShows,
    totalBookings,
    confirmedBookings,
    cancelledBookings,
    pendingBookings,
    failedBookings,
    totalSimulatedRevenue,
    hallBreakdown,
    movieBreakdown
  };
}

/**
 * Generates report data (summary + rows) for the Admin Reports page.
 */
async function getBookingReport(queryParams) {
  const filter = buildBookingReportFilter(queryParams);
  const bookings = await Booking.find(filter)
    .populate('user', 'name email phone')
    .populate('movie', 'title language genre')
    .populate('hall', 'hallNumber hallName')
    .populate('show', 'showDate startTime endTime')
    .sort({ createdAt: -1 })
    .lean();

  const summary = bookings.reduce(
    (acc, b) => {
      acc.totalCount += 1;
      acc.totalSeats += (b.selectedSeats || []).length;
      if (b.bookingStatus === 'CONFIRMED') {
        acc.confirmedCount += 1;
        acc.confirmedRevenue += b.totalAmount || 0;
      } else if (b.bookingStatus === 'CANCELLED') {
        acc.cancelledCount += 1;
      }
      return acc;
    },
    {
      totalCount: 0,
      confirmedCount: 0,
      cancelledCount: 0,
      totalSeats: 0,
      confirmedRevenue: 0
    }
  );

  return { summary, bookings };
}

/**
 * Creates a Node.js Transform stream converting populated Booking documents
 * from a Mongoose cursor into RFC-4180 CSV lines efficiently without loading
 * the entire dataset into memory at once.
 */
function createCsvTransformStream() {
  let headerSent = false;

  return new Transform({
    objectMode: true,
    transform(booking, encoding, callback) {
      try {
        let chunk = '';
        if (!headerSent) {
          chunk += [
            'Booking ID',
            'Customer Name',
            'Customer Email',
            'Customer Phone',
            'Movie Title',
            'Hall',
            'Show Date',
            'Show Time',
            'Seats',
            'Seat Count',
            'Total Amount',
            'Booking Status',
            'Booked At'
          ].join(',') + '\r\n';
          headerSent = true;
        }

        const showDateStr = booking.show && booking.show.showDate
          ? new Date(booking.show.showDate).toISOString().split('T')[0]
          : '';
        const showTimeStr = booking.show ? `${booking.show.startTime} - ${booking.show.endTime}` : '';
        const createdAtStr = booking.createdAt ? new Date(booking.createdAt).toISOString() : '';

        const row = [
          booking.bookingId,
          booking.user ? booking.user.name : 'N/A',
          booking.user ? booking.user.email : 'N/A',
          booking.user ? booking.user.phone : 'N/A',
          booking.movie ? booking.movie.title : 'N/A',
          booking.hall ? booking.hall.hallName : 'N/A',
          showDateStr,
          showTimeStr,
          (booking.selectedSeats || []).join(' | '),
          (booking.selectedSeats || []).length,
          booking.totalAmount,
          booking.bookingStatus,
          createdAtStr
        ].map(csvEscape).join(',') + '\r\n';

        chunk += row;
        callback(null, chunk);
      } catch (err) {
        callback(err);
      }
    },
    flush(callback) {
      if (!headerSent) {
        this.push(
          'Booking ID,Customer Name,Customer Email,Customer Phone,Movie Title,Hall,Show Date,Show Time,Seats,Seat Count,Total Amount,Booking Status,Booked At\r\n'
        );
      }
      callback();
    }
  });
}

/**
 * Streams matching bookings as CSV directly into an Express HTTP response.
 */
function streamBookingsCsv(res, queryParams) {
  const filter = buildBookingReportFilter(queryParams);
  const cursor = Booking.find(filter)
    .populate('user', 'name email phone')
    .populate('movie', 'title')
    .populate('hall', 'hallName')
    .populate('show', 'showDate startTime endTime')
    .sort({ createdAt: -1 })
    .lean()
    .cursor();

  const csvTransform = createCsvTransformStream();

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="mallcine-bookings-report.csv"');

  cursor.on('error', (err) => {
    csvTransform.destroy(err);
  });

  csvTransform.on('error', () => {
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: 'Failed to stream CSV report.' });
    } else {
      res.end();
    }
  });

  cursor.pipe(csvTransform).pipe(res);
}

module.exports = {
  getDashboardStats,
  getBookingReport,
  streamBookingsCsv
};
