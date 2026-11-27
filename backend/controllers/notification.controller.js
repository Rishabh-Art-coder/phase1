import { Notification } from '../models/Notification.js';
import { ApiError } from '../utils/ApiError.js';
import { ok } from '../utils/apiResponse.js';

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
