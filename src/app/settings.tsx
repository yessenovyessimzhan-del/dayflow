import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IOSIcon } from '@/components/ios-icon';
import { Fonts, MaxContentWidth, Radii } from '@/constants/theme';
import { haptics } from '@/services/haptics';
import {
  getNotificationPermissionStatus,
  requestNotificationPermission,
  sendTestNotification,
} from '@/services/notifications';
import { usePlanner } from '@/store/planner-context';
import type { ThemePreference } from '@/types/planner';

const THEME_OPTIONS: { id: ThemePreference; label: string }[] = [
  { id: 'system', label: 'Как в системе' },
  { id: 'light', label: 'Светлая' },
  { id: 'dark', label: 'Тёмная' },
];

export default function SettingsScreen() {
  const {
    palette,
    themePreference,
    setThemePreference,
    clearCompletedTasks,
    resetDemoData,
    tasks,
  } = usePlanner();
  const [notifStatus, setNotifStatus] = useState<'granted' | 'denied' | 'undetermined' | 'web'>(
    'undetermined'
  );

  useEffect(() => {
    getNotificationPermissionStatus().then(setNotifStatus);
  }, []);

  const completedCount = tasks.filter((t) => t.completed).length;

  const handleTestNotification = async () => {
    haptics.light();
    const ok = await sendTestNotification();
    const latest = await getNotificationPermissionStatus();
    setNotifStatus(latest);
    if (ok) {
      Alert.alert('Готово', 'Тестовое напоминание придёт через 2 секунды.');
    } else {
      Alert.alert(
        'Уведомления недоступны',
        'Разрешите уведомления в настройках iPhone для Expo Go (на вебе пуш-уведомления отключены).'
      );
    }
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.safe, { backgroundColor: palette.background }]}>
      <View style={[styles.header, { borderBottomColor: palette.separator }]}>
        <View style={styles.headerSide} />
        <Text style={[styles.headerTitle, { color: palette.text }]}>Настройки</Text>
        <Pressable
          onPress={() => {
            haptics.light();
            router.back();
          }}
          hitSlop={8}
          style={styles.headerSide}>
          <Text style={[styles.doneText, { color: palette.accent }]}>Готово</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.innerColumn}>
          <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>ОФОРМЛЕНИЕ</Text>
          <View style={[styles.card, { backgroundColor: palette.card }]}>
            {THEME_OPTIONS.map((opt, idx) => {
              const selected = themePreference === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => setThemePreference(opt.id)}
                  style={[
                    styles.row,
                    idx < THEME_OPTIONS.length - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: palette.separator,
                    },
                  ]}>
                  <Text style={[styles.rowText, { color: palette.text }]}>{opt.label}</Text>
                  {selected ? (
                    <IOSIcon name="checkmark" size={18} color={palette.accent} weight="bold" />
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>НАПОМИНАНИЯ</Text>
          <View style={[styles.card, { backgroundColor: palette.card }]}>
            <View
              style={[
                styles.row,
                {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: palette.separator,
                },
              ]}>
              <Text style={[styles.rowText, { color: palette.text }]}>Статус разрешений</Text>
              <Text style={[styles.statusText, { color: palette.textSecondary }]}>
                {notifStatus === 'granted'
                  ? 'Включены'
                  : notifStatus === 'denied'
                    ? 'Запрещены'
                    : notifStatus === 'web'
                      ? 'Только iOS/Android'
                      : 'Не запрошены'}
              </Text>
            </View>

            <Pressable
              onPress={async () => {
                await requestNotificationPermission();
                const status = await getNotificationPermissionStatus();
                setNotifStatus(status);
              }}
              style={[
                styles.row,
                {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: palette.separator,
                },
              ]}>
              <Text style={[styles.rowText, { color: palette.accent }]}>
                Запросить разрешение
              </Text>
            </Pressable>

            <Pressable onPress={handleTestNotification} style={styles.row}>
              <Text style={[styles.rowText, { color: palette.accent }]}>
                Отправить тестовое уведомление
              </Text>
            </Pressable>
          </View>

          <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>ДАННЫЕ</Text>
          <View style={[styles.card, { backgroundColor: palette.card }]}>
            <Pressable
              onPress={() => {
                if (completedCount === 0) return;
                Alert.alert('Очистить выполненные?', `Будет удалено задач: ${completedCount}.`, [
                  { text: 'Отмена', style: 'cancel' },
                  {
                    text: 'Очистить',
                    style: 'destructive',
                    onPress: () => clearCompletedTasks(),
                  },
                ]);
              }}
              style={[
                styles.row,
                {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: palette.separator,
                },
              ]}>
              <Text
                style={[
                  styles.rowText,
                  { color: completedCount > 0 ? palette.text : palette.textTertiary },
                ]}>
                Очистить выполненные ({completedCount})
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                Alert.alert(
                  'Сбросить демо-данные?',
                  'Текущие списки, задачи и заметки заменятся стартовым набором.',
                  [
                    { text: 'Отмена', style: 'cancel' },
                    {
                      text: 'Сбросить',
                      style: 'destructive',
                      onPress: () => resetDemoData(),
                    },
                  ]
                );
              }}
              style={styles.row}>
              <Text style={[styles.rowText, { color: palette.red }]}>
                Восстановить демо-данные
              </Text>
            </Pressable>
          </View>

          <Text style={[styles.footerNote, { color: palette.textTertiary }]}>
            Dayflow хранит все задачи и заметки локально на вашем устройстве.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerSide: {
    minWidth: 70,
  },
  headerTitle: {
    fontFamily: Fonts.sans,
    fontSize: 17,
    fontWeight: '600',
  },
  doneText: {
    fontFamily: Fonts.sans,
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'right',
  },
  scrollContent: {
    padding: 16,
    alignItems: 'center',
  },
  innerColumn: {
    width: '100%',
    maxWidth: MaxContentWidth,
    gap: 10,
  },
  sectionLabel: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.4,
    marginLeft: 12,
    marginTop: 8,
  },
  card: {
    borderRadius: Radii.lg,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  rowText: {
    fontFamily: Fonts.sans,
    fontSize: 16,
    fontWeight: '500',
  },
  statusText: {
    fontFamily: Fonts.sans,
    fontSize: 15,
  },
  footerNote: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 14,
  },
});
