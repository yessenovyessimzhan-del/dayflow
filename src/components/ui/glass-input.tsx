import React, { useState } from 'react';
import {
  Pressable,
  type StyleProp,
  StyleSheet,
  TextInput,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { IOSIcon } from '@/components/ios-icon';
import { GlassSurface } from '@/components/ui/glass-surface';
import { ConcentricRadii } from '@/constants/design-tokens';
import { Fonts } from '@/constants/theme';
import { haptics } from '@/services/haptics';
import { usePlanner } from '@/store/planner-context';
import type { AppIconName } from '@/types/planner';

interface GlassInputProps extends Omit<TextInputProps, 'style'> {
  icon?: AppIconName;
  onClear?: () => void;
  radius?: number;
  containerStyle?: StyleProp<ViewStyle>;
}

export function GlassInput({
  icon = 'search',
  value,
  onClear,
  radius = ConcentricRadii.control,
  containerStyle,
  onFocus,
  onBlur,
  ...rest
}: GlassInputProps) {
  const { palette, colorScheme } = usePlanner();
  const [focused, setFocused] = useState(false);

  return (
    <GlassSurface
      level={1}
      fast
      radius={radius}
      borderColor={
        focused
          ? colorScheme === 'dark'
            ? 'rgba(59, 151, 255, 0.55)'
            : 'rgba(0, 122, 255, 0.42)'
          : undefined
      }
      style={containerStyle}
      contentStyle={styles.row}>
      <IOSIcon
        name={icon}
        size={16}
        color={focused ? palette.accent : palette.textTertiary}
      />
      <TextInput
        {...rest}
        value={value}
        placeholderTextColor={palette.textTertiary}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[styles.input, { color: palette.text }]}
      />
      {value && value.length > 0 && onClear ? (
        <Pressable
          onPress={() => {
            haptics.selection();
            onClear();
          }}
          hitSlop={10}
          accessibilityLabel="Очистить"
          style={styles.clearBtn}>
          <IOSIcon name="close" size={16} filled color={palette.textTertiary} />
        </Pressable>
      ) : null}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 42,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    fontFamily: Fonts.sans,
    fontSize: 15,
    paddingVertical: 10,
  },
  clearBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
