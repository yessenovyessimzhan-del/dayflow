import { Platform } from 'react-native';

export * from '@/constants/design-tokens';

export const Colors = {
  light: {
    text: '#0F172A',
    textSecondary: '#475569',
    textTertiary: '#7C8798',
    background: '#F3F6FB',
    card: 'rgba(255, 255, 255, 0.78)',
    cardElevated: 'rgba(255, 255, 255, 0.90)',
    backgroundElement: 'rgba(226, 232, 244, 0.65)',
    backgroundSelected: 'rgba(208, 219, 238, 0.72)',
    separator: 'rgba(15, 23, 42, 0.08)',
    separatorStrong: 'rgba(15, 23, 42, 0.14)',
    accent: '#007AFF',
    accentSoft: 'rgba(0, 122, 255, 0.12)',
    red: '#E5484D',
    redSoft: 'rgba(229, 72, 77, 0.12)',
    orange: '#E58A35',
    orangeSoft: 'rgba(229, 138, 53, 0.14)',
    yellow: '#E5B800',
    yellowSoft: 'rgba(229, 184, 0, 0.16)',
    green: '#2EA866',
    greenSoft: 'rgba(46, 168, 102, 0.14)',
    teal: '#2D9BB4',
    tealSoft: 'rgba(45, 155, 180, 0.14)',
    indigo: '#5A5CE6',
    indigoSoft: 'rgba(90, 92, 230, 0.13)',
    purple: '#8D6CE0',
    purpleSoft: 'rgba(141, 108, 224, 0.14)',
    tabBar: 'rgba(255, 255, 255, 0.76)',
    shadow: '#162442',
    inputBackground: 'rgba(15, 23, 42, 0.055)',
    overlay: 'rgba(15, 23, 42, 0.26)',
  },
  dark: {
    text: '#F8FAFC',
    textSecondary: '#A3AEBF',
    textTertiary: '#697487',
    background: '#07090F',
    card: 'rgba(28, 31, 40, 0.76)',
    cardElevated: 'rgba(38, 42, 54, 0.88)',
    backgroundElement: 'rgba(255, 255, 255, 0.08)',
    backgroundSelected: 'rgba(255, 255, 255, 0.14)',
    separator: 'rgba(255, 255, 255, 0.09)',
    separatorStrong: 'rgba(255, 255, 255, 0.16)',
    accent: '#3B97FF',
    accentSoft: 'rgba(59, 151, 255, 0.18)',
    red: '#FF5C61',
    redSoft: 'rgba(255, 92, 97, 0.18)',
    orange: '#F4A351',
    orangeSoft: 'rgba(244, 163, 81, 0.18)',
    yellow: '#FFD645',
    yellowSoft: 'rgba(255, 214, 69, 0.18)',
    green: '#45C882',
    greenSoft: 'rgba(69, 200, 130, 0.18)',
    teal: '#56C4DC',
    tealSoft: 'rgba(86, 196, 220, 0.18)',
    indigo: '#7B7DFF',
    indigoSoft: 'rgba(123, 125, 255, 0.18)',
    purple: '#B095F4',
    purpleSoft: 'rgba(176, 149, 244, 0.18)',
    tabBar: 'rgba(26, 29, 38, 0.78)',
    shadow: '#000000',
    inputBackground: 'rgba(255, 255, 255, 0.075)',
    overlay: 'rgba(0, 0, 0, 0.58)',
  },
} as const;

export type ThemePalette = (typeof Colors)['light'] | (typeof Colors)['dark'];
export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const ListAccentColors = [
  { id: 'blue', hex: '#4B8FF7', label: 'Синий' },
  { id: 'indigo', hex: '#6F72EE', label: 'Индиго' },
  { id: 'purple', hex: '#9D84E8', label: 'Фиолетовый' },
  { id: 'pink', hex: '#E07594', label: 'Розовый' },
  { id: 'red', hex: '#E86166', label: 'Красный' },
  { id: 'orange', hex: '#E89B54', label: 'Оранжевый' },
  { id: 'green', hex: '#4EB882', label: 'Зелёный' },
  { id: 'teal', hex: '#49AFC6', label: 'Бирюзовый' },
] as const;

export interface SoftNoteTone {
  id: string;
  accent: string;
  label: string;
  lightFill: string;
  lightBorder: string;
  lightHalo: string;
  darkFill: string;
  darkBorder: string;
  darkHalo: string;
}

export const SoftNotePalettes: SoftNoteTone[] = [
  {
    id: 'sky',
    accent: '#5B9BF8',
    label: 'Небесный',
    lightFill: 'rgba(239, 246, 255, 0.86)',
    lightBorder: 'rgba(91, 155, 248, 0.34)',
    lightHalo: 'rgba(91, 155, 248, 0.18)',
    darkFill: 'rgba(28, 41, 64, 0.84)',
    darkBorder: 'rgba(116, 173, 255, 0.36)',
    darkHalo: 'rgba(116, 173, 255, 0.20)',
  },
  {
    id: 'lavender',
    accent: '#9D84E8',
    label: 'Лаванда',
    lightFill: 'rgba(244, 240, 255, 0.86)',
    lightBorder: 'rgba(157, 132, 232, 0.34)',
    lightHalo: 'rgba(157, 132, 232, 0.18)',
    darkFill: 'rgba(38, 32, 59, 0.84)',
    darkBorder: 'rgba(176, 155, 245, 0.36)',
    darkHalo: 'rgba(176, 155, 245, 0.20)',
  },
  {
    id: 'sage',
    accent: '#52B788',
    label: 'Шалфей',
    lightFill: 'rgba(236, 249, 242, 0.86)',
    lightBorder: 'rgba(82, 183, 136, 0.34)',
    lightHalo: 'rgba(82, 183, 136, 0.18)',
    darkFill: 'rgba(25, 45, 36, 0.84)',
    darkBorder: 'rgba(104, 204, 156, 0.36)',
    darkHalo: 'rgba(104, 204, 156, 0.20)',
  },
  {
    id: 'peach',
    accent: '#E89B54',
    label: 'Персик',
    lightFill: 'rgba(255, 244, 234, 0.88)',
    lightBorder: 'rgba(232, 155, 84, 0.36)',
    lightHalo: 'rgba(232, 155, 84, 0.18)',
    darkFill: 'rgba(50, 37, 25, 0.84)',
    darkBorder: 'rgba(244, 174, 108, 0.36)',
    darkHalo: 'rgba(244, 174, 108, 0.20)',
  },
  {
    id: 'rose',
    accent: '#DF7A97',
    label: 'Пудра',
    lightFill: 'rgba(255, 240, 245, 0.86)',
    lightBorder: 'rgba(223, 122, 151, 0.34)',
    lightHalo: 'rgba(223, 122, 151, 0.18)',
    darkFill: 'rgba(49, 30, 38, 0.84)',
    darkBorder: 'rgba(239, 146, 172, 0.36)',
    darkHalo: 'rgba(239, 146, 172, 0.20)',
  },
  {
    id: 'mist',
    accent: '#4FB0C6',
    label: 'Мята',
    lightFill: 'rgba(235, 249, 251, 0.86)',
    lightBorder: 'rgba(79, 176, 198, 0.34)',
    lightHalo: 'rgba(79, 176, 198, 0.18)',
    darkFill: 'rgba(25, 43, 49, 0.84)',
    darkBorder: 'rgba(103, 198, 219, 0.36)',
    darkHalo: 'rgba(103, 198, 219, 0.20)',
  },
];

const LEGACY_ACCENT_MAP: Record<string, string> = {
  '#007AFF': 'sky',
  '#4B8FF7': 'sky',
  '#5856D6': 'lavender',
  '#6F72EE': 'lavender',
  '#AF52DE': 'lavender',
  '#FF2D55': 'rose',
  '#E07594': 'rose',
  '#FF3B30': 'rose',
  '#E86166': 'rose',
  '#FF9500': 'peach',
  '#34C759': 'sage',
  '#4EB882': 'sage',
  '#30B0C7': 'mist',
  '#49AFC6': 'mist',
};

export function resolveSoftNoteTone(hex: string | undefined, scheme: 'light' | 'dark') {
  const byExact = SoftNotePalettes.find(
    (p) => p.accent.toLowerCase() === (hex ?? '').toLowerCase()
  );
  const byLegacyId = hex ? LEGACY_ACCENT_MAP[hex.toUpperCase()] : undefined;
  const tone =
    byExact ??
    SoftNotePalettes.find((p) => p.id === byLegacyId) ??
    SoftNotePalettes[0];

  return {
    accent: tone.accent,
    fill: scheme === 'dark' ? tone.darkFill : tone.lightFill,
    border: scheme === 'dark' ? tone.darkBorder : tone.lightBorder,
    halo: scheme === 'dark' ? tone.darkHalo : tone.lightHalo,
  };
}

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Inter", system-ui, sans-serif',
    serif: 'Georgia, serif',
    rounded: '"SF Pro Rounded", system-ui, sans-serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radii = {
  sm: 12,
  md: 14,
  lg: 20,
  xl: 26,
  pill: 9999,
} as const;

export const BottomTabInset = Platform.select({ ios: 96, android: 92, web: 96 }) ?? 96;
export const MaxContentWidth = 700;
