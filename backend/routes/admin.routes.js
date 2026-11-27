import { Router } from 'express';
import { createDoctor, dashboard, listUsers, updateUserStatus } from '../controllers/admin.controller.js';
import { allowRoles, requireAuth } from '../middleware/auth.js';
import { validateObjectId } from '../validators/objectId.js';

const router = Router();
router.use(requireAuth, allowRoles('admin'));
router.get('/dashboard', dashboard);
router.get('/users', listUsers);
router.post('/doctors', createDoctor);
router.patch('/users/:id/status', validateObjectId('id'), updateUserStatus);

export default router;
