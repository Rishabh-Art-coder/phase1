import { Appointment } from '../models/Appointment.js';
import { GlucoseReading } from '../models/GlucoseReading.js';
import { Notification } from '../models/Notification.js';
import { Report } from '../models/Report.js';
import { Screening } from '../models/Screening.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { ok } from '../utils/apiResponse.js';
import { appointmentStatusSchema, parseBody } from '../validators/schemas.js';

export async function dashboard(req, res) {
  const [upcoming, patients] = await Promise.all([
    Appointment.countDocuments({ doctor: req.user.id, status: { $in: ['requested', 'confirmed'] } }),
    Appointment.distinct('patient', { doctor: req.user.id, shareRecords: true, status: { $in: ['confirmed', 'completed'] } }),
  ]);
  return ok(res, { upcomingAppointments: upcoming, consentedPatients: patients.length });
}

export async function listAppointments(req, res) {
  const appointments = await Appointment.find({ doctor: req.user.id })
    .sort({ scheduledAt: 1 }).populate('patient', 'name email').lean();
  return ok(res, { appointments });
}

export async function updateAppointment(req, res) {
  const { status } = parseBody(appointmentStatusSchema, req.body);
  const appointment = await Appointment.findOne({ _id: req.params.id, doctor: req.user.id });
  if (!appointment) throw new ApiError(404, 'Appointment not found.');
  if (appointment.status === 'completed' || appointment.status === 'cancelled') {
    throw new ApiError(409, 'This appointment can no longer be changed.');
  }
  if (status === 'completed' && appointment.status !== 'confirmed') {
    throw new ApiError(409, 'Confirm the appointment before marking it completed.');
  }
  appointment.status = status;
  await appointment.save();
  await Notification.create({
    user: appointment.patient,
    title: 'Appointment updated',
    message: `Your appointment status is now ${status}.`,
  });
  return ok(res, { appointment }, 'Appointment updated.');
}

export async function listPatients(req, res) {
  const patientIds = await Appointment.distinct('patient', {
    doctor: req.user.id,
    shareRecords: true,
    status: { $in: ['confirmed', 'completed'] },
  });
  const patients = await User.find({ _id: { $in: patientIds }, status: 'active' })
    .select('_id name email').sort({ name: 1 }).lean();
  return ok(res, { patients: patients.map(({ _id, name, email }) => ({ id: _id, name, email })) });
}

export async function patientRecords(req, res) {
  const authorized = await Appointment.exists({
    patient: req.params.patientId,
    doctor: req.user.id,
    shareRecords: true,
    status: { $in: ['confirmed', 'completed'] },
  });
  if (!authorized) throw new ApiError(403, 'Patient has not shared records with you.');
  const [patient, glucose, screenings, reports] = await Promise.all([
    User.findOne({ _id: req.params.patientId, role: 'patient', status: 'active' }).select('_id name email').lean(),
    GlucoseReading.find({ user: req.params.patientId }).sort({ measuredAt: -1 }).limit(100).lean(),
    Screening.find({ user: req.params.patientId }).sort({ createdAt: -1 }).limit(50).lean(),
    Report.find({ user: req.params.patientId }).select('-storedName').sort({ createdAt: -1 }).lean(),
  ]);
  if (!patient) throw new ApiError(404, 'Patient not found.');
  return ok(res, { patient, glucose, screenings, reports });
}

export async function readPatientReport(req, res, next) {
  const authorized = await Appointment.exists({
    patient: req.params.patientId,
    doctor: req.user.id,
    shareRecords: true,
    status: { $in: ['confirmed', 'completed'] },
  });
  if (!authorized) throw new ApiError(403, 'Patient has not shared records with you.');
  req.reportOwnerId = req.params.patientId;
  return next();
}
