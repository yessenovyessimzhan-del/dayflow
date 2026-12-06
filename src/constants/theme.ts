import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    textSecondary: '#6E6E73',
    textTertiary: '#8E8E93',
    background: '#F2F2F7',
    card: '#FFFFFF',
    cardElevated: '#FFFFFF',
    backgroundElement: '#E9E9EF',
    backgroundSelected: '#DFDFE7',
    separator: 'rgba(60, 60, 67, 0.12)',
    separatorStrong: 'rgba(60, 60, 67, 0.22)',
    accent: '#007AFF',
    accentSoft: 'rgba(0, 122, 255, 0.12)',
    red: '#FF3B30',
    redSoft: 'rgba(255, 59, 48, 0.12)',
    orange: '#FF9500',
    orangeSoft: 'rgba(255, 149, 0, 0.13)',
    yellow: '#FFCC00',
    yellowSoft: 'rgba(255, 204, 0, 0.16)',
    green: '#34C759',
    greenSoft: 'rgba(52, 199, 89, 0.14)',
    teal: '#30B0C7',
    tealSoft: 'rgba(48, 176, 199, 0.14)',
    indigo: '#5856D6',
    indigoSoft: 'rgba(88, 86, 214, 0.12)',
    purple: '#AF52DE',
    purpleSoft: 'rgba(175, 82, 222, 0.13)',
    tabBar: 'rgba(249, 249, 251, 0.92)',
    shadow: '#000000',
    inputBackground: '#EFEFF4',
    overlay: 'rgba(0, 0, 0, 0.36)',
  },
  dark: {
    text: '#FFFFFF',
    textSecondary: '#98989F',
    textTertiary: '#636366',
    background: '#000000',
    card: '#1C1C1E',
    cardElevated: '#2C2C2E',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    separator: 'rgba(255, 255, 255, 0.11)',
    separatorStrong: 'rgba(255, 255, 255, 0.2)',
    accent: '#0A84FF',
    accentSoft: 'rgba(10, 132, 255, 0.18)',
    red: '#FF453A',
    redSoft: 'rgba(255, 69, 58, 0.18)',
    orange: '#FF9F0A',
    orangeSoft: 'rgba(255, 159, 10, 0.18)',
    yellow: '#FFD60A',
    yellowSoft: 'rgba(255, 214, 10, 0.18)',
    green: '#30D158',
    greenSoft: 'rgba(48, 209, 88, 0.18)',
    teal: '#64D2FF',
    tealSoft: 'rgba(100, 210, 255, 0.18)',
    indigo: '#5E5CE6',
    indigoSoft: 'rgba(94, 92, 230, 0.18)',
    purple: '#BF5AF2',
    purpleSoft: 'rgba(191, 90, 242, 0.18)',
    tabBar: 'rgba(28, 28, 30, 0.92)',
    shadow: '#000000',
    inputBackground: '#2C2C2E',
    overlay: 'rgba(0, 0, 0, 0.62)',
  },
} as const;

export type ThemePalette = (typeof Colors)['light'] | (typeof Colors)['dark'];
export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const ListAccentColors = [
  { id: 'blue', hex: '#007AFF', label: 'Синий' },
  { id: 'indigo', hex: '#5856D6', label: 'Индиго' },
  { id: 'purple', hex: '#AF52DE', label: 'Фиолетовый' },
  { id: 'pink', hex: '#FF2D55', label: 'Розовый' },
  { id: 'red', hex: '#FF3B30', label: 'Красный' },
  { id: 'orange', hex: '#FF9500', label: 'Оранжевый' },
  { id: 'green', hex: '#34C759', label: 'Зелёный' },
  { id: 'teal', hex: '#30B0C7', label: 'Бирюзовый' },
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
    lightFill: '#EFF5FF',
    lightBorder: 'rgba(91, 155, 248, 0.36)',
    lightHalo: 'rgba(91, 155, 248, 0.16)',
    darkFill: '#1B2536',
    darkBorder: 'rgba(116, 173, 255, 0.38)',
    darkHalo: 'rgba(116, 173, 255, 0.18)',
  },
  {
    id: 'lavender',
    accent: '#9D84E8',
    label: 'Лаванда',
    lightFill: '#F4F0FF',
    lightBorder: 'rgba(157, 132, 232, 0.36)',
    lightHalo: 'rgba(157, 132, 232, 0.16)',
    darkFill: '#252038',
    darkBorder: 'rgba(176, 155, 245, 0.38)',
    darkHalo: 'rgba(176, 155, 245, 0.18)',
  },
  {
    id: 'sage',
    accent: '#52B788',
    label: 'Шалфей',
    lightFill: '#ECF8F2',
    lightBorder: 'rgba(82, 183, 136, 0.36)',
    lightHalo: 'rgba(82, 183, 136, 0.16)',
    darkFill: '#1A2B23',
    darkBorder: 'rgba(104, 204, 156, 0.38)',
    darkHalo: 'rgba(104, 204, 156, 0.18)',
  },
  {
    id: 'peach',
    accent: '#E89B54',
    label: 'Персик',
    lightFill: '#FFF4EA',
    lightBorder: 'rgba(232, 155, 84, 0.38)',
    lightHalo: 'rgba(232, 155, 84, 0.16)',
    darkFill: '#2F2318',
    darkBorder: 'rgba(244, 174, 108, 0.38)',
    darkHalo: 'rgba(244, 174, 108, 0.18)',
  },
  {
    id: 'rose',
    accent: '#DF7A97',
    label: 'Пудра',
    lightFill: '#FFF0F4',
    lightBorder: 'rgba(223, 122, 151, 0.36)',
    lightHalo: 'rgba(223, 122, 151, 0.16)',
    darkFill: '#2E1E25',
    darkBorder: 'rgba(239, 146, 172, 0.38)',
    darkHalo: 'rgba(239, 146, 172, 0.18)',
  },
  {
    id: 'mist',
    accent: '#4FB0C6',
    label: 'Мята',
    lightFill: '#EBF8FA',
    lightBorder: 'rgba(79, 176, 198, 0.36)',
    lightHalo: 'rgba(79, 176, 198, 0.16)',
    darkFill: '#19292E',
    darkBorder: 'rgba(103, 198, 219, 0.38)',
    darkHalo: 'rgba(103, 198, 219, 0.18)',
  },
];

const LEGACY_ACCENT_MAP: Record<string, string> = {
  '#007AFF': 'sky',
  '#5856D6': 'lavender',
  '#AF52DE': 'lavender',
  '#FF2D55': 'rose',
  '#FF3B30': 'rose',
  '#FF9500': 'peach',
  '#34C759': 'sage',
  '#30B0C7': 'mist',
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
    sans: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", system-ui, sans-serif',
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
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 92, android: 88, web: 88 }) ?? 88;
export const MaxContentWidth = 680;
