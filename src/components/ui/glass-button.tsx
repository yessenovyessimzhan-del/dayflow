import React from 'react';
import {
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { IOSIcon } from '@/components/ios-icon';
import { GlassSurface } from '@/components/ui/glass-surface';
import {
  ConcentricRadii,
  MinHitTarget,
  SpringPresets,
} from '@/constants/design-tokens';
import { Fonts } from '@/constants/theme';
import { haptics } from '@/services/haptics';
import { usePlanner } from '@/store/planner-context';
import type { AppIconName } from '@/types/planner';

export type GlassButtonVariant = 'glass' | 'primary' | 'tinted' | 'subtle' | 'danger';

interface GlassButtonProps {
  label?: string;
  icon?: AppIconName;
  iconFilled?: boolean;
  iconSize?: number;
  variant?: GlassButtonVariant;
  accentColor?: string;
  size?: 'sm' | 'md' | 'icon';
  radius?: number;
  disabled?: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export function GlassButton({
  label,
  icon,
  iconFilled = false,
  iconSize = 16,
  variant = 'glass',
  accentColor,
  size = 'md',
  radius = ConcentricRadii.pill,
  disabled = false,
  onPress,
  accessibilityLabel,
  style,
  textStyle,
}: GlassButtonProps) {
  const { palette, colorScheme } = usePlanner();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  const resolvedAccent = accentColor ?? palette.accent;

  const textColor =
    variant === 'primary'
      ? '#FFFFFF'
      : variant === 'danger'
        ? palette.red
        : variant === 'tinted'
          ? resolvedAccent
          : palette.text;

  const tintFill =
    variant === 'primary'
      ? resolvedAccent
      : variant === 'danger'
        ? palette.redSoft
        : variant === 'tinted'
          ? colorScheme === 'dark'
            ? `${resolvedAccent}2E`
            : `${resolvedAccent}1C`
          : variant === 'subtle'
            ? palette.inputBackground
            : undefined;

  const borderColor =
    variant === 'primary'
      ? 'rgba(255, 255, 255, 0.28)'
      : variant === 'tinted'
        ? `${resolvedAccent}4D`
        : variant === 'danger'
          ? `${palette.red}3A`
          : undefined;

  const padStyle: ViewStyle =
    size === 'icon'
      ? { width: MinHitTarget, height: MinHitTarget, paddingHorizontal: 0 }
      : size === 'sm'
        ? { minHeight: 36, paddingHorizontal: 13, paddingVertical: 7 }
        : { minHeight: 42, paddingHorizontal: 16, paddingVertical: 10 };

  return (
    <Animated.View style={[animatedStyle, disabled && styles.disabled, style]}>
      <Pressable
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        onPressIn={() => {
          scale.set(withSpring(0.97, SpringPresets.press));
        }}
        onPressOut={() => {
          scale.set(withSpring(1, SpringPresets.press));
        }}
        onPress={() => {
          haptics.light();
          onPress();
        }}>
        <GlassSurface
          level={variant === 'glass' ? 2 : 1}
          fast={variant !== 'glass'}
          interactive={variant === 'glass'}
          radius={radius}
          tintColor={tintFill}
          borderColor={borderColor}
          noShadow={variant === 'subtle'}
          contentStyle={[styles.inner, padStyle]}>
          {icon ? (
            <IOSIcon
              name={icon}
              size={iconSize}
              filled={iconFilled}
              color={textColor}
            />
          ) : null}
          {label ? (
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                size === 'sm' && styles.labelSm,
                { color: textColor },
                textStyle,
              ]}>
              {label}
            </Text>
          ) : null}
        </GlassSurface>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  label: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.15,
  },
  labelSm: {
    fontSize: 13,
  },
  disabled: {
    opacity: 0.45,
  },
});
