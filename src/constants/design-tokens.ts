import { Platform } from 'react-native';

export type ColorSchemeMode = 'light' | 'dark';
export type GlassLevel = 1 | 2 | 3;

export interface GlassLayerToken {
  fill: string;
  fastFill: string;
  border: string;
  topHighlight: string;
  blurIntensity: number;
  webBackdrop: string;
  webBoxShadow: string;
  shadowColor: string;
  shadowOpacity: number;
  shadowRadius: number;
  shadowOffsetY: number;
}

export const GlassLayers: Record<ColorSchemeMode, Record<GlassLevel, GlassLayerToken>> = {
  light: {
    1: {
      fill: 'rgba(255, 255, 255, 0.72)',
      fastFill: 'rgba(255, 255, 255, 0.80)',
      border: 'rgba(255, 255, 255, 0.65)',
      topHighlight: 'rgba(255, 255, 255, 0.85)',
      blurIntensity: 45,
      webBackdrop: 'blur(16px) saturate(160%)',
      webBoxShadow:
        'inset 0 1px 0 0 rgba(255, 255, 255, 0.75), 0 8px 24px -8px rgba(15, 28, 60, 0.08), 0 2px 6px -1px rgba(15, 28, 60, 0.04)',
      shadowColor: '#1B2A4A',
      shadowOpacity: 0.06,
      shadowRadius: 16,
      shadowOffsetY: 6,
    },
    2: {
      fill: 'rgba(255, 255, 255, 0.76)',
      fastFill: 'rgba(255, 255, 255, 0.86)',
      border: 'rgba(255, 255, 255, 0.72)',
      topHighlight: 'rgba(255, 255, 255, 0.92)',
      blurIntensity: 72,
      webBackdrop: 'blur(24px) saturate(190%)',
      webBoxShadow:
        'inset 0 1px 0 0 rgba(255, 255, 255, 0.85), 0 12px 32px -8px rgba(15, 28, 60, 0.12), 0 3px 10px -2px rgba(15, 28, 60, 0.06)',
      shadowColor: '#162442',
      shadowOpacity: 0.1,
      shadowRadius: 22,
      shadowOffsetY: 10,
    },
    3: {
      fill: 'rgba(255, 255, 255, 0.88)',
      fastFill: 'rgba(255, 255, 255, 0.94)',
      border: 'rgba(255, 255, 255, 0.82)',
      topHighlight: 'rgba(255, 255, 255, 0.96)',
      blurIntensity: 90,
      webBackdrop: 'blur(30px) saturate(200%)',
      webBoxShadow:
        'inset 0 1px 0 0 rgba(255, 255, 255, 0.92), 0 22px 48px -12px rgba(15, 28, 60, 0.18), 0 6px 16px -4px rgba(15, 28, 60, 0.08)',
      shadowColor: '#0F1B33',
      shadowOpacity: 0.15,
      shadowRadius: 30,
      shadowOffsetY: 16,
    },
  },
  dark: {
    1: {
      fill: 'rgba(28, 30, 38, 0.68)',
      fastFill: 'rgba(26, 28, 36, 0.82)',
      border: 'rgba(255, 255, 255, 0.11)',
      topHighlight: 'rgba(255, 255, 255, 0.16)',
      blurIntensity: 48,
      webBackdrop: 'blur(16px) saturate(160%)',
      webBoxShadow:
        'inset 0 1px 0 0 rgba(255, 255, 255, 0.14), 0 10px 26px -10px rgba(0, 0, 0, 0.45)',
      shadowColor: '#000000',
      shadowOpacity: 0.34,
      shadowRadius: 18,
      shadowOffsetY: 8,
    },
    2: {
      fill: 'rgba(34, 37, 47, 0.74)',
      fastFill: 'rgba(32, 35, 45, 0.88)',
      border: 'rgba(255, 255, 255, 0.15)',
      topHighlight: 'rgba(255, 255, 255, 0.22)',
      blurIntensity: 74,
      webBackdrop: 'blur(24px) saturate(190%)',
      webBoxShadow:
        'inset 0 1px 0 0 rgba(255, 255, 255, 0.18), 0 14px 36px -10px rgba(0, 0, 0, 0.56)',
      shadowColor: '#000000',
      shadowOpacity: 0.42,
      shadowRadius: 24,
      shadowOffsetY: 12,
    },
    3: {
      fill: 'rgba(26, 29, 38, 0.88)',
      fastFill: 'rgba(24, 27, 36, 0.94)',
      border: 'rgba(255, 255, 255, 0.18)',
      topHighlight: 'rgba(255, 255, 255, 0.24)',
      blurIntensity: 92,
      webBackdrop: 'blur(30px) saturate(200%)',
      webBoxShadow:
        'inset 0 1px 0 0 rgba(255, 255, 255, 0.20), 0 24px 56px -12px rgba(0, 0, 0, 0.70)',
      shadowColor: '#000000',
      shadowOpacity: 0.52,
      shadowRadius: 34,
      shadowOffsetY: 18,
    },
  },
};

export const AmbientCanvasTokens = {
  light: {
    base: '#F3F6FB',
    orbA: '#78B0FF',
    orbAOpacity: 0.15,
    orbB: '#B89CF6',
    orbBOpacity: 0.13,
    orbC: '#F6B67D',
    orbCOpacity: 0.12,
    scrim: 'rgba(15, 23, 42, 0.24)',
  },
  dark: {
    base: '#07090F',
    orbA: '#2E6DF6',
    orbAOpacity: 0.18,
    orbB: '#7B56E6',
    orbBOpacity: 0.15,
    orbC: '#2596B0',
    orbCOpacity: 0.12,
    scrim: 'rgba(0, 0, 0, 0.58)',
  },
} as const;

export const ConcentricRadii = {
  modal: 28,
  panel: 24,
  card: 20,
  cardInner: 14,
  control: 14,
  chip: 10,
  pill: 9999,
} as const;

export function getConcentricRadius(outerRadius: number, padding: number): number {
  if (outerRadius >= 999) return 9999;
  return Math.max(8, outerRadius - padding);
}

export const SpringPresets = {
  press: { damping: 18, stiffness: 420, mass: 0.7 },
  snappy: { damping: 20, stiffness: 320, mass: 0.85 },
  fluid: { damping: 22, stiffness: 250, mass: 0.9 },
  gentle: { damping: 24, stiffness: 180, mass: 1 },
} as const;

export const TypographyTokens = {
  largeTitle: {
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '700' as const,
    letterSpacing: -0.7,
  },
  title2: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700' as const,
    letterSpacing: -0.45,
  },
  headline: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '600' as const,
    letterSpacing: -0.3,
  },
  body: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '500' as const,
    letterSpacing: -0.2,
  },
  callout: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '500' as const,
    letterSpacing: -0.1,
  },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600' as const,
    letterSpacing: 0.2,
  },
  micro: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600' as const,
    letterSpacing: 0.1,
  },
  tabular: {
    fontVariant: ['tabular-nums' as const],
  },
};

export const MinHitTarget = 38;

export const WebGlassSupported = Platform.OS === 'web';
