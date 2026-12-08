import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { IOSIcon } from '@/components/ios-icon';
import { GlassButton } from '@/components/ui/glass-button';
import { GlassSurface } from '@/components/ui/glass-surface';
import { ConcentricRadii } from '@/constants/design-tokens';
import { Fonts } from '@/constants/theme';
import { usePlanner } from '@/store/planner-context';
import type { AppIconName } from '@/types/planner';

interface EmptyStateProps {
  icon: AppIconName;
  iconColor?: string;
  iconBg?: string;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon,
  iconColor,
  iconBg,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  const { palette } = usePlanner();
  const resolvedIconColor = iconColor ?? palette.accent;
  const resolvedIconBg = iconBg ?? palette.accentSoft;

  return (
    <GlassSurface
      level={1}
      fast
      radius={ConcentricRadii.panel}
      contentStyle={styles.card}>
      <View style={[styles.orbOuter, { backgroundColor: `${resolvedIconColor}14` }]}>
        <View style={[styles.orbInner, { backgroundColor: resolvedIconBg }]}>
          <IOSIcon name={icon} size={24} filled color={resolvedIconColor} />
        </View>
      </View>

      <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
      <Text style={[styles.description, { color: palette.textSecondary }]}>
        {description}
      </Text>

      {actionLabel && onAction ? (
        <GlassButton
          label={actionLabel}
          icon="plus"
          variant="tinted"
          accentColor={resolvedIconColor}
          size="sm"
          onPress={onAction}
          style={styles.cta}
        />
      ) : null}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingVertical: 30,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 10,
  },
  orbOuter: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  orbInner: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  description: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 290,
  },
  cta: {
    marginTop: 6,
  },
});
