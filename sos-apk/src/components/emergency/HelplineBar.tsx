import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { APP_CONFIG } from '../../constants/config';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { callEmergencyHelpline } from '../../utils/phone';

interface HelplineBarProps {
  compact?: boolean;
}

export function HelplineBar({ compact = false }: HelplineBarProps) {
  return (
    <Pressable
      onPress={callEmergencyHelpline}
      accessibilityRole="button"
      accessibilityLabel="Call national emergency helpline 112"
      style={({ pressed }) => [
        styles.container,
        compact && styles.compact,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.left}>
        <View style={styles.iconBox}>
          <Ionicons name="call" size={20} color={COLORS.primary} />
        </View>
        <View style={styles.textBlock}>
          <Text style={styles.title}>National Emergency Helpline</Text>
          <Text style={styles.subtitle}>Direct voice call to {APP_CONFIG.emergencyHelpline} (24x7)</Text>
        </View>
      </View>
      <View style={styles.badge}>
        <Text style={styles.badgeText}>CALL {APP_CONFIG.emergencyHelpline}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
  },
  compact: {
    paddingVertical: SPACING.sm + 2,
  },
  pressed: {
    opacity: 0.85,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: SPACING.sm,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
  },
  textBlock: {
    marginLeft: SPACING.md,
    flex: 1,
  },
  title: {
    ...TYPOGRAPHY.bodySemibold,
    color: COLORS.textPrimary,
  },
  subtitle: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },
  badge: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
  },
  badgeText: {
    ...TYPOGRAPHY.label,
    color: COLORS.textInverse,
  },
});
