import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { fileURLToPath } from 'node:url';
import { Appointment } from '../models/Appointment.js';
import { Report } from '../models/Report.js';
import { ApiError } from '../utils/ApiError.js';
import { ok } from '../utils/apiResponse.js';

const uploadDirectory = fileURLToPath(new URL('../uploads/', import.meta.url));
const acceptedTypes = new Map([
  ['application/pdf', '.pdf'],
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
]);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, uploadDirectory),
    filename: (_req, file, callback) => callback(null, `${randomUUID()}${acceptedTypes.get(file.mimetype)}`),
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!acceptedTypes.has(file.mimetype)) {
      return callback(new ApiError(415, 'Only PDF, JPEG, and PNG reports are accepted.'));
    }
    return callback(null, true);
  },
}).single('report');

export function parseReportUpload(req, res, next) {
  upload(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      return next(new ApiError(status, error.code === 'LIMIT_FILE_SIZE'
        ? 'Report file must be 10 MB or smaller.'
        : 'Please upload one report file.'));
    }
    return next(error);
  });
}

async function fileSignatureMatches(filePath, mimeType) {
  const handle = await fs.open(filePath, 'r');
  try {
    const header = Buffer.alloc(8);
    const { bytesRead } = await handle.read(header, 0, header.length, 0);
    if (mimeType === 'application/pdf') return header.subarray(0, 5).toString() === '%PDF-';
    if (mimeType === 'image/png') return bytesRead >= 8 &&
      header.equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    if (mimeType === 'image/jpeg') return bytesRead >= 3 &&
      header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    return false;
  } finally {
    await handle.close();
  }
}

export async function createReport(req, res) {
  if (!req.file) throw new ApiError(400, 'Choose a report file to upload.');
  if (!(await fileSignatureMatches(req.file.path, req.file.mimetype))) {
    await fs.unlink(req.file.path);
    throw new ApiError(415, 'The uploaded file content does not match its file type.');
  }
  const originalName = path.basename(req.file.originalname).slice(0, 180);
  let report;
  try {
    report = await Report.create({
      user: req.user.id,
      originalName,
      storedName: req.file.filename,
      mimeType: req.file.mimetype,
      size: req.file.size,
    });
  } catch (error) {
    await fs.unlink(req.file.path).catch((cleanupError) => {
      if (cleanupError.code !== 'ENOENT') console.error('Unable to remove orphaned report upload:', cleanupError.message);
    });
    throw error;
  }
  return ok(res, {
    report: {
      id: report.id,
      originalName: report.originalName,
      mimeType: report.mimeType,
      size: report.size,
      createdAt: report.createdAt,
    },
  }, 'Report uploaded.', 201);
}

async function findAccessibleReport(req) {
  const report = await Report.findById(req.params.id);
  if (!report) throw new ApiError(404, 'Report not found.');
  if (req.user.role === 'patient' && report.user.toString() !== req.user.id) {
    throw new ApiError(404, 'Report not found.');
  }
  if (req.user.role === 'doctor') {
    const authorized = await Appointment.exists({
      patient: report.user,
      doctor: req.user.id,
      shareRecords: true,
      status: { $in: ['confirmed', 'completed'] },
    });
    if (!authorized) throw new ApiError(403, 'Patient has not shared this report with you.');
  }
  return report;
}

async function sendReportFile(report, res, next) {
  const filePath = path.join(uploadDirectory, report.storedName);
  try {
    await fs.access(filePath);
  } catch {
    throw new ApiError(404, 'The report file is no longer available.');
  }
  return res.download(filePath, report.originalName, (error) => {
    if (error && !res.headersSent) next(error);
  });
}

export async function downloadReport(req, res, next) {
  const report = await findAccessibleReport(req);
  return sendReportFile(report, res, next);
}

export async function downloadPatientReport(req, res, next) {
  const report = await findAccessibleReport(req);
  if (report.user.toString() !== req.params.patientId) {
    throw new ApiError(404, 'Report not found.');
  }
  return sendReportFile(report, res, next);
}

export async function deleteReport(req, res) {
  const report = await Report.findOne({ _id: req.params.id, user: req.user.id });
  if (!report) throw new ApiError(404, 'Report not found.');
  await fs.unlink(path.join(uploadDirectory, report.storedName)).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
  });
  await report.deleteOne();
  return ok(res, null, 'Report deleted.');
}
