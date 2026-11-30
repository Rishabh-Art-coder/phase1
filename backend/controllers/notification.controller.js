import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { ok } from '../utils/apiResponse.js';
import { notificationBroadcastSchema, parseBody } from '../validators/schemas.js';

export async function listNotifications(req, res) {
  const notifications = await Notification.find({ user: req.user.id })
    .sort({ createdAt: -1 }).limit(100).lean();
  return ok(res, { notifications });
}

export async function markNotificationRead(req, res) {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user.id, readAt: null },
    { readAt: new Date() },
    { new: true },
  );
  if (!notification) throw new ApiError(404, 'Unread notification not found.');
  return ok(res, { notification }, 'Notification marked as read.');
}

export async function broadcastNotifications(req, res) {
  const input = parseBody(notificationBroadcastSchema, req.body);
  const roles = input.audience === 'all' ? ['patient', 'doctor'] : [input.audience === 'patients' ? 'patient' : 'doctor'];
  const recipients = await User.find({ role: { $in: roles }, status: 'active' }).select('_id').lean();
  if (!recipients.length) throw new ApiError(404, 'There are no active recipients in this audience.');

  await Notification.insertMany(recipients.map(({ _id }) => ({
    user: _id,
    title: input.title,
    message: input.message,
  })));
  return ok(res, { recipients: recipients.length }, 'Notification sent.');
}
