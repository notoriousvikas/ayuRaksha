import express from 'express';
import * as controller from './record.controller.js';
import { verifyAuth } from '../../middleware/authentication.middleware.js';
import { blockAdminMedicalBypass } from '../../middleware/authorization.middleware.js';
import documentUpload from '../../middleware/documentUpload.middleware.js';

const router = express.Router();

router.use(verifyAuth, blockAdminMedicalBypass);

router
  .route('/')
  .get(controller.listRecords)
  .post(documentUpload.single('file'), controller.createRecord);

// Zero-Knowledge Client-Side Encrypted Medical Record Upload
router
  .route('/encrypted')
  .post(documentUpload.single('file'), controller.createEncryptedRecord);

// Authenticated & Consent-Checked Encrypted Asset Download
router
  .route('/:id/download')
  .get(controller.downloadEncryptedRecord);

// Complete Chest X-Ray AI Triage, Specialist Matching & Auto-Booking Pipeline
router
  .route('/upload-and-triage')
  .post(documentUpload.single('file'), controller.uploadAndTriageXRay);

// Groq RAG medical record / report analysis
router
  .route('/:id/analyze')
  .get(controller.analyzeRecord)
  .post(controller.analyzeRecord);

// Python AI Microservice: Chest X-Ray radiograph inference (DenseNet-121)
router
  .route('/:id/analyze-xray')
  .post(documentUpload.single('file'), controller.analyzeRecordXRay);

router
  .route('/:id')
  .get(controller.getRecord)
  .patch(documentUpload.single('file'), controller.updateRecord)
  .delete(controller.deleteRecord);

export default router;
