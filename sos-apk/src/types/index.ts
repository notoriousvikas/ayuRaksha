import type { NavigatorScreenParams } from '@react-navigation/native';

export type UserRole = 'patient' | 'doctor' | 'admin' | 'provider' | 'driver' | 'paramedic';

export interface EmergencyContact {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  email?: string;
  isPrimary?: boolean;
  notificationConsent?: boolean;
}

export interface PrimaryPhysician {
  name?: string;
  phone?: string;
  hospital?: string;
}

export interface EmergencyInfo {
  criticalConditions: string[];
  notes?: string;
  organDonor?: boolean;
  primaryPhysician?: PrimaryPhysician;
  insuranceInfo?: {
    provider?: string;
    policyNumber?: string;
  };
  isEnabled?: boolean;
}

export interface UserLocation {
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  isAllowed?: boolean;
  updatedAt?: string;
}

export interface MediVaultUser {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  age?: number;
  bloodGroup?: string;
  emergencyContacts: Array<{
    name?: string;
    relationship?: string;
    phone?: string;
  }>;
  allergies: string[];
  emergencyToken?: string;
  emergencyInfo?: EmergencyInfo;
  location?: UserLocation;
  isVerified?: boolean;
  verificationStatus?: 'pending' | 'verified' | 'rejected' | 'none';
  createdAt?: string;
  updatedAt?: string;
}

export type EmergencyType =
  | 'ROAD_ACCIDENT'
  | 'HEART_ATTACK_CHEST_PAIN'
  | 'BREATHING_DIFFICULTY'
  | 'INJURY_BLEEDING'
  | 'UNCONSCIOUSNESS'
  | 'OTHER_MEDICAL_EMERGENCY';

export interface EmergencyTypeOption {
  id: EmergencyType;
  label: string;
  description: string;
  icon: string;
}

export type BookingStatus =
  | 'REQUESTED'
  | 'SEARCHING'
  | 'PROVIDER_NOTIFIED'
  | 'ACCEPTED'
  | 'DISPATCHED'
  | 'ON_THE_WAY'
  | 'ARRIVED'
  | 'PICKED_UP'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'NO_PROVIDER_AVAILABLE';

export type SearchPhase =
  | 'SEARCHING'
  | 'REQUEST_SENT'
  | 'WAITING_PROVIDER'
  | 'NO_PROVIDER'
  | 'CONFIRMED'
  | 'SERVICE_UNAVAILABLE';

export type AmbulanceCategory = 'BLS' | 'ALS' | 'ICU' | 'NEONATAL' | 'PATIENT_TRANSPORT';

export interface Coordinates {
  latitude: number;
  longitude: number;
  accuracy?: number | null;
  heading?: number | null;
  speed?: number | null;
  timestamp?: number;
}

export interface ResolvedLocation extends Coordinates {
  formattedAddress?: string;
  city?: string;
  state?: string;
  postalCode?: string;
}

export interface AmbulanceProvider {
  id: string;
  name: string;
  vehicleNumber: string;
  category: AmbulanceCategory;
  driverName?: string;
  driverPhone?: string;
  contactAuthorized?: boolean;
  distanceKm?: number;
  etaMinutes?: number;
  currentLocation?: Coordinates;
  hospitalAffiliation?: string;
}

export interface ArrivalVerificationInfo {
  isVerified: boolean;
  verifiedAt?: string;
  gpsDistanceMeters?: number;
  staffConfirmed?: boolean;
  notes?: string;
}

export interface EmergencyBooking {
  id: string;
  mongoId?: string;
  emergencyType: EmergencyType;
  status: BookingStatus;
  priority?: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  requiredAmbulanceType?: AmbulanceCategory;
  createdAt: string;
  updatedAt: string;
  pickupLocation?: ResolvedLocation | null;
  manualAddress?: string;
  notes?: string;
  searchRadiusKm: number;
  matchedProvidersCount?: number;
  provider?: AmbulanceProvider;
  etaMinutes?: number;
  routeCoordinates?: Coordinates[];
  contactsNotified?: boolean;
  notifiedContactCount?: number;
  arrivalVerification?: ArrivalVerificationInfo;
  isMock?: boolean;
  statusTimestamps?: Partial<Record<BookingStatus, string>>;
}

export type VerificationBadge = 'VERIFIED' | 'PATIENT_REPORTED' | 'UNAVAILABLE';

export interface MedicalIdField<T> {
  value: T | null;
  source: VerificationBadge;
}

export interface EmergencyMedicalProfile {
  fullName: string;
  age: MedicalIdField<number>;
  bloodGroup: MedicalIdField<string>;
  allergies: MedicalIdField<string[]>;
  conditions: MedicalIdField<string[]>;
  medications: MedicalIdField<string[]>;
  surgeries: MedicalIdField<string[]>;
  emergencyContacts: EmergencyContact[];
  notes?: string;
  organDonor?: boolean;
  primaryPhysician?: PrimaryPhysician;
  emergencyToken?: string;
  qrProfileUrl?: string;
  lastSyncedAt?: string;
}

export interface NotificationSettings {
  emergencyUpdates: boolean;
  ambulanceArrivalAlerts: boolean;
  emergencyContactAlerts: boolean;
  hideMedicalDetailsOnLockScreen: boolean;
}

// Navigation Param Lists
export type RootStackParamList = {
  Splash: undefined;
  Onboarding: undefined;
  AuthStack: NavigatorScreenParams<AuthStackParamList> | undefined;
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  SosActivation: { initialType?: EmergencyType } | undefined;
  SearchingAmbulance: { bookingId?: string; emergencyType: EmergencyType; notes?: string };
  AmbulanceConfirmed: { bookingId: string };
  LiveTracking: { bookingId: string };
  EmergencyContacts: undefined;
  EmergencyDetail: { bookingId: string };
};

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
  ForgotPassword: { email?: string } | undefined;
  OtpVerification: { email: string; purpose: 'reset' | 'verify' };
};

export type MainTabParamList = {
  Home: undefined;
  Emergencies: undefined;
  Dispatch: undefined;
  MedicalId: undefined;
  Profile: undefined;
};
