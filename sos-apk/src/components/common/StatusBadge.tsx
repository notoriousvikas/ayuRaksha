import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../../theme/tokens';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
  dot?: boolean;
  style?: ViewStyle;
}

const TONE_MAP: Record<BadgeTone, { bg: string; text: string; dot: string }> = {
  success: { bg: COLORS.successLight, text: COLORS.successText, dot: COLORS.success },
  warning: { bg: COLORS.warningLight, text: COLORS.warningText, dot: COLORS.warning },
  danger: { bg: COLORS.primaryLight, text: COLORS.primaryDark, dot: COLORS.primary },
  info: { bg: COLORS.infoLight, text: COLORS.infoText, dot: COLORS.info },
  neutral: { bg: COLORS.surfaceSubtle, text: COLORS.textSecondary, dot: COLORS.textMuted },
};

export function StatusBadge({ label, tone = 'neutral', dot = false, style }: StatusBadgeProps) {
  const palette = TONE_MAP[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }, style]}>
      {dot ? <View style={[styles.dot, { backgroundColor: palette.dot }]} /> : null}
      <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: SPACING.sm + 2,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.full,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 6,
  },
  label: {
    ...TYPOGRAPHY.label,
  },
});
