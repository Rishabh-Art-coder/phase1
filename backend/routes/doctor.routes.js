import { Router } from 'express';
import {
  dashboard,
  listAppointments,
  listPatients,
  patientRecords,
  updateAppointment,
} from '../controllers/doctor.controller.js';
import { downloadPatientReport } from '../controllers/report.controller.js';
import { allowRoles, requireAuth } from '../middleware/auth.js';
import { validateObjectId } from '../validators/objectId.js';

const router = Router();
router.use(requireAuth, allowRoles('doctor'));
router.get('/dashboard', dashboard);
router.get('/appointments', listAppointments);
router.patch('/appointments/:id', validateObjectId('id'), updateAppointment);
router.get('/patients', listPatients);
router.get('/patients/:patientId/records', validateObjectId('patientId'), patientRecords);
router.get('/patients/:patientId/reports/:id/download',
  validateObjectId('patientId'), validateObjectId('id'), downloadPatientReport);

export default router;
