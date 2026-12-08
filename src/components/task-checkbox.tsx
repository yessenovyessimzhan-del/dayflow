import React, { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { IOSIcon } from '@/components/ios-icon';
import { SpringPresets } from '@/constants/design-tokens';
import { usePlanner } from '@/store/planner-context';
import type { Priority } from '@/types/planner';

interface TaskCheckboxProps {
  checked: boolean;
  priority: Priority;
  accentColor?: string;
  onToggle: () => void;
}

export function TaskCheckbox({
  checked,
  priority,
  accentColor,
  onToggle,
}: TaskCheckboxProps) {
  const { palette, colorScheme } = usePlanner();
  const progress = useSharedValue(checked ? 1 : 0);
  const scale = useSharedValue(1);

  useEffect(() => {
    progress.set(withTiming(checked ? 1 : 0, { duration: 200 }));
    if (checked) {
      scale.set(
        withSequence(
          withSpring(0.84, SpringPresets.press),
          withSpring(1.08, SpringPresets.snappy),
          withSpring(1, SpringPresets.fluid)
        )
      );
    }
  }, [checked, progress, scale]);

  const ringColor =
    priority === 'high'
      ? palette.red
      : priority === 'medium'
        ? palette.orange
        : priority === 'low'
          ? palette.accent
          : (accentColor ?? palette.textTertiary);

  const fillColor = accentColor ?? palette.accent;
  const idleBg =
    colorScheme === 'dark' ? 'rgba(255, 255, 255, 0.04)' : 'rgba(255, 255, 255, 0.55)';

  const boxStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
    backgroundColor: interpolateColor(progress.get(), [0, 1], [idleBg, fillColor]),
    borderColor: interpolateColor(progress.get(), [0, 1], [ringColor, fillColor]),
  }));

  const innerCheckStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scale: 0.6 + progress.get() * 0.4 }],
  }));

  return (
    <Pressable
      onPress={onToggle}
      hitSlop={10}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      style={styles.hitTarget}>
      <Animated.View
        style={[
          styles.circle,
          checked && {
            shadowColor: fillColor,
            shadowOffset: { width: 0, height: 3 },
            shadowOpacity: 0.34,
            shadowRadius: 7,
          },
          boxStyle,
        ]}>
        <Animated.View style={innerCheckStyle}>
          <IOSIcon name="checkmark" size={13} color="#FFFFFF" weight="bold" />
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hitTarget: {
    width: 34,
    height: 34,
    marginLeft: -5,
    marginTop: -4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  circle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.75,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
