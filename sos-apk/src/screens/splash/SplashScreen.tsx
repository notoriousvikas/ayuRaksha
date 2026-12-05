import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { APP_CONFIG } from '../../constants/config';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../../theme/tokens';

export function SplashScreen() {
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.94);

  useEffect(() => {
    opacity.value = withTiming(1, { duration: 450 });
    scale.value = withTiming(1, { duration: 450 });
  }, [opacity, scale]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.center, animStyle]}>
        <View style={styles.logoMark}>
          <Ionicons name="shield-checkmark" size={44} color={COLORS.textInverse} />
        </View>
        <Text style={styles.brand}>{APP_CONFIG.appName}</Text>
        <Text style={styles.tagline}>{APP_CONFIG.tagline}</Text>
        <Text style={styles.ecosystem}>MediVault – AyuRaksha Emergency Companion</Text>
      </Animated.View>

      <View style={styles.footer}>
        <ActivityIndicator size="small" color={COLORS.primary} />
        <Text style={styles.loadingText}>Checking session & safety services...</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.xxxl * 2,
    paddingHorizontal: SPACING.xl,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoMark: {
    width: 88,
    height: 88,
    borderRadius: RADIUS.xl,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xl,
  },
  brand: {
    ...TYPOGRAPHY.hero,
    color: COLORS.secondary,
  },
  tagline: {
    ...TYPOGRAPHY.h3,
    color: COLORS.primary,
    marginTop: SPACING.xs,
    textAlign: 'center',
  },
  ecosystem: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textMuted,
    marginTop: SPACING.sm,
    textAlign: 'center',
  },
  footer: {
    alignItems: 'center',
  },
  loadingText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: SPACING.sm,
  },
});
