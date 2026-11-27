import { Router } from 'express';
import mongoose from 'mongoose';
import { ok } from '../utils/apiResponse.js';

const router = Router();
router.get('/', (_req, res) =>
  ok(res, {
    status: 'up',
    db: mongoose.connection.readyState === 1 ? 'connected' : 'not-connected',
    time: new Date().toISOString(),
  }, 'GlucoCare API is running'),
);
export default router;
