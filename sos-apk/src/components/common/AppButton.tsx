import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  ViewStyle,
  TextStyle,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../../theme/tokens';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';

interface AppButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  fullWidth?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  accessibilityLabel?: string;
}

export function AppButton({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  fullWidth = true,
  style,
  textStyle,
  accessibilityLabel,
}: AppButtonProps) {
  const isDisabled = disabled || loading;

  const getContainerStyle = (pressed: boolean): ViewStyle[] => {
    const base: ViewStyle[] = [styles.base, fullWidth ? styles.fullWidth : styles.inline];

    switch (variant) {
      case 'primary':
        base.push({
          backgroundColor: pressed ? COLORS.primaryPressed : COLORS.primary,
        });
        break;
      case 'secondary':
        base.push({
          backgroundColor: pressed ? '#0D172B' : COLORS.secondary,
        });
        break;
      case 'danger':
        base.push({
          backgroundColor: pressed ? COLORS.primaryPressed : COLORS.danger,
        });
        break;
      case 'outline':
        base.push({
          backgroundColor: pressed ? COLORS.surfaceSubtle : COLORS.surface,
          borderWidth: 1.5,
          borderColor: COLORS.borderStrong,
        });
        break;
      case 'ghost':
        base.push({
          backgroundColor: pressed ? COLORS.surfaceSubtle : 'transparent',
        });
        break;
    }

    if (isDisabled) {
      base.push(styles.disabled);
    }
    if (style) base.push(style);
    return base;
  };

  const textColor =
    variant === 'outline' || variant === 'ghost' ? COLORS.secondary : COLORS.textInverse;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      style={({ pressed }) => getContainerStyle(pressed)}
    >
      {loading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : (
        <View style={styles.content}>
          {icon ? (
            <Ionicons name={icon} size={20} color={textColor} style={styles.icon} />
          ) : null}
          <Text style={[styles.text, { color: textColor }, textStyle]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullWidth: {
    width: '100%',
  },
  inline: {
    alignSelf: 'flex-start',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    marginRight: SPACING.sm,
  },
  text: {
    ...TYPOGRAPHY.bodySemibold,
  },
  disabled: {
    opacity: 0.5,
  },
});
