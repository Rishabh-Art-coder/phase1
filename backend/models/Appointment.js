import mongoose from 'mongoose';

const appointmentSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  scheduledAt: { type: Date, required: true },
  reason: { type: String, required: true, trim: true, maxlength: 500 },
  status: { type: String, enum: ['requested', 'confirmed', 'completed', 'cancelled'], default: 'requested' },
  shareRecords: { type: Boolean, default: false },
}, { timestamps: true });

appointmentSchema.index({ doctor: 1, scheduledAt: 1, status: 1 });
export const Appointment = mongoose.models.Appointment ?? mongoose.model('Appointment', appointmentSchema);
