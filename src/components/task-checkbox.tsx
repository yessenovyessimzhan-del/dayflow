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
  const { palette } = usePlanner();
  const progress = useSharedValue(checked ? 1 : 0);
  const scale = useSharedValue(1);

  useEffect(() => {
    progress.value = withTiming(checked ? 1 : 0, { duration: 180 });
    if (checked) {
      scale.value = withSequence(
        withSpring(0.84, { damping: 14, stiffness: 360 }),
        withSpring(1.06, { damping: 12, stiffness: 320 }),
        withSpring(1, { damping: 16, stiffness: 280 })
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

  const boxStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: scale.value }],
      backgroundColor: interpolateColor(
        progress.value,
        [0, 1],
        ['transparent', fillColor]
      ),
      borderColor: interpolateColor(progress.value, [0, 1], [ringColor, fillColor]),
    };
  });

  const innerCheckStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: 0.65 + progress.value * 0.35 }],
  }));

  return (
    <Pressable
      onPress={onToggle}
      hitSlop={10}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      style={styles.hitTarget}>
      <Animated.View style={[styles.circle, boxStyle]}>
        <Animated.View style={innerCheckStyle}>
          <IOSIcon name="checkmark" size={13} color="#FFFFFF" weight="bold" />
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hitTarget: {
    paddingTop: 2,
    paddingRight: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  circle: {
    width: 23,
    height: 23,
    borderRadius: 12,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
