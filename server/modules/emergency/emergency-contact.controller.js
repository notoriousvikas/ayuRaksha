import { EmergencyContact } from './models/emergency-contact.model.js';
import { User } from '../users/user.model.js';
import { AppError, catchAsync } from '../../middleware/error.middleware.js';

async function syncUserEmbeddedContacts(patientId) {
  const contacts = await EmergencyContact.find({ patientId })
    .sort({ isPrimary: -1, createdAt: 1 })
    .lean();

  await User.updateOne(
    { _id: patientId },
    {
      $set: {
        emergencyContacts: contacts.map((c) => ({
          name: c.contactName,
          phone: c.phone,
          relationship: c.relationship,
        })),
      },
    }
  );
}

const listContacts = catchAsync(async (req, res) => {
  const contacts = await EmergencyContact.find({ patientId: req.user.userId })
    .sort({ isPrimary: -1, createdAt: -1 })
    .lean();

  res.status(200).json({
    status: 'success',
    results: contacts.length,
    data: contacts,
  });
});

const createContact = catchAsync(async (req, res) => {
  const {
    contactName,
    phone,
    email,
    relationship,
    isPrimary = false,
    notificationConsent = true,
    channels,
    fcmToken,
  } = req.body;

  if (!contactName || !phone || !relationship) {
    throw new AppError('contactName, phone, and relationship are required.', 400);
  }

  if (isPrimary) {
    await EmergencyContact.updateMany(
      { patientId: req.user.userId, isPrimary: true },
      { $set: { isPrimary: false } }
    );
  }

  const contact = await EmergencyContact.create({
    patientId: req.user.userId,
    contactName: String(contactName).trim(),
    phone: String(phone).trim(),
    email: email ? String(email).trim().toLowerCase() : undefined,
    relationship: String(relationship).trim(),
    isPrimary: Boolean(isPrimary),
    notificationConsent: Boolean(notificationConsent),
    channels: channels || { sms: true, email: Boolean(email), push: true },
    fcmToken: fcmToken ? String(fcmToken).trim() : undefined,
  });

  await syncUserEmbeddedContacts(req.user.userId);

  res.status(201).json({
    status: 'success',
    message: 'Emergency contact added.',
    data: contact,
  });
});

const updateContact = catchAsync(async (req, res) => {
  const { id } = req.params;
  const contact = await EmergencyContact.findOne({
    _id: id,
    patientId: req.user.userId,
  });

  if (!contact) {
    throw new AppError('Emergency contact not found.', 404);
  }

  const {
    contactName,
    phone,
    email,
    relationship,
    isPrimary,
    notificationConsent,
    channels,
    fcmToken,
  } = req.body;

  if (isPrimary === true) {
    await EmergencyContact.updateMany(
      { patientId: req.user.userId, _id: { $ne: id }, isPrimary: true },
      { $set: { isPrimary: false } }
    );
  }

  if (contactName !== undefined) contact.contactName = String(contactName).trim();
  if (phone !== undefined) contact.phone = String(phone).trim();
  if (email !== undefined) contact.email = String(email).trim().toLowerCase();
  if (relationship !== undefined) contact.relationship = String(relationship).trim();
  if (isPrimary !== undefined) contact.isPrimary = Boolean(isPrimary);
  if (notificationConsent !== undefined) contact.notificationConsent = Boolean(notificationConsent);
  if (channels !== undefined) contact.channels = { ...contact.channels, ...channels };
  if (fcmToken !== undefined) contact.fcmToken = String(fcmToken).trim() || undefined;

  await contact.save();
  await syncUserEmbeddedContacts(req.user.userId);

  res.status(200).json({
    status: 'success',
    message: 'Emergency contact updated.',
    data: contact,
  });
});

const deleteContact = catchAsync(async (req, res) => {
  const { id } = req.params;
  const deleted = await EmergencyContact.findOneAndDelete({
    _id: id,
    patientId: req.user.userId,
  });

  if (!deleted) {
    throw new AppError('Emergency contact not found.', 404);
  }

  await syncUserEmbeddedContacts(req.user.userId);

  res.status(200).json({
    status: 'success',
    message: 'Emergency contact removed.',
  });
});

export { listContacts, createContact, updateContact, deleteContact };
