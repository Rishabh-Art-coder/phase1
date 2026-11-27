import mongoose from 'mongoose';

const reportSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  originalName: { type: String, required: true, maxlength: 180 },
  storedName: { type: String, required: true, unique: true },
  mimeType: { type: String, enum: ['application/pdf', 'image/jpeg', 'image/png'], required: true },
  size: { type: Number, required: true },
}, { timestamps: true });

export const Report = mongoose.models.Report ?? mongoose.model('Report', reportSchema);
