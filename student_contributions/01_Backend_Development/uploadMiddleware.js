const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const AppError = require('./AppError');

const uploadDir = process.env.VERCEL
  ? path.join('/tmp', 'uploads', 'posters')
  : path.join(__dirname, '..', '..', 'uploads', 'posters');
fs.mkdirSync(uploadDir, { recursive: true });

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeRandom = crypto.randomBytes(8).toString('hex');
    cb(null, `poster-${Date.now()}-${safeRandom}${ext}`);
  }
});

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
    return cb(new AppError('Invalid file format. Only JPG, JPEG, PNG, and WEBP images are allowed.', 400), false);
  }
  return cb(null, true);
};

const uploadPoster = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 3 * 1024 * 1024 // 3 MB limit
  }
});

module.exports = {
  uploadPoster,
  uploadDir
};
