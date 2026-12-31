const mongoose = require('mongoose');

const CATEGORIES = ['top', 'bottom', 'one_piece', 'shoes', 'accessory'];
const SLOTS = ['hat', 'top', 'outerwear', 'bottom', 'dress', 'belt', 'shoes', 'accessory'];

const clothingItemSchema = new mongoose.Schema(
  {
    category: { type: String, enum: CATEGORIES, required: true },
    slot: { type: String, enum: SLOTS, required: true },
    imageUrl: { type: String, required: true },
    cloudinaryPublicId: { type: String, required: true },
    scale: { type: Number, default: 1, min: 0.4, max: 2.5 },
    offsetX: { type: Number, default: 0, min: -50, max: 50 },
    offsetY: { type: Number, default: 0, min: -50, max: 50 },
    sourceFitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Fit', default: null, index: true },
  },
  { timestamps: true }
);

clothingItemSchema.statics.CATEGORIES = CATEGORIES;
clothingItemSchema.statics.SLOTS = SLOTS;

module.exports = mongoose.model('ClothingItem', clothingItemSchema);
