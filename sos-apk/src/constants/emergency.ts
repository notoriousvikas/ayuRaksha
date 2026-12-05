import { BookingStatus, EmergencyTypeOption } from '../types';

export const EMERGENCY_TYPES: EmergencyTypeOption[] = [
  {
    id: 'ROAD_ACCIDENT',
    label: 'Road Accident',
    description: 'Road crash, trauma, or vehicle collision',
    icon: 'warning',
  },
  {
    id: 'HEART_ATTACK_CHEST_PAIN',
    label: 'Heart Attack / Chest Pain',
    description: 'Severe chest pressure, palpitations, or cardiac distress',
    icon: 'heart',
  },
  {
    id: 'BREATHING_DIFFICULTY',
    label: 'Breathing Difficulty',
    description: 'Shortness of breath, asthma attack, or choking',
    icon: 'pulse',
  },
  {
    id: 'INJURY_BLEEDING',
    label: 'Injury / Bleeding',
    description: 'Severe wound, fall, fracture, or active bleeding',
    icon: 'medkit',
  },
  {
    id: 'UNCONSCIOUSNESS',
    label: 'Unconsciousness',
    description: 'Fainting, unresponsive, collapse, or seizure',
    icon: 'flash',
  },
  {
    id: 'OTHER_MEDICAL_EMERGENCY',
    label: 'Other Medical Emergency',
    description: 'Any other urgent medical assistance needed',
    icon: 'alert-circle',
  },
];

export const TERMINAL_BOOKING_STATUSES: BookingStatus[] = [
  'COMPLETED',
  'CANCELLED',
  'EXPIRED',
  'NO_PROVIDER_AVAILABLE',
];

export function isTerminalBookingStatus(status?: string | null): boolean {
  return Boolean(
    status &&
      ['COMPLETED', 'CANCELLED', 'EXPIRED', 'NO_PROVIDER_AVAILABLE', 'NO_PROVIDER'].includes(
        status
      )
  );
}

export const BOOKING_TIMELINE_STEPS: Array<{
  status: BookingStatus;
  label: string;
  shortLabel: string;
}> = [
  { status: 'REQUESTED', label: 'SOS Requested', shortLabel: 'Requested' },
  { status: 'SEARCHING', label: 'Searching Nearby Ambulances', shortLabel: 'Searching' },
  { status: 'PROVIDER_NOTIFIED', label: 'Providers Notified', shortLabel: 'Notified' },
  { status: 'ACCEPTED', label: 'Provider Accepted', shortLabel: 'Accepted' },
  { status: 'DISPATCHED', label: 'Ambulance Dispatched', shortLabel: 'Dispatched' },
  { status: 'ON_THE_WAY', label: 'On The Way', shortLabel: 'On the way' },
  { status: 'ARRIVED', label: 'Arrived at Pickup', shortLabel: 'Arrived' },
  { status: 'PICKED_UP', label: 'Patient Picked Up', shortLabel: 'Picked up' },
  { status: 'COMPLETED', label: 'Emergency Completed', shortLabel: 'Completed' },
];

export const ONBOARDING_SLIDES = [
  {
    key: 'emergency',
    title: 'Emergency Assistance',
    subtitle: 'Request help with one tap.',
    description:
      'Press and hold the SOS trigger to request immediate ambulance dispatch with built-in safeguards against accidental taps.',
    icon: 'shield-checkmark' as const,
    accent: '#DC2626',
  },
  {
    key: 'location',
    title: 'Live Location Sharing',
    subtitle: 'Share your location with emergency responders.',
    description:
      'Transmit your live GPS coordinates only during an active, consented emergency so ambulances can reach you faster.',
    icon: 'location' as const,
    accent: '#14213D',
  },
  {
    key: 'medivault',
    title: 'Connected Healthcare',
    subtitle: 'Access your emergency medical information through MediVault.',
    description:
      'Keep your verified blood group, allergies, emergency contacts, and MediVault QR Medical ID ready for responders.',
    icon: 'medical' as const,
    accent: '#16A34A',
  },
];

export function getEmergencyTypeLabel(type: string): string {
  const found = EMERGENCY_TYPES.find((t) => t.id === type);
  if (found) return found.label;
  if (type === 'ACCIDENT') return 'Road Accident';
  if (type === 'CARDIAC_EMERGENCY') return 'Heart Attack / Chest Pain';
  if (type === 'MEDICAL_EMERGENCY') return 'Other Medical Emergency';
  return 'Medical Emergency';
}

export function getBookingStatusLabel(status: BookingStatus | string): string {
  const step = BOOKING_TIMELINE_STEPS.find((s) => s.status === status);
  if (step) return step.label;
  if (status === 'CANCELLED') return 'Cancelled';
  if (status === 'EXPIRED') return 'Expired';
  if (status === 'NO_PROVIDER_AVAILABLE' || status === 'NO_PROVIDER') {
    return 'No Provider Available';
  }
  return status;
}
