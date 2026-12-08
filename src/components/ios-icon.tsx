import Ionicons from '@expo/vector-icons/Ionicons';
import { SymbolView, type SymbolWeight } from 'expo-symbols';
import { Platform, type StyleProp, type ViewStyle } from 'react-native';
import type { SFSymbol } from 'sf-symbols-typescript';

import type { AppIconName } from '@/types/planner';

type IconSpec = {
  sf: SFSymbol;
  sfFilled?: SFSymbol;
  ion: keyof typeof Ionicons.glyphMap;
  ionFilled?: keyof typeof Ionicons.glyphMap;
};

const ICON_MAP: Record<AppIconName, IconSpec> = {
  star: { sf: 'star', sfFilled: 'star.fill', ion: 'star-outline', ionFilled: 'star' },
  calendar: { sf: 'calendar', sfFilled: 'calendar', ion: 'calendar-outline', ionFilled: 'calendar' },
  flag: { sf: 'flag', sfFilled: 'flag.fill', ion: 'flag-outline', ionFilled: 'flag' },
  tray: { sf: 'tray', sfFilled: 'tray.fill', ion: 'file-tray-outline', ionFilled: 'file-tray' },
  checkmark: { sf: 'checkmark', sfFilled: 'checkmark.circle.fill', ion: 'checkmark', ionFilled: 'checkmark-circle' },
  plus: { sf: 'plus', sfFilled: 'plus.circle.fill', ion: 'add', ionFilled: 'add-circle' },
  list: { sf: 'list.bullet', sfFilled: 'list.bullet', ion: 'list', ionFilled: 'list' },
  briefcase: { sf: 'briefcase', sfFilled: 'briefcase.fill', ion: 'briefcase-outline', ionFilled: 'briefcase' },
  person: { sf: 'person', sfFilled: 'person.fill', ion: 'person-outline', ionFilled: 'person' },
  cart: { sf: 'cart', sfFilled: 'cart.fill', ion: 'cart-outline', ionFilled: 'cart' },
  heart: { sf: 'heart', sfFilled: 'heart.fill', ion: 'heart-outline', ionFilled: 'heart' },
  book: { sf: 'book', sfFilled: 'book.fill', ion: 'book-outline', ionFilled: 'book' },
  bolt: { sf: 'bolt', sfFilled: 'bolt.fill', ion: 'flash-outline', ionFilled: 'flash' },
  home: { sf: 'house', sfFilled: 'house.fill', ion: 'home-outline', ionFilled: 'home' },
  note: { sf: 'note.text', sfFilled: 'note.text', ion: 'document-text-outline', ionFilled: 'document-text' },
  tag: { sf: 'number', sfFilled: 'number', ion: 'pricetag-outline', ionFilled: 'pricetag' },
  bell: { sf: 'bell', sfFilled: 'bell.fill', ion: 'notifications-outline', ionFilled: 'notifications' },
  repeat: { sf: 'repeat', sfFilled: 'repeat', ion: 'repeat', ionFilled: 'repeat' },
  clock: { sf: 'clock', sfFilled: 'clock.fill', ion: 'time-outline', ionFilled: 'time' },
  search: { sf: 'magnifyingglass', sfFilled: 'magnifyingglass', ion: 'search', ionFilled: 'search' },
  pin: { sf: 'pin', sfFilled: 'pin.fill', ion: 'pin-outline', ionFilled: 'pin' },
  trash: { sf: 'trash', sfFilled: 'trash.fill', ion: 'trash-outline', ionFilled: 'trash' },
  settings: { sf: 'gearshape', sfFilled: 'gearshape.fill', ion: 'settings-outline', ionFilled: 'settings' },
  chevronRight: { sf: 'chevron.right', sfFilled: 'chevron.right', ion: 'chevron-forward', ionFilled: 'chevron-forward' },
  chevronLeft: { sf: 'chevron.left', sfFilled: 'chevron.left', ion: 'chevron-back', ionFilled: 'chevron-back' },
  close: { sf: 'xmark', sfFilled: 'xmark.circle.fill', ion: 'close', ionFilled: 'close-circle' },
  sparkles: { sf: 'sparkles', sfFilled: 'sparkles', ion: 'sparkles-outline', ionFilled: 'sparkles' },
  arrowRight: { sf: 'arrow.up.right', sfFilled: 'arrow.up.right', ion: 'arrow-redo-outline', ionFilled: 'arrow-redo' },
  sun: { sf: 'sun.max', sfFilled: 'sun.max.fill', ion: 'sunny-outline', ionFilled: 'sunny' },
  moon: { sf: 'moon', sfFilled: 'moon.fill', ion: 'moon-outline', ionFilled: 'moon' },
  cursor: { sf: 'cursorarrow', sfFilled: 'cursorarrow', ion: 'navigate-outline', ionFilled: 'navigate' },
  hand: { sf: 'hand.raised', sfFilled: 'hand.raised.fill', ion: 'hand-left-outline', ionFilled: 'hand-left' },
  link: { sf: 'link', sfFilled: 'link', ion: 'link-outline', ionFilled: 'link' },
  grid: { sf: 'square.grid.2x2', sfFilled: 'square.grid.2x2.fill', ion: 'grid-outline', ionFilled: 'grid' },
  fit: { sf: 'arrow.up.left.and.arrow.down.right', sfFilled: 'arrow.up.left.and.arrow.down.right', ion: 'scan-outline', ionFilled: 'scan' },
  map: { sf: 'map', sfFilled: 'map.fill', ion: 'map-outline', ionFilled: 'map' },
  minus: { sf: 'minus', sfFilled: 'minus', ion: 'remove', ionFilled: 'remove' },
  undo: { sf: 'arrow.uturn.backward', sfFilled: 'arrow.uturn.backward', ion: 'arrow-undo-outline', ionFilled: 'arrow-undo' },
};

interface IOSIconProps {
  name: AppIconName;
  size?: number;
  color: string;
  filled?: boolean;
  weight?: SymbolWeight;
  style?: StyleProp<ViewStyle>;
}

export function IOSIcon({
  name,
  size = 20,
  color,
  filled = false,
  weight = 'medium',
  style,
}: IOSIconProps) {
  const spec = ICON_MAP[name];

  if (Platform.OS === 'ios') {
    return (
      <SymbolView
        name={filled && spec.sfFilled ? spec.sfFilled : spec.sf}
        size={size}
        tintColor={color}
        weight={weight}
        style={style}
        fallback={<Ionicons name={filled && spec.ionFilled ? spec.ionFilled : spec.ion} size={size} color={color} />}
      />
    );
  }

  return (
    <Ionicons
      name={filled && spec.ionFilled ? spec.ionFilled : spec.ion}
      size={size}
      color={color}
      style={style as never}
    />
  );
}
