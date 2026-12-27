const mongoose = require('mongoose');

const showSchema = new mongoose.Schema(
  {
    movie: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Movie',
      required: [true, 'Movie reference is required']
    },
    hall: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hall',
      required: [true, 'Hall reference is required']
    },
    showDate: {
      type: Date,
      required: [true, 'Show date is required']
    },
    startTime: {
      type: String,
      required: [true, 'Start time (HH:MM) is required'],
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, 'Start time must be in 24-hour HH:MM format']
    },
    endTime: {
      type: String,
      required: [true, 'End time (HH:MM) is required'],
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, 'End time must be in 24-hour HH:MM format']
    },
    startDateTime: {
      type: Date,
      required: true
    },
    endDateTime: {
      type: Date,
      required: true
    },
    ticketPrice: {
      type: Number,
      required: [true, 'Ticket price is required'],
      min: [1, 'Ticket price must be positive']
    },
    status: {
      type: String,
      enum: ['active', 'cancelled', 'completed'],
      default: 'active'
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

showSchema.index({ hall: 1, showDate: 1, startDateTime: 1 });
showSchema.index({ movie: 1, status: 1, startDateTime: 1 });

module.exports = mongoose.model('Show', showSchema);
