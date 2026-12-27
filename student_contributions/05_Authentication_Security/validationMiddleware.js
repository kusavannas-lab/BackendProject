const { validationResult } = require('express-validator');

/**
 * Collects express-validator validation errors and returns a consistent
 * 400 Bad Request JSON response if any rule failed.
 */
const validateRequest = (req, res, next) => {
  const errors = validationResult(req);
  if (errors.isEmpty()) {
    return next();
  }

  const formatted = errors.array().map((err) => ({
    field: err.path,
    message: err.msg
  }));

  return res.status(400).json({
    success: false,
    message: formatted[0].message,
    errors: formatted
  });
};

module.exports = { validateRequest };
