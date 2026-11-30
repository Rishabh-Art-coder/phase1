import { Router } from 'express';
import {
  broadcastNotifications, listNotifications, markNotificationRead,
} from '../controllers/notification.controller.js';
import { allowRoles, requireAuth } from '../middleware/auth.js';
import { validateObjectId } from '../validators/objectId.js';

const router = Router();
router.use(requireAuth);
router.get('/', listNotifications);
router.post('/broadcast', allowRoles('admin'), broadcastNotifications);
router.patch('/:id/read', validateObjectId('id'), markNotificationRead);

export default router;
