import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AmbientBackground } from '@/components/ui/ambient-background';
import { GlassButton } from '@/components/ui/glass-button';
import { GlassSegmentedControl } from '@/components/ui/glass-segmented-control';
import { GlassSurface } from '@/components/ui/glass-surface';
import { ConcentricRadii, TypographyTokens } from '@/constants/design-tokens';
import { Fonts, MaxContentWidth } from '@/constants/theme';
import { haptics } from '@/services/haptics';
import {
  getNotificationPermissionStatus,
  requestNotificationPermission,
  sendTestNotification,
} from '@/services/notifications';
import { usePlanner } from '@/store/planner-context';
import type { ThemePreference } from '@/types/planner';

const THEME_OPTIONS: { id: ThemePreference; label: string }[] = [
  { id: 'system', label: 'Система' },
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
        'Разрешите уведомления в настройках iPhone (в веб-версии системные пуши отключены).'
      );
    }
  };

  return (
    <View style={styles.root}>
      <AmbientBackground />
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <View style={[styles.header, { borderBottomColor: palette.separator }]}>
          <View style={styles.headerSide} />
          <Text style={[styles.headerTitle, { color: palette.text }]}>Настройки</Text>
          <View style={[styles.headerSide, styles.headerRight]}>
            <GlassButton
              label="Готово"
              size="sm"
              variant="tinted"
              onPress={() => router.back()}
            />
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.innerColumn}>
            <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>ОФОРМЛЕНИЕ</Text>
            <GlassSegmentedControl
              options={THEME_OPTIONS}
              value={themePreference}
              onChange={setThemePreference}
            />

            <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>НАПОМИНАНИЯ</Text>
            <GlassSurface level={1} fast radius={ConcentricRadii.card}>
              <View
                style={[
                  styles.row,
                  {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: palette.separator,
                  },
                ]}>
                <Text style={[styles.rowText, { color: palette.text }]}>Статус разрешений</Text>
                <View style={[styles.statusBadge, { backgroundColor: palette.inputBackground }]}>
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
              </View>

              <Pressable
                onPress={async () => {
                  haptics.light();
                  await requestNotificationPermission();
                  const status = await getNotificationPermissionStatus();
                  setNotifStatus(status);
                }}
                style={({ pressed }) => [
                  styles.row,
                  {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: palette.separator,
                  },
                  pressed && { backgroundColor: palette.inputBackground },
                ]}>
                <Text style={[styles.rowText, { color: palette.accent }]}>
                  Запросить разрешение
                </Text>
              </Pressable>

              <Pressable
                onPress={handleTestNotification}
                style={({ pressed }) => [
                  styles.row,
                  pressed && { backgroundColor: palette.inputBackground },
                ]}>
                <Text style={[styles.rowText, { color: palette.accent }]}>
                  Отправить тестовое уведомление
                </Text>
              </Pressable>
            </GlassSurface>

            <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>ДАННЫЕ</Text>
            <GlassSurface level={1} fast radius={ConcentricRadii.card}>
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
                style={({ pressed }) => [
                  styles.row,
                  {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: palette.separator,
                  },
                  pressed && completedCount > 0 && { backgroundColor: palette.inputBackground },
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
                style={({ pressed }) => [
                  styles.row,
                  pressed && { backgroundColor: palette.redSoft },
                ]}>
                <Text style={[styles.rowText, { color: palette.red }]}>
                  Восстановить демо-данные
                </Text>
              </Pressable>
            </GlassSurface>

            <Text style={[styles.footerNote, { color: palette.textTertiary }]}>
              Dayflow · iOS Liquid Glass · Все данные хранятся локально на устройстве.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  safe: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerSide: {
    minWidth: 84,
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  headerTitle: {
    fontFamily: Fonts.sans,
    ...TypographyTokens.headline,
  },
  scrollContent: {
    padding: 18,
    alignItems: 'center',
  },
  innerColumn: {
    width: '100%',
    maxWidth: MaxContentWidth,
    gap: 12,
  },
  sectionLabel: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginLeft: 10,
    marginTop: 10,
  },
  row: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  rowText: {
    fontFamily: Fonts.sans,
    fontSize: 16,
    fontWeight: '500',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: ConcentricRadii.pill,
  },
  statusText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    fontWeight: '600',
  },
  footerNote: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 18,
  },
});
