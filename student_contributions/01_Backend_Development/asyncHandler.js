/**
 * Wraps async route handlers/controllers and forwards rejected promises
 * to Express's global error-handling middleware.
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
