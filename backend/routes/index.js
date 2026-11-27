import { Router } from 'express';
import admin from './admin.routes.js';
import assistant from './assistant.routes.js';
import auth from './auth.routes.js';
import doctor from './doctor.routes.js';
import health from './health.routes.js';
import notification from './notification.routes.js';
import patient from './patient.routes.js';

const router = Router();
router.use('/health', health);
router.use('/auth', auth);
router.use('/patient', patient);
router.use('/doctor', doctor);
router.use('/admin', admin);
router.use('/assistant', assistant);
router.use('/notifications', notification);
export default router;
