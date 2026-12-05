import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNetwork } from '../../context/NetworkContext';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { callEmergencyHelpline } from '../../utils/phone';

export function OfflineBanner() {
  const { isConnected } = useNetwork();

  if (isConnected) return null;

  return (
    <View style={styles.banner}>
      <View style={styles.left}>
        <Ionicons name="cloud-offline" size={18} color={COLORS.warningText} />
        <Text style={styles.text}>You are offline. Call 112 directly for urgent help.</Text>
      </View>
      <Pressable onPress={callEmergencyHelpline} style={styles.callChip}>
        <Text style={styles.callText}>Call 112</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.warningLight,
    borderBottomWidth: 1,
    borderBottomColor: '#FDE68A',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm + 2,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: SPACING.sm,
  },
  text: {
    ...TYPOGRAPHY.captionSemibold,
    color: COLORS.warningText,
    marginLeft: SPACING.sm,
    flex: 1,
  },
  callChip: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  callText: {
    ...TYPOGRAPHY.label,
    color: COLORS.textInverse,
  },
});
