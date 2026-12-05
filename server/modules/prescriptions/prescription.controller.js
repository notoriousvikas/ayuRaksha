import { Prescription } from './prescription.model.js';
import { AppError, catchAsync } from '../../middleware/error.middleware.js';

const listPrescriptions = catchAsync(async (req, res) => {
  const prescriptions = await Prescription.find({
    userId: req.user.userId,
  }).sort({ date: -1 });

  res.status(200).json({
    status: 'success',
    results: prescriptions.length,
    data: prescriptions,
  });
});

const getPrescription = catchAsync(async (req, res) => {
  const prescription = await Prescription.findOne({
    _id: req.params.id,
    userId: req.user.userId,
  });

  if (!prescription) throw new AppError('Prescription not found.', 404);

  res.status(200).json({ status: 'success', data: prescription });
});

const createPrescription = catchAsync(async (req, res) => {
  const { doctorName, medications, date } = req.body;

  if (!doctorName) {
    throw new AppError('Doctor name is required.', 400);
  }

  let parsedMedications = medications;
  if (typeof medications === 'string') {
    try {
      parsedMedications = JSON.parse(medications);
    } catch {
      throw new AppError('Invalid JSON format for medications.', 400);
    }
  }

  const prescription = await Prescription.create({
    userId: req.user.userId,
    doctorName,
    medications: Array.isArray(parsedMedications) ? parsedMedications : [],
    date: date || Date.now(),
  });

  res.status(201).json({ status: 'success', data: prescription });
});

const updatePrescription = catchAsync(async (req, res) => {
  const { doctorName, medications, date } = req.body;

  const updateFields = {};
  if (doctorName !== undefined) updateFields.doctorName = doctorName;
  if (date !== undefined) updateFields.date = date;
  if (medications !== undefined) {
    let parsedMedications = medications;
    if (typeof medications === 'string') {
      try {
        parsedMedications = JSON.parse(medications);
      } catch {
        throw new AppError('Invalid JSON format for medications.', 400);
      }
    }
    updateFields.medications = Array.isArray(parsedMedications)
      ? parsedMedications
      : [];
  }

  const prescription = await Prescription.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.userId },
    updateFields,
    { new: true, runValidators: true }
  );

  if (!prescription) throw new AppError('Prescription not found.', 404);

  res.status(200).json({ status: 'success', data: prescription });
});

const deletePrescription = catchAsync(async (req, res) => {
  const prescription = await Prescription.findOneAndDelete({
    _id: req.params.id,
    userId: req.user.userId,
  });

  if (!prescription) throw new AppError('Prescription not found.', 404);

  res.status(204).end();
});

// AI prescription analysis is wired in Phase 3 (AI Assistant)
const analyzePrescription = catchAsync(async (req, res) => {
  throw new AppError('AI prescription analysis will be enabled in Phase 3.', 501);
});

export {
  listPrescriptions,
  getPrescription,
  createPrescription,
  updatePrescription,
  deletePrescription,
  analyzePrescription,
};
