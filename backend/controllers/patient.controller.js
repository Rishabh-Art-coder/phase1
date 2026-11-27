import { Appointment } from '../models/Appointment.js';
import { GlucoseReading } from '../models/GlucoseReading.js';
import { Notification } from '../models/Notification.js';
import { Report } from '../models/Report.js';
import { Screening } from '../models/Screening.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { ok } from '../utils/apiResponse.js';
import { appointmentSchema, glucoseSchema, parseBody, recordConsentSchema, screeningSchema } from '../validators/schemas.js';
import { predictDiabetesRisk } from '../services/ml/client.js';

export async function dashboard(req, res) {
  const userId = req.user.id;
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [glucose, screenings, appointments, unread] = await Promise.all([
    GlucoseReading.find({ user: userId, measuredAt: { $gte: since } }).sort({ measuredAt: 1 }).lean(),
    Screening.find({ user: userId }).sort({ createdAt: -1 }).limit(5).lean(),
    Appointment.find({ patient: userId, status: { $in: ['requested', 'confirmed'] } })
      .sort({ scheduledAt: 1 }).limit(5).populate('doctor', 'name').lean(),
    Notification.countDocuments({ user: userId, readAt: null }),
  ]);
  return ok(res, { glucose, screenings, appointments, unreadNotifications: unread });
}

export async function listGlucose(req, res) {
  const readings = await GlucoseReading.find({ user: req.user.id }).sort({ measuredAt: -1 }).limit(365).lean();
  return ok(res, { readings });
}

export async function createGlucose(req, res) {
  const input = parseBody(glucoseSchema, req.body);
  const reading = await GlucoseReading.create({ ...input, measuredAt: new Date(input.measuredAt), user: req.user.id });
  return ok(res, { reading }, 'Glucose reading saved.', 201);
}

export async function deleteGlucose(req, res) {
  const reading = await GlucoseReading.findOneAndDelete({ _id: req.params.id, user: req.user.id });
  if (!reading) throw new ApiError(404, 'Glucose reading not found.');
  return ok(res, null, 'Glucose reading deleted.');
}

export async function listScreenings(req, res) {
  const screenings = await Screening.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(100).lean();
  return ok(res, { screenings });
}

export async function createScreening(req, res) {
  const input = parseBody(screeningSchema, req.body);
  const { disclaimerAccepted, ...features } = input;
  const result = await predictDiabetesRisk(features);
  const riskBand = result.probability < 0.3 ? 'lower' : result.probability < 0.6 ? 'elevated' : 'higher';
  const screening = await Screening.create({
    user: req.user.id,
    features,
    riskProbability: result.probability,
    riskBand,
    modelVersion: result.version,
    disclaimerAccepted,
  });
  return ok(res, { screening }, 'Educational screening completed.', 201);
}

export async function listDoctors(_req, res) {
  const doctors = await User.find({ role: 'doctor', status: 'active' }).select('_id name').sort({ name: 1 }).lean();
  return ok(res, { doctors: doctors.map(({ _id, name }) => ({ id: _id, name })) });
}

export async function listAppointments(req, res) {
  const appointments = await Appointment.find({ patient: req.user.id })
    .sort({ scheduledAt: -1 }).populate('doctor', 'name email').lean();
  return ok(res, { appointments });
}

export async function createAppointment(req, res) {
  const input = parseBody(appointmentSchema, req.body);
  const scheduledAt = new Date(input.scheduledAt);
  if (scheduledAt <= new Date()) throw new ApiError(400, 'Choose a future appointment time.');
  const doctor = await User.findOne({ _id: input.doctorId, role: 'doctor', status: 'active' });
  if (!doctor) throw new ApiError(404, 'Doctor not found.');

  const appointment = await Appointment.create({
    patient: req.user.id,
    doctor: doctor.id,
    scheduledAt,
    reason: input.reason,
    shareRecords: input.shareRecords,
  });
  await Notification.create({
    user: doctor.id,
    title: 'New appointment request',
    message: `${req.user.name} requested an appointment. Please review your schedule.`,
  });
  return ok(res, { appointment }, 'Appointment requested.', 201);
}

export async function updateRecordConsent(req, res) {
  const { shareRecords } = parseBody(recordConsentSchema, req.body);
  const appointment = await Appointment.findOne({ _id: req.params.id, patient: req.user.id });
  if (!appointment) throw new ApiError(404, 'Appointment not found.');
  if (shareRecords && !['confirmed', 'completed'].includes(appointment.status)) {
    throw new ApiError(409, 'Records can be shared after the doctor confirms the appointment.');
  }
  appointment.shareRecords = shareRecords;
  await appointment.save();
  await Notification.create({
    user: appointment.doctor,
    title: shareRecords ? 'Patient shared records' : 'Patient withdrew record access',
    message: shareRecords
      ? 'A patient has consented to share selected records for an appointment.'
      : 'A patient withdrew access to their shared records.',
  });
  return ok(res, { appointment }, shareRecords ? 'Record sharing enabled.' : 'Record sharing stopped.');
}

export async function listReports(req, res) {
  const reports = await Report.find({ user: req.user.id })
    .select('-storedName').sort({ createdAt: -1 }).lean();
  return ok(res, { reports });
}

export function guidance(_req, res) {
  return ok(res, {
    disclaimer: 'General education only. Follow your clinician’s advice for personal treatment.',
    items: [
      'Choose regular meals with vegetables, high-fibre foods, and suitable portions.',
      'Prefer water over sugar-sweetened drinks when appropriate for you.',
      'Build movement gradually and choose activities that are safe for your health.',
      'Record glucose readings as instructed by your healthcare professional.',
      'Discuss medication, pregnancy, symptoms, and major diet changes with your clinician.',
    ],
  });
}
