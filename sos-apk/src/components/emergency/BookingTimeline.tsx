import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BOOKING_TIMELINE_STEPS } from '../../constants/emergency';
import { BookingStatus } from '../../types';
import { COLORS, SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { formatTimeOnly } from '../../utils/formatters';

interface BookingTimelineProps {
  currentStatus: BookingStatus;
  statusTimestamps?: Partial<Record<BookingStatus, string>>;
}

export function BookingTimeline({ currentStatus, statusTimestamps }: BookingTimelineProps) {
  const currentIndex = BOOKING_TIMELINE_STEPS.findIndex((s) => s.status === currentStatus);
  const isCancelled =
    currentStatus === 'CANCELLED' ||
    currentStatus === 'EXPIRED' ||
    currentStatus === 'NO_PROVIDER_AVAILABLE';

  return (
    <View style={styles.container}>
      {BOOKING_TIMELINE_STEPS.map((step, index) => {
        const isDone = !isCancelled && currentIndex > index;
        const isCurrent = !isCancelled && currentIndex === index;
        const isLast = index === BOOKING_TIMELINE_STEPS.length - 1;
        const ts = statusTimestamps?.[step.status];

        return (
          <View key={step.status} style={styles.row}>
            <View style={styles.indicatorCol}>
              <View
                style={[
                  styles.dot,
                  isDone && styles.dotDone,
                  isCurrent && styles.dotCurrent,
                ]}
              >
                {isDone ? (
                  <Ionicons name="checkmark" size={12} color={COLORS.textInverse} />
                ) : isCurrent ? (
                  <View style={styles.innerCurrentDot} />
                ) : null}
              </View>
              {!isLast ? (
                <View style={[styles.line, isDone && styles.lineDone]} />
              ) : null}
            </View>

            <View style={styles.textCol}>
              <View style={styles.labelRow}>
                <Text
                  style={[
                    styles.label,
                    (isDone || isCurrent) && styles.labelActive,
                    isCurrent && styles.labelCurrent,
                  ]}
                >
                  {step.label}
                </Text>
                {ts ? <Text style={styles.time}>{formatTimeOnly(ts)}</Text> : null}
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: SPACING.xs,
  },
  row: {
    flexDirection: 'row',
    minHeight: 36,
  },
  indicatorCol: {
    width: 26,
    alignItems: 'center',
  },
  dot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotDone: {
    borderColor: COLORS.success,
    backgroundColor: COLORS.success,
  },
  dotCurrent: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  innerCurrentDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
  },
  line: {
    width: 2,
    flex: 1,
    backgroundColor: COLORS.border,
    marginVertical: 2,
  },
  lineDone: {
    backgroundColor: COLORS.success,
  },
  textCol: {
    flex: 1,
    paddingLeft: SPACING.md,
    paddingBottom: SPACING.md,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textMuted,
  },
  labelActive: {
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  labelCurrent: {
    color: COLORS.primary,
  },
  time: {
    ...TYPOGRAPHY.label,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
});
