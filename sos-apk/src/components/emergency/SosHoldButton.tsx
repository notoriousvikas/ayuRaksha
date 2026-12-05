import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { APP_CONFIG } from '../../constants/config';
import { COLORS, SHADOWS, SPACING, TYPOGRAPHY } from '../../theme/tokens';

interface SosHoldButtonProps {
  onTrigger: () => void;
  disabled?: boolean;
  hasActiveEmergency?: boolean;
}

const BUTTON_SIZE = 196;

export function SosHoldButton({
  onTrigger,
  disabled = false,
  hasActiveEmergency = false,
}: SosHoldButtonProps) {
  const [holding, setHolding] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);

  const pulseScale = useSharedValue(1);
  const pulseOpacity = useSharedValue(0.32);
  const pressScale = useSharedValue(1);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const triggeredRef = useRef(false);

  useEffect(() => {
    pulseScale.value = withRepeat(
      withSequence(
        withTiming(1.16, { duration: 1400, easing: Easing.out(Easing.ease) }),
        withTiming(1, { duration: 1400, easing: Easing.in(Easing.ease) })
      ),
      -1,
      false
    );
    pulseOpacity.value = withRepeat(
      withSequence(withTiming(0.08, { duration: 1400 }), withTiming(0.32, { duration: 1400 })),
      -1,
      false
    );
  }, [pulseOpacity, pulseScale]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const clearHold = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setHolding(false);
    setProgressPercent(0);
    pressScale.value = withTiming(1, { duration: 140 });
  };

  const handlePressIn = () => {
    if (disabled) return;
    triggeredRef.current = false;
    setHolding(true);
    pressScale.value = withTiming(0.95, { duration: 120 });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

    const startTime = Date.now();
    const duration = APP_CONFIG.sosHoldDurationMs;

    timerRef.current = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / duration) * 100));
      setProgressPercent(pct);

      if (elapsed >= duration && !triggeredRef.current) {
        triggeredRef.current = true;
        clearHold();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
        onTrigger();
      }
    }, 40);
  };

  const handlePressOut = () => {
    if (!triggeredRef.current) {
      clearHold();
    }
  };

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
    opacity: pulseOpacity.value,
  }));

  const buttonAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  return (
    <View style={styles.wrapper}>
      <View style={styles.ringContainer}>
        <Animated.View style={[styles.pulseRing, pulseStyle]} />
        <View style={styles.outerRing}>
          <Animated.View style={buttonAnimatedStyle}>
            <Pressable
              onPressIn={handlePressIn}
              onPressOut={handlePressOut}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityLabel="Hold for SOS emergency assistance"
              accessibilityHint="Press and hold for 1.5 seconds to activate SOS"
              style={[
                styles.button,
                holding && styles.buttonHolding,
                disabled && styles.buttonDisabled,
              ]}
            >
              <Ionicons
                name={hasActiveEmergency ? 'radio' : 'alert-circle'}
                size={40}
                color={COLORS.textInverse}
              />
              <Text style={styles.sosTitle}>
                {holding ? `${progressPercent}%` : hasActiveEmergency ? 'ACTIVE SOS' : 'HOLD FOR SOS'}
              </Text>
              <Text style={styles.sosSub}>
                {holding ? 'Keep holding...' : 'Hold 1.5 sec'}
              </Text>
            </Pressable>
          </Animated.View>
        </View>
      </View>

      {holding ? (
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
        </View>
      ) : null}

      <Text style={styles.helperText}>
        Press and hold to request emergency assistance.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.md,
  },
  ringContainer: {
    width: BUTTON_SIZE + 44,
    height: BUTTON_SIZE + 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
    width: BUTTON_SIZE + 36,
    height: BUTTON_SIZE + 36,
    borderRadius: (BUTTON_SIZE + 36) / 2,
    backgroundColor: COLORS.primary,
  },
  outerRing: {
    width: BUTTON_SIZE + 18,
    height: BUTTON_SIZE + 18,
    borderRadius: (BUTTON_SIZE + 18) / 2,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: '#FCA5A5',
    ...SHADOWS.sos,
  },
  buttonHolding: {
    backgroundColor: COLORS.primaryDark,
    borderColor: COLORS.textInverse,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  sosTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: COLORS.textInverse,
    letterSpacing: 0.6,
    marginTop: SPACING.xs,
  },
  sosSub: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FEE2E2',
    marginTop: 2,
  },
  progressTrack: {
    width: 180,
    height: 6,
    backgroundColor: COLORS.primaryLight,
    borderRadius: 4,
    overflow: 'hidden',
    marginTop: SPACING.md,
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
  },
  helperText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: SPACING.md,
    maxWidth: 260,
  },
});
