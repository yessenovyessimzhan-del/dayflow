import React, { useEffect, useState } from 'react';
import {
  type LayoutChangeEvent,
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { GlassSurface } from '@/components/ui/glass-surface';
import {
  ConcentricRadii,
  getConcentricRadius,
  SpringPresets,
} from '@/constants/design-tokens';
import { Fonts } from '@/constants/theme';
import { haptics } from '@/services/haptics';
import { usePlanner } from '@/store/planner-context';

export interface SegmentOption<T extends string> {
  id: T;
  label: string;
}

interface GlassSegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
  pill?: boolean;
  style?: StyleProp<ViewStyle>;
}

const CONTAINER_PADDING = 4;

export function GlassSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  pill = true,
  style,
}: GlassSegmentedControlProps<T>) {
  const { palette, colorScheme } = usePlanner();
  const [trackWidth, setTrackWidth] = useState(0);

  const activeIndex = Math.max(
    0,
    options.findIndex((o) => o.id === value)
  );
  const count = Math.max(1, options.length);
  const segmentWidth = trackWidth > 0 ? (trackWidth - CONTAINER_PADDING * 2) / count : 0;

  const translateX = useSharedValue(0);

  useEffect(() => {
    if (segmentWidth <= 0) return;
    translateX.set(withSpring(activeIndex * segmentWidth, SpringPresets.fluid));
  }, [activeIndex, segmentWidth, translateX]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.get() }],
  }));

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - trackWidth) > 0.5) {
      setTrackWidth(w);
      const nextSeg = (w - CONTAINER_PADDING * 2) / count;
      translateX.set(activeIndex * nextSeg);
    }
  };

  const outerRadius = pill ? ConcentricRadii.pill : 16;
  const innerRadius = getConcentricRadius(outerRadius, CONTAINER_PADDING);

  return (
    <GlassSurface
      level={2}
      radius={outerRadius}
      tintColor={
        colorScheme === 'dark'
          ? 'rgba(28, 31, 40, 0.72)'
          : 'rgba(226, 234, 248, 0.55)'
      }
      noShadow
      style={style}>
      <View onLayout={handleLayout} style={styles.track}>
        {segmentWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.indicatorWrap,
              {
                width: segmentWidth,
                borderRadius: innerRadius,
              },
              indicatorStyle,
            ]}>
            <GlassSurface
              level={2}
              fast
              radius={innerRadius}
              tintColor={
                colorScheme === 'dark'
                  ? 'rgba(56, 61, 78, 0.92)'
                  : 'rgba(255, 255, 255, 0.94)'
              }
              borderColor={
                colorScheme === 'dark'
                  ? 'rgba(255, 255, 255, 0.2)'
                  : 'rgba(255, 255, 255, 0.92)'
              }
              style={styles.indicatorFill}
              contentStyle={styles.indicatorFill}
            />
          </Animated.View>
        ) : null}

        {options.map((opt) => {
          const isActive = opt.id === value;
          return (
            <Pressable
              key={opt.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              onPress={() => {
                if (opt.id !== value) {
                  haptics.selection();
                  onChange(opt.id);
                }
              }}
              style={styles.tabBtn}>
              <Text
                numberOfLines={1}
                style={[
                  styles.tabLabel,
                  {
                    color: isActive ? palette.text : palette.textSecondary,
                    fontWeight: isActive ? '600' : '500',
                  },
                ]}>
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: CONTAINER_PADDING,
    position: 'relative',
  },
  indicatorWrap: {
    position: 'absolute',
    top: CONTAINER_PADDING,
    bottom: CONTAINER_PADDING,
    left: CONTAINER_PADDING,
  },
  indicatorFill: {
    flex: 1,
  },
  tabBtn: {
    flex: 1,
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    zIndex: 2,
  },
  tabLabel: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    letterSpacing: -0.15,
  },
});
