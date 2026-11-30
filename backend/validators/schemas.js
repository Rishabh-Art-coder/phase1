import { z } from 'zod';

const id = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier.');
const date = z.string().datetime({ offset: true });

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(10).max(128),
});

export const loginSchema = z.object({
  identifier: z.string().trim().max(254).optional(),
  email: z.string().trim().max(254).optional(),
  password: z.string().min(1).max(128),
}).superRefine(({ identifier, email }, context) => {
  const value = identifier ?? email;
  if (!value) {
    context.addIssue({ code: 'custom', path: ['identifier'], message: 'Enter your email or account ID.' });
  } else if (!z.string().email().safeParse(value).success && !/^[a-f\d]{24}$/i.test(value)) {
    context.addIssue({ code: 'custom', path: ['identifier'], message: 'Enter a valid email address or account ID.' });
  }
}).transform(({ identifier, email, password }) => ({
  identifier: identifier ?? email ?? '',
  password,
}));

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(10).max(128),
});

export const notificationBroadcastSchema = z.object({
  audience: z.enum(['patients', 'doctors', 'all']),
  title: z.string().trim().min(3).max(120),
  message: z.string().trim().min(5).max(500),
});

export const glucoseSchema = z.object({
  value: z.number().finite().min(20).max(1000),
  context: z.enum(['fasting', 'before-meal', 'after-meal', 'bedtime', 'random']),
  measuredAt: date,
  note: z.string().trim().max(300).optional().default(''),
});

export const screeningSchema = z.object({
  pregnancies: z.number().int().min(0).max(20),
  glucose: z.number().min(0).max(300),
  bloodPressure: z.number().min(0).max(200),
  skinThickness: z.number().min(0).max(100),
  insulin: z.number().min(0).max(1000),
  bmi: z.number().min(0).max(100),
  diabetesPedigreeFunction: z.number().min(0).max(3),
  age: z.number().int().min(21).max(100),
  disclaimerAccepted: z.literal(true),
});

export const appointmentSchema = z.object({
  doctorId: id,
  scheduledAt: date,
  reason: z.string().trim().min(4).max(500),
  shareRecords: z.boolean().default(false),
});

export const appointmentStatusSchema = z.object({
  status: z.enum(['confirmed', 'completed', 'cancelled']),
});

export const recordConsentSchema = z.object({
  shareRecords: z.boolean(),
});

export const assistantSchema = z.object({
  message: z.string().trim().min(2).max(2000),
  consent: z.literal(true),
});

export const userStatusSchema = z.object({
  status: z.enum(['active', 'disabled']),
});

export const doctorCreateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(10).max(128),
});

export function parseBody(schema, body) {
  const result = schema.safeParse(body);
  if (!result.success) {
    const error = new Error('Please correct the highlighted fields.');
    error.statusCode = 400;
    error.details = result.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    error.isOperational = true;
    throw error;
  }
  return result.data;
}
