import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';

import { IOSIcon } from '@/components/ios-icon';
import { GlassSurface } from '@/components/ui/glass-surface';
import {
  AmbientCanvasTokens,
  ConcentricRadii,
  getConcentricRadius,
} from '@/constants/design-tokens';
import { Fonts } from '@/constants/theme';
import { haptics } from '@/services/haptics';
import { usePlanner } from '@/store/planner-context';
import type { AppIconName } from '@/types/planner';

export interface ContextMenuItem {
  id: string;
  label: string;
  icon?: AppIconName;
  iconFilled?: boolean;
  shortcut?: string;
  destructive?: boolean;
  onPress: () => void;
}

interface GlassContextMenuProps {
  visible: boolean;
  title?: string;
  subtitle?: string;
  items: ContextMenuItem[];
  onClose: () => void;
}

export function GlassContextMenu({
  visible,
  title,
  subtitle,
  items,
  onClose,
}: GlassContextMenuProps) {
  const { palette, colorScheme } = usePlanner();
  const scrim = AmbientCanvasTokens[colorScheme].scrim;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}>
      <Animated.View
        entering={FadeIn.duration(160)}
        style={[styles.backdrop, { backgroundColor: scrim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <Animated.View
          entering={ZoomIn.springify().damping(22).stiffness(320)}
          style={styles.menuWrap}>
          <GlassSurface
            level={3}
            radius={ConcentricRadii.panel}
            contentStyle={styles.menuInner}>
            {title ? (
              <View
                style={[
                  styles.menuHeader,
                  { borderBottomColor: palette.separator },
                ]}>
                <Text numberOfLines={1} style={[styles.menuTitle, { color: palette.text }]}>
                  {title}
                </Text>
                {subtitle ? (
                  <Text
                    numberOfLines={1}
                    style={[styles.menuSubtitle, { color: palette.textSecondary }]}>
                    {subtitle}
                  </Text>
                ) : null}
              </View>
            ) : null}

            <View style={styles.itemsList}>
              {items.map((item) => {
                const color = item.destructive ? palette.red : palette.text;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      haptics.selection();
                      onClose();
                      item.onPress();
                    }}
                    style={({ pressed }) => [
                      styles.menuRow,
                      {
                        borderRadius: getConcentricRadius(ConcentricRadii.panel, 8),
                      },
                      pressed && {
                        backgroundColor: item.destructive
                          ? palette.redSoft
                          : palette.inputBackground,
                      },
                    ]}>
                    <View style={styles.rowLeft}>
                      {item.icon ? (
                        <IOSIcon
                          name={item.icon}
                          size={17}
                          filled={item.iconFilled}
                          color={item.destructive ? palette.red : palette.accent}
                        />
                      ) : null}
                      <Text style={[styles.rowLabel, { color }]}>{item.label}</Text>
                    </View>

                    {item.shortcut ? (
                      <Text style={[styles.shortcut, { color: palette.textTertiary }]}>
                        {item.shortcut}
                      </Text>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </GlassSurface>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  menuWrap: {
    width: '100%',
    maxWidth: 300,
  },
  menuInner: {
    padding: 8,
  },
  menuHeader: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 10,
    marginBottom: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  menuTitle: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  menuSubtitle: {
    fontFamily: Fonts.sans,
    fontSize: 12,
  },
  itemsList: {
    gap: 2,
  },
  menuRow: {
    minHeight: 42,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  rowLabel: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    fontWeight: '500',
  },
  shortcut: {
    fontFamily: Fonts.mono,
    fontSize: 11,
    fontWeight: '600',
  },
});
