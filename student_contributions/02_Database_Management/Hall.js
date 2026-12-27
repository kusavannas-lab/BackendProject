const mongoose = require('mongoose');

const seatSchema = new mongoose.Schema(
  {
    seatNumber: {
      type: String,
      required: true,
      trim: true
    },
    rowNumber: {
      type: Number,
      required: true,
      min: 1
    },
    rowLabel: {
      type: String,
      required: true
    },
    seatInRow: {
      type: Number,
      required: true,
      min: 1
    },
    category: {
      type: String,
      enum: ['Regular', 'Premium'],
      default: 'Regular'
    },
    priceCategory: {
      type: String,
      enum: ['Regular', 'Premium'],
      default: 'Regular'
    }
  },
  { _id: false }
);

const hallSchema = new mongoose.Schema(
  {
    hallNumber: {
      type: Number,
      required: true,
      unique: true,
      enum: {
        values: [1, 2, 3],
        message: 'Only Hall 1, Hall 2, and Hall 3 are allowed in this single-mall system'
      }
    },
    hallName: {
      type: String,
      required: [true, 'Hall name is required'],
      trim: true
    },
    totalSeats: {
      type: Number,
      required: true,
      min: 1
    },
    rows: {
      type: Number,
      required: true,
      min: 1,
      max: 20
    },
    seatsPerRow: {
      type: Number,
      required: true,
      min: 1,
      max: 26
    },
    premiumRows: {
      type: Number,
      default: 2,
      min: 0
    },
    premiumMultiplier: {
      type: Number,
      default: 1.4,
      min: 1
    },
    seatLayout: {
      type: [seatSchema],
      default: []
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

// Prevent creating more than 3 halls even if called directly via Mongoose
hallSchema.pre('save', async function enforceThreeHalls(next) {
  if (this.isNew) {
    const count = await mongoose.model('Hall').countDocuments();
    if (count >= 3) {
      return next(new Error('Cannot create more than 3 cinema halls for this mall'));
    }
  }
  return next();
});

module.exports = mongoose.model('Hall', hallSchema);
