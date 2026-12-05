import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { VerificationBadge } from '../../types';
import { COLORS, SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { BadgeTone, StatusBadge } from '../common/StatusBadge';

interface MedicalFieldRowProps {
  label: string;
  valueText: string | null;
  source: VerificationBadge;
  unavailableHint?: string;
}

const SOURCE_META: Record<VerificationBadge, { label: string; tone: BadgeTone }> = {
  VERIFIED: { label: 'Verified', tone: 'success' },
  PATIENT_REPORTED: { label: 'Patient-Reported', tone: 'info' },
  UNAVAILABLE: { label: 'Unavailable', tone: 'neutral' },
};

export function MedicalFieldRow({
  label,
  valueText,
  source,
  unavailableHint = 'Not recorded in MediVault — do not assume none.',
}: MedicalFieldRowProps) {
  const meta = SOURCE_META[source];

  return (
    <View style={styles.row}>
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <StatusBadge label={meta.label} tone={meta.tone} />
      </View>
      {valueText ? (
        <Text style={styles.value}>{valueText}</Text>
      ) : (
        <Text style={styles.unavailable}>{unavailableHint}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  label: {
    ...TYPOGRAPHY.captionSemibold,
    color: COLORS.textSecondary,
  },
  value: {
    ...TYPOGRAPHY.bodySemibold,
    color: COLORS.textPrimary,
  },
  unavailable: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textMuted,
    fontStyle: 'italic',
  },
});
