import { Platform } from 'react-native';

export const COLORS = {
  // Brand & Emergency Palette
  primary: '#DC2626', // Deep emergency red
  primaryDark: '#B91C1C',
  primaryPressed: '#991B1B',
  primaryLight: '#FEE2E2',
  primarySoft: '#FEF2F2',

  secondary: '#14213D', // Dark navy
  secondaryLight: '#1E3156',
  secondarySoft: '#EBF0F7',

  // Surfaces & Backgrounds
  background: '#F8FAFC', // Clean off-white
  surface: '#FFFFFF',
  surfaceSubtle: '#F1F5F9',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',

  // Text
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  textInverse: '#FFFFFF',

  // Semantic Status
  success: '#16A34A',
  successLight: '#DCFCE7',
  successText: '#166534',

  warning: '#D97706',
  warningLight: '#FEF3C7',
  warningText: '#92400E',

  danger: '#DC2626',
  dangerLight: '#FEE2E2',

  info: '#2563EB',
  infoLight: '#DBEAFE',
  infoText: '#1E40AF',

  // Overlay
  overlay: 'rgba(15, 23, 42, 0.55)',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  full: 9999,
} as const;

export const TYPOGRAPHY = {
  hero: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
  },
  h1: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700' as const,
    letterSpacing: -0.3,
  },
  h2: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
  },
  h3: {
    fontSize: 17,
    lineHeight: 23,
    fontWeight: '600' as const,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400' as const,
  },
  bodyMedium: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500' as const,
  },
  bodySemibold: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600' as const,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400' as const,
  },
  captionSemibold: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600' as const,
  },
  label: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600' as const,
    letterSpacing: 0.4,
  },
} as const;

export const SHADOWS = {
  card: Platform.select({
    android: {
      elevation: 2,
    },
    default: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
    },
  }),
  elevated: Platform.select({
    android: {
      elevation: 6,
    },
    default: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.12,
      shadowRadius: 12,
    },
  }),
  sos: Platform.select({
    android: {
      elevation: 10,
    },
    default: {
      shadowColor: '#DC2626',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.35,
      shadowRadius: 18,
    },
  }),
} as const;
