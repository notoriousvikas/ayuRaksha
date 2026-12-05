import { AppError } from '../middleware/error.middleware.js';

// Phase 2 stub — full FastAPI DenseNet-121 & Groq AI service is wired in Phase 3.
export async function analyzeChestXRay() {
  throw new AppError('AI Chest X-Ray service will be enabled in Phase 3.', 501);
}

export async function fetchFileBufferFromUrl() {
  throw new AppError('AI file buffer fetch will be enabled in Phase 3.', 501);
}

export async function synthesizeXRayReportWithGroq() {
  throw new AppError('Groq AI report synthesis will be enabled in Phase 3.', 501);
}
