import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { ok } from '../utils/apiResponse.js';
import { clearAuthCookie, setAuthCookie } from '../middleware/auth.js';
import { loginSchema, parseBody, registerSchema } from '../validators/schemas.js';

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
  };
}

function issueToken(user) {
  return jwt.sign({ sub: user.id }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });
}

export async function register(req, res) {
  const input = parseBody(registerSchema, req.body);
  const email = input.email.toLowerCase();
  if (await User.exists({ email })) throw new ApiError(409, 'An account with this email already exists.');

  const passwordHash = await bcrypt.hash(input.password, 12);
  let user;
  try {
    user = await User.create({ name: input.name, email, passwordHash, role: 'patient' });
  } catch (error) {
    if (error.code === 11000) throw new ApiError(409, 'An account with this email already exists.');
    throw error;
  }
  setAuthCookie(res, issueToken(user));
  return ok(res, { user: publicUser(user) }, 'Account created.', 201);
}

export async function login(req, res) {
  const input = parseBody(loginSchema, req.body);
  const user = await User.findOne({ email: input.email.toLowerCase() }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    throw new ApiError(401, 'Email or password is incorrect.');
  }
  if (user.status !== 'active') throw new ApiError(403, 'This account has been disabled.');
  setAuthCookie(res, issueToken(user));
  return ok(res, { user: publicUser(user) }, 'Signed in.');
}

export async function me(req, res) {
  return ok(res, { user: publicUser(req.user) });
}

export function logout(_req, res) {
  clearAuthCookie(res);
  return ok(res, null, 'Signed out.');
}
