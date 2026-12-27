const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    amount: {
      type: Number,
      required: true,
      min: 0
    },
    paymentMethod: {
      type: String,
      enum: ['SIMULATED_CARD', 'SIMULATED_UPI', 'SIMULATED_NETBANKING', 'SIMULATED_WALLET'],
      required: true
    },
    transactionId: {
      type: String,
      required: true,
      unique: true
    },
    paymentStatus: {
      type: String,
      enum: ['SUCCESS', 'FAILED', 'REFUNDED'],
      required: true
    },
    isSimulated: {
      type: Boolean,
      default: true
    },
    failureReason: {
      type: String,
      default: ''
    },
    paymentDate: {
      type: Date,
      default: Date.now
    }
  },
  {
    versionKey: false
  }
);

paymentSchema.index({ booking: 1, paymentDate: -1 });
paymentSchema.index({ user: 1, paymentDate: -1 });

module.exports = mongoose.model('Payment', paymentSchema);
