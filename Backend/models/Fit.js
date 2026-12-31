const mongoose = require('mongoose');

const fitSchema = new mongoose.Schema(
  {
    title: { type: String, default: '' },
    description: { type: String, default: '' },
    date: { type: Date, default: Date.now },
    images: { type: [String], default: [] },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Fit', fitSchema);
