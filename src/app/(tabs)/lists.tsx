import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FloatingAddButton } from '@/components/floating-add-button';
import { IOSIcon } from '@/components/ios-icon';
import { ListEditorModal } from '@/components/list-editor-modal';
import { TaskEditorModal } from '@/components/task-editor-modal';
import { BottomTabInset, Fonts, MaxContentWidth, Radii } from '@/constants/theme';
import { haptics } from '@/services/haptics';
import { usePlanner } from '@/store/planner-context';
import type { AppIconName } from '@/types/planner';
import { getTodayKey } from '@/utils/date';

interface SmartTile {
  id: string;
  title: string;
  count: number;
  color: string;
  icon: AppIconName;
}

export default function ListsScreen() {
  const { palette, tasks, lists, deleteList } = usePlanner();
  const [listModalVisible, setListModalVisible] = useState(false);
  const [taskModalVisible, setTaskModalVisible] = useState(false);

  const today = getTodayKey();

  const smartCounts = useMemo(() => {
    const active = tasks.filter((t) => !t.completed);
    return {
      today: active.filter((t) => t.dueDate === today).length,
      scheduled: active.filter((t) => Boolean(t.dueDate)).length,
      important: active.filter((t) => t.flagged || t.priority === 'high').length,
      inbox: active.filter((t) => t.listId === 'inbox').length,
      completed: tasks.filter((t) => t.completed).length,
    };
  }, [tasks, today]);

  const smartTiles: SmartTile[] = [
    {
      id: 'today',
      title: 'Сегодня',
      count: smartCounts.today,
      color: palette.accent,
      icon: 'star',
    },
    {
      id: 'scheduled',
      title: 'Запланировано',
      count: smartCounts.scheduled,
      color: palette.orange,
      icon: 'calendar',
    },
    {
      id: 'important',
      title: 'Важное',
      count: smartCounts.important,
      color: palette.red,
      icon: 'flag',
    },
    {
      id: 'inbox',
      title: 'Входящие',
      count: smartCounts.inbox,
      color: palette.indigo,
      icon: 'tray',
    },
  ];

  const listTaskCounts = useMemo(() => {
    const map = new Map<string, number>();
    tasks.forEach((t) => {
      if (!t.completed) {
        map.set(t.listId, (map.get(t.listId) ?? 0) + 1);
      }
    });
    return map;
  }, [tasks]);

  const taskTagsWithCount = useMemo(() => {
    const map = new Map<string, number>();
    tasks.forEach((t) => {
      if (!t.completed) {
        t.tags.forEach((tag) => map.set(tag, (map.get(tag) ?? 0) + 1));
      }
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [tasks]);

  const confirmDeleteList = (id: string, name: string) => {
    haptics.medium();
    Alert.alert(
      `Удалить «${name}»?`,
      'Задачи из этого списка не пропадут — они перенесутся во «Входящие».',
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Удалить',
          style: 'destructive',
          onPress: () => deleteList(id),
        },
      ]
    );
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: palette.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: BottomTabInset + 40 },
        ]}
        showsVerticalScrollIndicator={false}>
        <View style={styles.innerColumn}>
          {/* Header */}
          <View style={styles.headerRow}>
            <Text style={[styles.largeTitle, { color: palette.text }]}>Списки</Text>
            <Pressable
              onPress={() => {
                haptics.light();
                setListModalVisible(true);
              }}
              style={[styles.addListPill, { backgroundColor: palette.card }]}>
              <IOSIcon name="plus" size={16} color={palette.accent} weight="semibold" />
              <Text style={[styles.addListText, { color: palette.accent }]}>Список</Text>
            </Pressable>
          </View>

          {/* 2x2 Smart Bento Grid */}
          <View style={styles.bentoGrid}>
            {smartTiles.map((tile) => (
              <Pressable
                key={tile.id}
                onPress={() => {
                  haptics.light();
                  router.push(`/list/${tile.id}`);
                }}
                style={({ pressed }) => [
                  styles.bentoCard,
                  { backgroundColor: palette.card },
                  pressed && styles.pressedCard,
                ]}>
                <View style={styles.bentoTop}>
                  <View style={[styles.bentoCircle, { backgroundColor: tile.color }]}>
                    <IOSIcon name={tile.icon} size={17} filled color="#FFFFFF" />
                  </View>
                  <Text style={[styles.bentoCount, styles.tabular, { color: palette.text }]}>
                    {tile.count}
                  </Text>
                </View>
                <Text style={[styles.bentoTitle, { color: palette.textSecondary }]}>
                  {tile.title}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Completed Full-Width Tile */}
          <Pressable
            onPress={() => {
              haptics.light();
              router.push('/list/completed');
            }}
            style={({ pressed }) => [
              styles.completedRow,
              { backgroundColor: palette.card },
              pressed && styles.pressedCard,
            ]}>
            <View style={styles.rowLeft}>
              <View style={[styles.smallCircle, { backgroundColor: palette.green }]}>
                <IOSIcon name="checkmark" size={15} color="#FFFFFF" weight="bold" />
              </View>
              <Text style={[styles.rowTitle, { color: palette.text }]}>Выполненные</Text>
            </View>
            <View style={styles.rowRight}>
              <Text style={[styles.rowCount, styles.tabular, { color: palette.textSecondary }]}>
                {smartCounts.completed}
              </Text>
              <IOSIcon name="chevronRight" size={15} color={palette.textTertiary} />
            </View>
          </Pressable>

          {/* Custom Lists Section */}
          <View style={styles.section}>
            <Text style={[styles.sectionHeader, { color: palette.text }]}>Мои списки</Text>
            <View style={[styles.groupedCard, { backgroundColor: palette.card }]}>
              {lists.map((item, idx) => {
                const count = listTaskCounts.get(item.id) ?? 0;
                const isLast = idx === lists.length - 1;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      haptics.light();
                      router.push(`/list/${item.id}`);
                    }}
                    onLongPress={() => confirmDeleteList(item.id, item.name)}
                    style={({ pressed }) => [
                      styles.listRow,
                      pressed && { backgroundColor: palette.backgroundElement },
                    ]}>
                    <View style={[styles.smallCircle, { backgroundColor: item.color }]}>
                      <IOSIcon name={item.icon} size={15} filled color="#FFFFFF" />
                    </View>
                    <View
                      style={[
                        styles.listRowBody,
                        !isLast && {
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderBottomColor: palette.separator,
                        },
                      ]}>
                      <Text style={[styles.rowTitle, { color: palette.text }]}>{item.name}</Text>
                      <View style={styles.rowRight}>
                        <Text
                          style={[styles.rowCount, styles.tabular, { color: palette.textSecondary }]}>
                          {count}
                        </Text>
                        <IOSIcon name="chevronRight" size={15} color={palette.textTertiary} />
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
            <Text style={[styles.hintText, { color: palette.textTertiary }]}>
              Удерживайте список, чтобы удалить его
            </Text>
          </View>

          {/* Tags Section */}
          {taskTagsWithCount.length > 0 ? (
            <View style={styles.section}>
              <Text style={[styles.sectionHeader, { color: palette.text }]}>Теги</Text>
              <View style={[styles.tagsCard, { backgroundColor: palette.card }]}>
                <View style={styles.tagsWrap}>
                  {taskTagsWithCount.map(([tag, count]) => (
                    <Pressable
                      key={tag}
                      onPress={() => {
                        haptics.light();
                        router.push(`/list/${encodeURIComponent(`tag:${tag}`)}`);
                      }}
                      style={({ pressed }) => [
                        styles.tagPill,
                        { backgroundColor: palette.accentSoft },
                        pressed && { opacity: 0.75 },
                      ]}>
                      <Text style={[styles.tagPillText, { color: palette.accent }]}>
                        #{tag}
                      </Text>
                      <Text
                        style={[
                          styles.tagCount,
                          styles.tabular,
                          { color: palette.textSecondary },
                        ]}>
                        {count}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>

      <FloatingAddButton
        onPress={() => setTaskModalVisible(true)}
        accessibilityLabel="Добавить задачу"
      />

      <ListEditorModal visible={listModalVisible} onClose={() => setListModalVisible(false)} />

      <TaskEditorModal
        visible={taskModalVisible}
        defaultListId="inbox"
        onClose={() => setTaskModalVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    alignItems: 'center',
  },
  innerColumn: {
    width: '100%',
    maxWidth: MaxContentWidth,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  largeTitle: {
    fontFamily: Fonts.sans,
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  addListPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  addListText: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    fontWeight: '600',
  },
  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  bentoCard: {
    width: '48%',
    flexGrow: 1,
    borderRadius: Radii.lg,
    padding: 14,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  pressedCard: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  bentoTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bentoCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bentoCount: {
    fontFamily: Fonts.sans,
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  bentoTitle: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    fontWeight: '600',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  completedRow: {
    borderRadius: Radii.lg,
    paddingHorizontal: 14,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  smallCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontFamily: Fonts.sans,
    fontSize: 16,
    fontWeight: '500',
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowCount: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    fontWeight: '500',
  },
  section: {
    gap: 8,
    marginTop: 4,
  },
  sectionHeader: {
    fontFamily: Fonts.sans,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.3,
    marginLeft: 2,
  },
  groupedCard: {
    borderRadius: Radii.lg,
    overflow: 'hidden',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    gap: 12,
  },
  listRowBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingRight: 14,
  },
  hintText: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    marginLeft: 4,
  },
  tagsCard: {
    borderRadius: Radii.lg,
    padding: 14,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  tagPillText: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    fontWeight: '600',
  },
  tagCount: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '600',
  },
});
