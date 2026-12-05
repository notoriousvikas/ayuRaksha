import { EmergencyContact } from '../models/emergency-contact.model.js';
import { NotificationLog } from '../models/notification-log.model.js';
import { User } from '../../users/user.model.js';
import {
  getFirebaseMessaging,
  isFirebaseConfigured,
} from '../../../config/firebase.js';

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
 * Real Firebase Cloud Messaging (HTTP v1 via firebase-admin Service Account JSON).
 */
async function fcmNotificationAdapter({
  recipient,
  message,
  trackingLink,
  eventTrigger,
  emergencyId,
}) {
  const messaging = getFirebaseMessaging();
  if (!messaging) {
    throw new Error('Firebase Admin SDK is not configured.');
  }

  // Collect FCM device tokens from contact or matching registered AyuRaksha user
  const tokens = [];
  if (recipient.fcmToken) {
    tokens.push(recipient.fcmToken);
  }
  if (tokens.length === 0 && recipient.email) {
    const matchedUser = await User.findOne({ email: recipient.email })
      .select('+fcmTokens')
      .lean();
    if (matchedUser?.fcmTokens?.length) {
      tokens.push(...matchedUser.fcmTokens);
    }
  }

  if (tokens.length === 0) {
    throw new Error(
      `No FCM device token registered for emergency contact "${recipient.contactName}".`
    );
  }

  const uniqueTokens = [...new Set(tokens)];
  const titleMap = {
    SOS_CREATED: '🚨 AyuRaksha Emergency SOS Alert',
    PROVIDER_ACCEPTED: '🚑 Ambulance Accepted & Dispatched',
    AMBULANCE_ARRIVED: '📍 Ambulance Has Arrived',
    TRIP_COMPLETED: '✅ Emergency Transport Completed',
    CANCELLED: 'ℹ️ Emergency SOS Cancelled',
  };

  const fcmPayload = {
    notification: {
      title: titleMap[eventTrigger] || 'AyuRaksha Emergency Update',
      body: message,
    },
    data: {
      emergencyId: String(emergencyId),
      eventTrigger: String(eventTrigger),
      trackingLink: String(trackingLink || ''),
    },
    android: {
      priority: 'high',
      notification: {
        channelId: 'ayuraksha_emergency_sos',
        priority: 'max',
      },
    },
    webpush: {
      headers: { Urgency: 'high' },
      fcmOptions: { link: trackingLink || undefined },
    },
  };

  if (uniqueTokens.length === 1) {
    const messageId = await messaging.send({
      ...fcmPayload,
      token: uniqueTokens[0],
    });
    return {
      channel: 'FCM',
      status: 'SENT',
      providerMessageId: messageId,
      payload: { tokenCount: 1, eventTrigger, trackingLink },
    };
  }

  const batchResponse = await messaging.sendEachForMulticast({
    ...fcmPayload,
    tokens: uniqueTokens,
  });

  if (batchResponse.successCount === 0) {
    const firstError =
      batchResponse.responses.find((r) => !r.success)?.error?.message ||
      'All FCM tokens failed';
    throw new Error(firstError);
  }

  const firstSuccessId =
    batchResponse.responses.find((r) => r.success)?.messageId || null;

  return {
    channel: 'FCM',
    status: 'SENT',
    providerMessageId: firstSuccessId,
    payload: {
      tokenCount: uniqueTokens.length,
      successCount: batchResponse.successCount,
      failureCount: batchResponse.failureCount,
      eventTrigger,
      trackingLink,
    },
  };
}

/**
 * Production SMS adapter: supports Twilio or generic REST SMS gateway via env vars.
 */
async function smsNotificationAdapter({ recipient, message }) {
  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_FROM_NUMBER
  ) {
    const url = `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`;
    const auth = Buffer.from(
      `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`
    ).toString('base64');

    const body = new URLSearchParams({
      To: recipient.phone,
      From: process.env.TWILIO_FROM_NUMBER,
      Body: message,
    });

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.message || `Twilio returned HTTP ${response.status}`);
    }

    return {
      channel: 'SMS',
      status: data.status === 'delivered' ? 'DELIVERED' : 'SENT',
      providerMessageId: data.sid || null,
    };
  }

  if (!process.env.SMS_PROVIDER_URL || !process.env.SMS_API_KEY) {
    throw new Error(
      'SMS provider credentials (TWILIO_* or SMS_PROVIDER_URL + SMS_API_KEY) are not configured.'
    );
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

function getActiveAdapter(recipient) {
  // Never transmit real notifications during automated tests
  if (process.env.NODE_ENV === 'test') {
    return { adapter: devNotificationAdapter, channelPreference: 'DEV_SIMULATED' };
  }

  const mode = (process.env.NOTIFICATION_MODE || 'dev').toLowerCase();
  if (mode !== 'production') {
    return { adapter: devNotificationAdapter, channelPreference: 'DEV_SIMULATED' };
  }

  // Prefer FCM push if Firebase Admin is configured and contact allows push
  if (recipient.channels?.push !== false && isFirebaseConfigured() && (recipient.fcmToken || recipient.email)) {
    return { adapter: fcmNotificationAdapter, channelPreference: 'FCM' };
  }

  // Fallback to SMS if configured
  const hasSms = Boolean(
    (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER) ||
      (process.env.SMS_PROVIDER_URL && process.env.SMS_API_KEY)
  );
  if (recipient.channels?.sms !== false && hasSms) {
    return { adapter: smsNotificationAdapter, channelPreference: 'SMS' };
  }

  // If Firebase is configured even without explicit token, try FCM (will cleanly log FAILED if token missing)
  if (isFirebaseConfigured()) {
    return { adapter: fcmNotificationAdapter, channelPreference: 'FCM' };
  }

  return { adapter: devNotificationAdapter, channelPreference: 'DEV_SIMULATED' };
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
    channel: params.channelPreference || 'FCM',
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
      channels: { sms: true, email: false, push: true },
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
    const { adapter: selectedAdapter, channelPreference } = getActiveAdapter(contact);
    const adapter = customAdapter || selectedAdapter;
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
      channel: result.channel || channelPreference || 'DEV_SIMULATED',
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

/**
 * Send a direct FCM push notification to a registered user (e.g. ambulance provider owner or patient).
 */
async function sendPushToUser(userId, { title, body, data = {} }) {
  if (process.env.NODE_ENV === 'test') return { skipped: true, reason: 'test_mode' };
  const messaging = getFirebaseMessaging();
  if (!messaging) return { skipped: true, reason: 'firebase_not_configured' };

  const user = await User.findById(userId).select('+fcmTokens').lean();
  const tokens = [...new Set(user?.fcmTokens || [])];
  if (tokens.length === 0) return { skipped: true, reason: 'no_tokens' };

  const response = await messaging.sendEachForMulticast({
    tokens,
    notification: { title, body },
    data: Object.fromEntries(
      Object.entries(data).map(([k, v]) => [k, String(v ?? '')])
    ),
    android: { priority: 'high' },
    webpush: {
      headers: {
        Urgency: 'high',
        TTL: '60',
      },
      notification: {
        title,
        body,
        requireInteraction: true,
      },
    },
  });

  // Clean up permanently invalid tokens & collect errors/messageIds
  const invalidTokens = [];
  const messageIds = [];
  const errors = [];
  response.responses.forEach((r, idx) => {
    if (r.success) {
      messageIds.push(r.messageId);
    } else {
      const errMsg = `${r.error?.code || 'unknown'}: ${r.error?.message || 'failed'}`;
      errors.push(errMsg);
      console.warn('[FCM] Push delivery failed:', errMsg);
      if (
        r.error?.code === 'messaging/registration-token-not-registered' ||
        r.error?.code === 'messaging/invalid-registration-token'
      ) {
        invalidTokens.push(tokens[idx]);
      }
    }
  });
  if (invalidTokens.length > 0) {
    await User.updateOne(
      { _id: userId },
      { $pull: { fcmTokens: { $in: invalidTokens } } }
    ).catch(() => {});
  }

  return {
    successCount: response.successCount,
    failureCount: response.failureCount,
    messageIds,
    errors,
  };
}

export {
  notifyEmergencyContacts,
  sendPushToUser,
  getConsentedContacts,
  buildTrackingLink,
  devNotificationAdapter,
  fcmNotificationAdapter,
  smsNotificationAdapter,
};
