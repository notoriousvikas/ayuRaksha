import { Alert, Linking } from 'react-native';
import { APP_CONFIG } from '../constants/config';

export async function dialPhoneNumber(phoneNumber: string, label?: string): Promise<void> {
  const cleaned = phoneNumber.replace(/[^\d+]/g, '');
  if (!cleaned) {
    Alert.alert('Invalid Number', 'No valid phone number is available to call.');
    return;
  }

  const url = `tel:${cleaned}`;
  try {
    const supported = await Linking.canOpenURL(url);
    if (supported) {
      await Linking.openURL(url);
    } else {
      Alert.alert(
        'Cannot Place Call',
        `Please dial ${label ? `${label} (${cleaned})` : cleaned} from your phone dialer.`
      );
    }
  } catch {
    Alert.alert('Dialer Error', `Unable to open the phone dialer for ${cleaned}.`);
  }
}

export async function callEmergencyHelpline(): Promise<void> {
  await dialPhoneNumber(APP_CONFIG.emergencyHelpline, 'National Emergency Helpline');
}
