import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import React from 'react';
import {
  Platform,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';

import {
  ConcentricRadii,
  type GlassLevel,
  GlassLayers,
} from '@/constants/design-tokens';
import { usePlanner } from '@/store/planner-context';

let cachedLiquidGlassSupport: boolean | null = null;

function canUseNativeLiquidGlass(): boolean {
  if (Platform.OS !== 'ios') return false;
  if (cachedLiquidGlassSupport !== null) return cachedLiquidGlassSupport;
  try {
    cachedLiquidGlassSupport = Boolean(isLiquidGlassAvailable());
  } catch {
    cachedLiquidGlassSupport = false;
  }
  return cachedLiquidGlassSupport;
}

export interface GlassSurfaceProps {
  children?: React.ReactNode;
  level?: GlassLevel;
  radius?: number;
  /** Skips heavy backdrop blur for 60 FPS scrolling lists and draggable canvas nodes */
  fast?: boolean;
  /** Enables interactive Liquid Glass shimmer on iOS 26+ */
  interactive?: boolean;
  tintColor?: string;
  borderColor?: string;
  noShadow?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}

export function GlassSurface({
  children,
  level = 1,
  radius = ConcentricRadii.card,
  fast = false,
  interactive = false,
  tintColor,
  borderColor,
  noShadow = false,
  style,
  contentStyle,
}: GlassSurfaceProps) {
  const { colorScheme } = usePlanner();
  const token = GlassLayers[colorScheme][level];
  const resolvedBorder = borderColor ?? token.border;
  const resolvedFill = tintColor ?? (fast ? token.fastFill : token.fill);

  const shadowStyle: ViewStyle = noShadow
    ? {}
    : Platform.OS === 'web'
      ? ({
          boxShadow: token.webBoxShadow,
        } as ViewStyle)
      : {
          shadowColor: token.shadowColor,
          shadowOffset: { width: 0, height: token.shadowOffsetY },
          shadowOpacity: token.shadowOpacity,
          shadowRadius: token.shadowRadius,
          elevation: level * 3,
        };

  const useRealBlur = !fast && (level >= 2 || Platform.OS === 'web');
  const useIOS26LiquidGlass = useRealBlur && canUseNativeLiquidGlass();

  if (Platform.OS === 'web') {
    const webStyle = {
      backgroundColor: resolvedFill,
      borderRadius: radius,
      borderWidth: 1,
      borderColor: resolvedBorder,
      overflow: 'hidden' as const,
      ...(useRealBlur
        ? {
            backdropFilter: token.webBackdrop,
            WebkitBackdropFilter: token.webBackdrop,
          }
        : {}),
    } as ViewStyle;

    return (
      <View style={[{ borderRadius: radius }, shadowStyle, style]}>
        <View style={[webStyle, contentStyle]}>
          <View
            pointerEvents="none"
            style={[
              styles.topSpecular,
              { backgroundColor: token.topHighlight },
            ]}
          />
          {children}
        </View>
      </View>
    );
  }

  if (useIOS26LiquidGlass) {
    return (
      <View style={[{ borderRadius: radius }, shadowStyle, style]}>
        <GlassView
          glassEffectStyle={level === 2 ? 'regular' : 'regular'}
          isInteractive={interactive}
          colorScheme={colorScheme}
          tintColor={tintColor}
          style={[
            styles.innerClip,
            {
              borderRadius: radius,
              borderColor: resolvedBorder,
            },
            contentStyle,
          ]}>
          <View
            pointerEvents="none"
            style={[
              styles.topSpecular,
              { backgroundColor: token.topHighlight },
            ]}
          />
          {children}
        </GlassView>
      </View>
    );
  }

  if (useRealBlur) {
    return (
      <View style={[{ borderRadius: radius }, shadowStyle, style]}>
        <BlurView
          intensity={token.blurIntensity}
          tint={colorScheme === 'dark' ? 'dark' : 'light'}
          style={[
            styles.innerClip,
            {
              borderRadius: radius,
              borderColor: resolvedBorder,
              backgroundColor: resolvedFill,
            },
            contentStyle,
          ]}>
          <View
            pointerEvents="none"
            style={[
              styles.topSpecular,
              { backgroundColor: token.topHighlight },
            ]}
          />
          {children}
        </BlurView>
      </View>
    );
  }

  return (
    <View style={[{ borderRadius: radius }, shadowStyle, style]}>
      <View
        style={[
          styles.innerClip,
          {
            borderRadius: radius,
            borderColor: resolvedBorder,
            backgroundColor: resolvedFill,
          },
          contentStyle,
        ]}>
        <View
          pointerEvents="none"
          style={[
            styles.topSpecular,
            { backgroundColor: token.topHighlight },
          ]}
        />
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  innerClip: {
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  topSpecular: {
    position: 'absolute',
    top: 0,
    left: 12,
    right: 12,
    height: StyleSheet.hairlineWidth * 2,
    zIndex: 2,
    opacity: 0.7,
  },
});
