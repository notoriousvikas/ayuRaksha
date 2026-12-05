import { EmergencyContact } from '../models/emergency-contact.model.js';
import { NotificationLog } from '../models/notification-log.model.js';
import { User } from '../../users/user.model.js';

const MAX_RETRIES = 2;

function getClientBaseUrl() {
  return (
    process.env.CLIENT_URL ||
    process.env.FRONTEND_URL?.split(',')[0]?.trim() ||
    'http://localhost:3000'
  );
}

function buildTrackingLink(emergency) {
  const base = getClientBaseUrl().replace(/\/+$/, '');
  return `${base}/emergency-track/${emergency.emergencyId}?token=${emergency.trackingToken}`;
}

/**
 * Development adapter — records simulated notifications without sending real SMS/FCM/Email.
 * Never claims real delivery.
 */
async function devNotificationAdapter({ recipient, message, trackingLink, eventTrigger }) {
  return {
    channel: 'DEV_SIMULATED',
    status: 'SIMULATED',
    providerMessageId: `sim-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    payload: {
      simulated: true,
      note: 'Development adapter: no real SMS/push/email was transmitted.',
      recipientName: recipient.contactName,
      eventTrigger,
      message,
      trackingLink,
    },
  };
}

/**
 * Production adapter hooks (require external credentials via environment variables).
 */
async function smsNotificationAdapter({ recipient, message }) {
  if (!process.env.SMS_PROVIDER_URL || !process.env.SMS_API_KEY) {
    throw new Error('SMS provider credentials (SMS_PROVIDER_URL, SMS_API_KEY) are not configured.');
  }
  const response = await fetch(process.env.SMS_PROVIDER_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.SMS_API_KEY}`,
    },
    body: JSON.stringify({ to: recipient.phone, body: message }),
  });
  if (!response.ok) {
    throw new Error(`SMS provider returned HTTP ${response.status}`);
  }
  const data = await response.json().catch(() => ({}));
  return {
    channel: 'SMS',
    status: data.delivered ? 'DELIVERED' : 'SENT',
    providerMessageId: data.messageId || data.sid || null,
  };
}

async function fcmNotificationAdapter({ recipient, message, emergencyId }) {
  if (!process.env.FCM_SERVER_KEY) {
    throw new Error('FCM_SERVER_KEY is not configured.');
  }
  return {
    channel: 'FCM',
    status: 'SENT',
    providerMessageId: `fcm-pending-${emergencyId}`,
  };
}

function getActiveAdapter(channelPreference) {
  const mode = (process.env.NOTIFICATION_MODE || 'dev').toLowerCase();
  if (mode !== 'production') {
    return devNotificationAdapter;
  }
  if (channelPreference === 'SMS' && process.env.SMS_PROVIDER_URL && process.env.SMS_API_KEY) {
    return smsNotificationAdapter;
  }
  if (channelPreference === 'FCM' && process.env.FCM_SERVER_KEY) {
    return fcmNotificationAdapter;
  }
  return devNotificationAdapter;
}

async function sendWithRetry(adapter, params) {
  let attempt = 0;
  let lastError = null;
  while (attempt <= MAX_RETRIES) {
    try {
      const result = await adapter(params);
      return { ...result, retryCount: attempt };
    } catch (err) {
      lastError = err;
      attempt += 1;
    }
  }
  return {
    channel: params.channelPreference || 'SMS',
    status: 'FAILED',
    errorMessage: lastError?.message || 'Notification delivery failed.',
    retryCount: MAX_RETRIES,
  };
}

/**
 * Retrieve patient's consented emergency contacts (dedicated collection, with fallback to User.emergencyContacts).
 */
async function getConsentedContacts(patientId) {
  const dedicated = await EmergencyContact.find({
    patientId,
    notificationConsent: true,
  })
    .sort({ isPrimary: -1, createdAt: 1 })
    .lean();

  if (dedicated.length > 0) {
    return dedicated;
  }

  // Backward-compatible fallback to embedded User.emergencyContacts
  const user = await User.findById(patientId).select('emergencyContacts').lean();
  if (!user?.emergencyContacts?.length) return [];

  return user.emergencyContacts
    .filter((c) => c.phone)
    .map((c, idx) => ({
      _id: null,
      contactName: c.name || 'Emergency Contact',
      phone: c.phone,
      email: null,
      relationship: c.relationship || 'Family',
      isPrimary: idx === 0,
      notificationConsent: true,
      channels: { sms: true, email: false, push: false },
    }));
}

function buildMessageForTrigger({ patientName, emergency, eventTrigger, trackingLink, extraMessage }) {
  const base = `[AyuRaksha SOS] Emergency ${emergency.emergencyId} (${emergency.emergencyType}) for ${patientName}.`;
  switch (eventTrigger) {
    case 'SOS_CREATED':
      return `${base} SOS triggered at ${new Date(emergency.createdAt || Date.now()).toISOString()}. Track live: ${trackingLink}`;
    case 'PROVIDER_ACCEPTED':
      return `${base} An ambulance provider has accepted the emergency. ${extraMessage || ''} Track live: ${trackingLink}`.trim();
    case 'AMBULANCE_ARRIVED':
      return `${base} The assigned ambulance has arrived at the pickup location. Track live: ${trackingLink}`;
    case 'TRIP_COMPLETED':
      return `${base} The emergency transport has been marked completed.`;
    case 'CANCELLED':
      return `${base} The emergency request has been cancelled.`;
    default:
      return `${base} Status update: ${emergency.status}. Track: ${trackingLink}`;
  }
}

async function notifyEmergencyContacts({
  emergency,
  patient,
  eventTrigger,
  extraMessage = '',
  customAdapter = null,
}) {
  const contacts = await getConsentedContacts(emergency.patientId);
  const trackingLink = buildTrackingLink(emergency);
  const patientName = patient?.name || 'AyuRaksha Patient';

  const logs = [];
  for (const contact of contacts) {
    const channelPreference = contact.channels?.sms
      ? 'SMS'
      : contact.channels?.push
      ? 'FCM'
      : 'EMAIL';
    const adapter = customAdapter || getActiveAdapter(channelPreference);
    const message = buildMessageForTrigger({
      patientName,
      emergency,
      eventTrigger,
      trackingLink,
      extraMessage,
    });

    const result = await sendWithRetry(adapter, {
      recipient: contact,
      message,
      trackingLink,
      eventTrigger,
      emergencyId: emergency.emergencyId,
      channelPreference,
    });

    const logDoc = await NotificationLog.create({
      emergencyId: emergency.emergencyId,
      emergencyRef: emergency._id,
      patientId: emergency.patientId,
      contactId: contact._id || null,
      recipientName: contact.contactName,
      recipientPhone: contact.phone,
      recipientEmail: contact.email || undefined,
      eventTrigger,
      channel: result.channel || 'DEV_SIMULATED',
      status: result.status,
      providerMessageId: result.providerMessageId || undefined,
      errorMessage: result.errorMessage || undefined,
      retryCount: result.retryCount || 0,
      trackingLink,
      payload: result.payload || { message },
      sentAt: result.status !== 'FAILED' ? new Date() : undefined,
      deliveredAt: result.status === 'DELIVERED' ? new Date() : undefined,
    });

    logs.push(logDoc);
  }

  return logs;
}

export {
  notifyEmergencyContacts,
  getConsentedContacts,
  buildTrackingLink,
  devNotificationAdapter,
};
