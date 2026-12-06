import { router, Slot, usePathname } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { IOSIcon } from '@/components/ios-icon';
import { Fonts, MaxContentWidth, Radii } from '@/constants/theme';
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

export default function AppTabs() {
  const { palette } = usePlanner();
  const pathname = usePathname();

  return (
    <View style={styles.root}>
      <Slot />
      <View style={styles.barOuter}>
        <View
          style={[
            styles.barInner,
            {
              backgroundColor: palette.card,
              borderColor: palette.separator,
            },
          ]}>
          {TAB_ITEMS.map((item) => {
            const isFocused =
              item.href === '/'
                ? pathname === '/' || pathname === '/index'
                : pathname.startsWith(item.href);
            const color = isFocused ? palette.accent : palette.textSecondary;

            return (
              <Pressable
                key={item.name}
                onPress={() => router.replace(item.href)}
                style={({ pressed }) => [
                  styles.tabBtn,
                  isFocused && { backgroundColor: palette.accentSoft },
                  pressed && { opacity: 0.75 },
                ]}>
                <IOSIcon name={item.icon} size={19} filled={isFocused} color={color} />
                <Text style={[styles.tabLabel, { color }]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>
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
    bottom: 14,
    left: 16,
    right: 16,
    alignItems: 'center',
    pointerEvents: 'box-none',
  },
  barInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 6,
    borderRadius: Radii.xl,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 8,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: Radii.lg,
    gap: 3,
  },
  tabLabel: {
    fontFamily: Fonts.sans,
    fontSize: 11,
    fontWeight: '600',
  },
});
