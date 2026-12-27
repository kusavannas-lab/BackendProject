const mongoose = require('mongoose');

const movieSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Movie title is required'],
      trim: true,
      maxlength: [150, 'Title cannot exceed 150 characters']
    },
    description: {
      type: String,
      required: [true, 'Movie description is required'],
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters']
    },
    genre: {
      type: String,
      required: [true, 'Genre is required'],
      trim: true
    },
    language: {
      type: String,
      required: [true, 'Language is required'],
      trim: true
    },
    duration: {
      type: Number,
      required: [true, 'Duration in minutes is required'],
      min: [1, 'Duration must be at least 1 minute'],
      max: [600, 'Duration cannot exceed 600 minutes']
    },
    releaseDate: {
      type: Date,
      required: [true, 'Release date is required']
    },
    poster: {
      type: String,
      default: '/images/default-poster.svg'
    },
    cast: {
      type: [String],
      default: []
    },
    rating: {
      type: String,
      trim: true,
      default: 'UA'
    },
    status: {
      type: String,
      enum: ['now_showing', 'upcoming', 'inactive'],
      default: 'now_showing'
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

movieSchema.index({ title: 1 });
movieSchema.index({ genre: 1, language: 1, status: 1 });
movieSchema.index({ status: 1, releaseDate: -1 });

module.exports = mongoose.model('Movie', movieSchema);
