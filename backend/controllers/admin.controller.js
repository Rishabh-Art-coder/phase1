import { Appointment } from '../models/Appointment.js';
import bcrypt from 'bcrypt';
import { GlucoseReading } from '../models/GlucoseReading.js';
import { Screening } from '../models/Screening.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { ok } from '../utils/apiResponse.js';
import { doctorCreateSchema, parseBody, userStatusSchema } from '../validators/schemas.js';

export async function dashboard(_req, res) {
  const [users, patients, doctors, pendingAppointments, screenings, glucoseReadings] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'patient', status: 'active' }),
    User.countDocuments({ role: 'doctor', status: 'active' }),
    Appointment.countDocuments({ status: 'requested' }),
    Screening.countDocuments(),
    GlucoseReading.countDocuments(),
  ]);
  return ok(res, { users, patients, doctors, pendingAppointments, screenings, glucoseReadings });
}

export async function listUsers(req, res) {
  const filter = {};
  if (['patient', 'doctor', 'admin'].includes(req.query.role)) filter.role = req.query.role;
  if (['active', 'disabled'].includes(req.query.status)) filter.status = req.query.status;
  const users = await User.find(filter).select('_id name email role status createdAt')
    .sort({ createdAt: -1 }).limit(500).lean();
  return ok(res, { users: users.map(({ _id, ...user }) => ({ id: _id, ...user })) });
}

export async function createDoctor(req, res) {
  const input = parseBody(doctorCreateSchema, req.body);
  const email = input.email.toLowerCase();
  if (await User.exists({ email })) throw new ApiError(409, 'An account with this email already exists.');
  let doctor;
  try {
    doctor = await User.create({
      name: input.name,
      email,
      passwordHash: await bcrypt.hash(input.password, 12),
      role: 'doctor',
    });
  } catch (error) {
    if (error.code === 11000) throw new ApiError(409, 'An account with this email already exists.');
    throw error;
  }
  return ok(res, {
    user: { id: doctor.id, name: doctor.name, email: doctor.email, role: doctor.role, status: doctor.status },
  }, 'Doctor account created. Share the temporary password securely.', 201);
}

export async function updateUserStatus(req, res) {
  const { status } = parseBody(userStatusSchema, req.body);
  if (req.params.id === req.user.id && status === 'disabled') {
    throw new ApiError(400, 'You cannot disable your own account.');
  }
  const target = await User.findById(req.params.id);
  if (!target) throw new ApiError(404, 'User not found.');
  if (target.role === 'admin' && status === 'disabled' && target.status === 'active') {
    const activeAdmins = await User.countDocuments({ role: 'admin', status: 'active' });
    if (activeAdmins <= 1) throw new ApiError(409, 'At least one active administrator must remain.');
  }
  target.status = status;
  await target.save();
  return ok(res, { user: { id: target.id, name: target.name, email: target.email, role: target.role, status: target.status } });
}
