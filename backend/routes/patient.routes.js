import { Router } from 'express';
import {
  createAppointment,
  createGlucose,
  createScreening,
  dashboard,
  deleteGlucose,
  guidance,
  listAppointments,
  listDoctors,
  listGlucose,
  listReports,
  listScreenings,
  updateRecordConsent,
} from '../controllers/patient.controller.js';
import { createReport, deleteReport, downloadReport, parseReportUpload } from '../controllers/report.controller.js';
import { allowRoles, requireAuth } from '../middleware/auth.js';
import { validateObjectId } from '../validators/objectId.js';

const router = Router();
router.use(requireAuth, allowRoles('patient'));
router.get('/dashboard', dashboard);
router.get('/glucose', listGlucose);
router.post('/glucose', createGlucose);
router.delete('/glucose/:id', validateObjectId('id'), deleteGlucose);
router.get('/screenings', listScreenings);
router.post('/screenings', createScreening);
router.get('/doctors', listDoctors);
router.get('/appointments', listAppointments);
router.post('/appointments', createAppointment);
router.patch('/appointments/:id/records-consent', validateObjectId('id'), updateRecordConsent);
router.get('/guidance', guidance);
router.get('/reports', listReports);
router.post('/reports', parseReportUpload, createReport);
router.get('/reports/:id/download', validateObjectId('id'), downloadReport);
router.delete('/reports/:id', validateObjectId('id'), deleteReport);

export default router;
