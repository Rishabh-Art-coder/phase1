import mongoose from 'mongoose';

const glucoseReadingSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  value: { type: Number, required: true, min: 20, max: 1000 },
  unit: { type: String, enum: ['mg/dL'], default: 'mg/dL' },
  context: { type: String, enum: ['fasting', 'before-meal', 'after-meal', 'bedtime', 'random'], required: true },
  measuredAt: { type: Date, required: true },
  note: { type: String, trim: true, maxlength: 300, default: '' },
}, { timestamps: true });

glucoseReadingSchema.index({ user: 1, measuredAt: -1 });
export const GlucoseReading = mongoose.models.GlucoseReading ??
  mongoose.model('GlucoseReading', glucoseReadingSchema);
