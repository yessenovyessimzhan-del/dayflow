import React from 'react';
import { Platform, Pressable, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IOSIcon } from '@/components/ios-icon';
import { haptics } from '@/services/haptics';
import { usePlanner } from '@/store/planner-context';

interface FloatingAddButtonProps {
  onPress: () => void;
  color?: string;
  accessibilityLabel?: string;
}

export function FloatingAddButton({
  onPress,
  color,
  accessibilityLabel = 'Добавить',
}: FloatingAddButtonProps) {
  const { palette } = usePlanner();
  const insets = useSafeAreaInsets();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const bottomOffset =
    Platform.OS === 'ios'
      ? Math.max(insets.bottom + 64, 96)
      : Platform.OS === 'web'
        ? 92
        : 84;

  const buttonColor = color ?? palette.accent;

  return (
    <Animated.View style={[styles.wrapper, { bottom: bottomOffset }, animatedStyle]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPressIn={() => {
          scale.set(withSpring(0.92, { damping: 16, stiffness: 360 }));
        }}
        onPressOut={() => {
          scale.set(withSpring(1, { damping: 14, stiffness: 280 }));
        }}
        onPress={() => {
          haptics.light();
          onPress();
        }}
        style={[
          styles.button,
          {
            backgroundColor: buttonColor,
            shadowColor: buttonColor,
          },
        ]}>
        <IOSIcon name="plus" size={26} color="#FFFFFF" weight="semibold" />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    right: 20,
    zIndex: 50,
  },
  button: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.34,
    shadowRadius: 16,
    elevation: 8,
  },
});
