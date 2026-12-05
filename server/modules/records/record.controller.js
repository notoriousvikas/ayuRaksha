import { Record } from './record.model.js';
import { AppError, catchAsync } from '../../middleware/error.middleware.js';
import uploadDocument from '../../utils/uploadDocument.js';

const listRecords = catchAsync(async (req, res) => {
  const records = await Record.find({ userId: req.user.userId }).sort({
    uploadDate: -1,
  });

  res.status(200).json({
    status: 'success',
    results: records.length,
    data: records,
  });
});

const getRecord = catchAsync(async (req, res) => {
  const record = await Record.findOne({
    _id: req.params.id,
    userId: req.user.userId,
  });

  if (!record) throw new AppError('Record not found.', 404);

  res.status(200).json({ status: 'success', data: record });
});

const createRecord = catchAsync(async (req, res) => {
  const { title, category, uploadDate, parsedData } = req.body;
  let fileUrl = req.body.fileUrl;

  if (!fileUrl && req.file) {
    const uploadResult = await uploadDocument(req.file);
    fileUrl = uploadResult.url;
  }

  if (!title || !category || !fileUrl) {
    throw new AppError('Title, category, and fileUrl are required.', 400);
  }

  let finalParsedData = parsedData;
  if (typeof parsedData === 'string') {
    try {
      finalParsedData = JSON.parse(parsedData);
    } catch {
      finalParsedData = {};
    }
  }

  const record = await Record.create({
    userId: req.user.userId,
    title,
    category,
    fileUrl,
    uploadDate: uploadDate || Date.now(),
    parsedData: finalParsedData || {},
  });

  res.status(201).json({ status: 'success', data: record });
});

const updateRecord = catchAsync(async (req, res) => {
  const { title, category, uploadDate, parsedData } = req.body;
  let fileUrl = req.body.fileUrl;

  if (!fileUrl && req.file) {
    const uploadResult = await uploadDocument(req.file);
    fileUrl = uploadResult.url;
  }

  const updateFields = {};
  if (title !== undefined) updateFields.title = title;
  if (category !== undefined) updateFields.category = category;
  if (fileUrl !== undefined) updateFields.fileUrl = fileUrl;
  if (uploadDate !== undefined) updateFields.uploadDate = uploadDate;
  if (parsedData !== undefined) {
    let finalParsedData = parsedData;
    if (typeof parsedData === 'string') {
      try {
        finalParsedData = JSON.parse(parsedData);
      } catch {
        throw new AppError('Invalid JSON format for parsedData.', 400);
      }
    }
    updateFields.parsedData = finalParsedData;
  }

  const record = await Record.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.userId },
    updateFields,
    { new: true, runValidators: true }
  );

  if (!record) throw new AppError('Record not found.', 404);

  res.status(200).json({ status: 'success', data: record });
});

const deleteRecord = catchAsync(async (req, res) => {
  const record = await Record.findOneAndDelete({
    _id: req.params.id,
    userId: req.user.userId,
  });

  if (!record) throw new AppError('Record not found.', 404);

  res.status(204).end();
});

// AI analysis & triage endpoints are wired in Phase 3 (AI Radiology & Assistant)
const analyzeRecord = catchAsync(async (req, res) => {
  throw new AppError('AI record analysis will be enabled in Phase 3.', 501);
});

const analyzeRecordXRay = catchAsync(async (req, res) => {
  throw new AppError('AI Chest X-Ray analysis will be enabled in Phase 3.', 501);
});

const uploadAndTriageXRay = catchAsync(async (req, res) => {
  throw new AppError('AI X-Ray upload & triage pipeline will be enabled in Phase 3.', 501);
});

export {
  listRecords,
  getRecord,
  createRecord,
  updateRecord,
  deleteRecord,
  analyzeRecord,
  analyzeRecordXRay,
  uploadAndTriageXRay,
};
