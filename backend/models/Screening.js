import mongoose from 'mongoose';

const screeningSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  features: {
    pregnancies: { type: Number, required: true },
    glucose: { type: Number, required: true },
    bloodPressure: { type: Number, required: true },
    skinThickness: { type: Number, required: true },
    insulin: { type: Number, required: true },
    bmi: { type: Number, required: true },
    diabetesPedigreeFunction: { type: Number, required: true },
    age: { type: Number, required: true },
  },
  riskProbability: { type: Number, required: true, min: 0, max: 1 },
  riskBand: { type: String, enum: ['lower', 'elevated', 'higher'], required: true },
  modelVersion: { type: String, required: true },
  disclaimerAccepted: { type: Boolean, required: true },
}, { timestamps: true });

screeningSchema.index({ user: 1, createdAt: -1 });
export const Screening = mongoose.models.Screening ?? mongoose.model('Screening', screeningSchema);
