import { Router } from 'express';
import { listNotifications, markNotificationRead } from '../controllers/notification.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateObjectId } from '../validators/objectId.js';

const router = Router();
router.use(requireAuth);
router.get('/', listNotifications);
router.patch('/:id/read', validateObjectId('id'), markNotificationRead);

export default router;
