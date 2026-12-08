import { router, Slot, usePathname } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { IOSIcon } from '@/components/ios-icon';
import { GlassSurface } from '@/components/ui/glass-surface';
import { ConcentricRadii, SpringPresets } from '@/constants/design-tokens';
import { Fonts, MaxContentWidth } from '@/constants/theme';
import { haptics } from '@/services/haptics';
import { usePlanner } from '@/store/planner-context';
import type { AppIconName } from '@/types/planner';

const TAB_ITEMS: {
  name: string;
  href: '/' | '/timeline' | '/lists' | '/notes';
  label: string;
  icon: AppIconName;
}[] = [
  { name: 'index', href: '/', label: 'Сегодня', icon: 'star' },
  { name: 'timeline', href: '/timeline', label: 'Таймлайн', icon: 'calendar' },
  { name: 'lists', href: '/lists', label: 'Списки', icon: 'list' },
  { name: 'notes', href: '/notes', label: 'Заметки', icon: 'note' },
];

function FloatingTabItem({
  item,
  isFocused,
  onPress,
}: {
  item: (typeof TAB_ITEMS)[number];
  isFocused: boolean;
  onPress: () => void;
}) {
  const { palette, colorScheme } = usePlanner();
  const scale = useSharedValue(1);
  const color = isFocused ? palette.accent : palette.textSecondary;

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  return (
    <Animated.View style={[styles.tabFlex, animStyle]}>
      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected: isFocused }}
        onPressIn={() => {
          scale.set(withSpring(0.96, SpringPresets.press));
        }}
        onPressOut={() => {
          scale.set(withSpring(1, SpringPresets.press));
        }}
        onPress={onPress}
        style={[
          styles.tabBtn,
          isFocused && {
            backgroundColor:
              colorScheme === 'dark'
                ? 'rgba(59, 151, 255, 0.2)'
                : 'rgba(0, 122, 255, 0.12)',
          },
        ]}>
        <IOSIcon name={item.icon} size={19} filled={isFocused} color={color} />
        <Text style={[styles.tabLabel, { color, fontWeight: isFocused ? '600' : '500' }]}>
          {item.label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

export default function AppTabs() {
  const pathname = usePathname();

  return (
    <View style={styles.root}>
      <Slot />
      <View pointerEvents="box-none" style={styles.barOuter}>
        <GlassSurface
          level={2}
          interactive
          radius={ConcentricRadii.pill}
          style={styles.barShell}
          contentStyle={styles.barInner}>
          {TAB_ITEMS.map((item) => {
            const isFocused =
              item.href === '/'
                ? pathname === '/' || pathname === '/index'
                : pathname.startsWith(item.href);

            return (
              <FloatingTabItem
                key={item.name}
                item={item}
                isFocused={isFocused}
                onPress={() => {
                  haptics.selection();
                  router.replace(item.href);
                }}
              />
            );
          })}
        </GlassSurface>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  barOuter: {
    position: 'absolute',
    bottom: 18,
    left: 18,
    right: 18,
    alignItems: 'center',
    zIndex: 40,
  },
  barShell: {
    width: '100%',
    maxWidth: Math.min(MaxContentWidth, 460),
  },
  barInner: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 6,
    gap: 4,
  },
  tabFlex: {
    flex: 1,
  },
  tabBtn: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: ConcentricRadii.pill,
    gap: 3,
  },
  tabLabel: {
    fontFamily: Fonts.sans,
    fontSize: 11,
    letterSpacing: -0.1,
  },
});
