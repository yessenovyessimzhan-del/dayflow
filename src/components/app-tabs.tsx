import Ionicons from '@expo/vector-icons/Ionicons';
import { NativeTabs } from 'expo-router/native-tabs';
import React from 'react';
import { Platform } from 'react-native';

import { usePlanner } from '@/store/planner-context';

export default function AppTabs() {
  const { palette, colorScheme } = usePlanner();

  return (
    <NativeTabs
      backgroundColor={Platform.OS === 'ios' ? undefined : palette.background}
      blurEffect={colorScheme === 'dark' ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
      tintColor={palette.accent}
      iconColor={{ default: palette.textSecondary, selected: palette.accent }}
      labelStyle={{
        default: { color: palette.textSecondary },
        selected: { color: palette.accent },
      }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Сегодня</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'star', selected: 'star.fill' }}
          src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="star-outline" />}
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="timeline">
        <NativeTabs.Trigger.Label>Таймлайн</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'calendar', selected: 'calendar' }}
          src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="calendar-outline" />}
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="lists">
        <NativeTabs.Trigger.Label>Списки</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'list.bullet', selected: 'list.bullet' }}
          src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="list" />}
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="notes">
        <NativeTabs.Trigger.Label>Заметки</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'note.text', selected: 'note.text' }}
          src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="document-text-outline" />}
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
