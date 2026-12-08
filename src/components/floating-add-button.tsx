import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IOSIcon } from '@/components/ios-icon';
import { SpringPresets } from '@/constants/design-tokens';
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
    transform: [{ scale: scale.get() }],
  }));

  const bottomOffset =
    Platform.OS === 'ios'
      ? Math.max(insets.bottom + 66, 98)
      : Platform.OS === 'web'
        ? 96
        : 86;

  const buttonColor = color ?? palette.accent;

  return (
    <Animated.View style={[styles.wrapper, { bottom: bottomOffset }, animatedStyle]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPressIn={() => {
          scale.set(withSpring(0.94, SpringPresets.press));
        }}
        onPressOut={() => {
          scale.set(withSpring(1, SpringPresets.snappy));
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
        <View pointerEvents="none" style={styles.specularRim} />
        <IOSIcon name="plus" size={26} color="#FFFFFF" weight="semibold" />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    right: 20,
    zIndex: 60,
  },
  button: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.34)',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.34,
    shadowRadius: 18,
    elevation: 8,
    overflow: 'hidden',
  },
  specularRim: {
    position: 'absolute',
    top: 1,
    left: 10,
    right: 10,
    height: 16,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
});
