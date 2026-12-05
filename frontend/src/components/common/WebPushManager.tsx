import { useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  enableWebPushNotifications,
  isWebPushConfigured,
  subscribeForegroundMessages,
} from '../../utils/fcm';

/**
 * Automatically syncs FCM Web Push token (when permission is already granted)
 * and displays incoming FCM push notifications as live in-app toasts.
 */
export default function WebPushManager() {
  const { isAuthenticated } = useAuth();
  const toast = useToast();

  useEffect(() => {
    if (!isAuthenticated || !isWebPushConfigured()) return;

    let unsubscribe: (() => void) | null = null;
    let cancelled = false;

    const handleServiceWorkerMessage = (event: MessageEvent) => {
      if (event.data?.type === 'AYURAKSHA_FCM_PUSH') {
        const title =
          event.data.payload?.notification?.title || 'AyuRaksha Emergency Alert';
        const body =
          event.data.payload?.notification?.body || 'New emergency notification received.';
        toast.warning(title, body);
      }
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleServiceWorkerMessage);
    }

    const init = async () => {
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        await enableWebPushNotifications().catch(() => {});
      }

      const unsub = await subscribeForegroundMessages((payload) => {
        const title = payload.notification?.title || 'AyuRaksha Emergency Alert';
        const body = payload.notification?.body || 'New emergency notification received.';
        toast.warning(title, body);
      });

      if (cancelled) {
        unsub();
      } else {
        unsubscribe = unsub;
      }
    };

    init();

    return () => {
      cancelled = true;
      if (unsubscribe) unsubscribe();
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleServiceWorkerMessage);
      }
    };
  }, [isAuthenticated, toast]);

  return null;
}
