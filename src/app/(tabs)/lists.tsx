import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FloatingAddButton } from '@/components/floating-add-button';
import { IOSIcon } from '@/components/ios-icon';
import { ListEditorModal } from '@/components/list-editor-modal';
import { TaskEditorModal } from '@/components/task-editor-modal';
import { GlassButton } from '@/components/ui/glass-button';
import { GlassContextMenu } from '@/components/ui/glass-context-menu';
import { GlassSurface } from '@/components/ui/glass-surface';
import { ConcentricRadii, TypographyTokens } from '@/constants/design-tokens';
import { BottomTabInset, Fonts, MaxContentWidth } from '@/constants/theme';
import { haptics } from '@/services/haptics';
import { usePlanner } from '@/store/planner-context';
import type { AppIconName, TaskList } from '@/types/planner';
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
  const [contextList, setContextList] = useState<TaskList | null>(null);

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

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: BottomTabInset + 48 },
        ]}
        showsVerticalScrollIndicator={false}>
        <View style={styles.innerColumn}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerCopy}>
              <Text style={[styles.subtitle, { color: palette.indigo }]}>УМНЫЕ ПАПКИ</Text>
              <Text style={[styles.largeTitle, { color: palette.text }]}>Списки</Text>
            </View>
            <GlassButton
              label="Список"
              icon="plus"
              size="sm"
              variant="glass"
              onPress={() => setListModalVisible(true)}
            />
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
                style={({ pressed }) => [styles.bentoSlot, pressed && styles.pressedCard]}>
                <GlassSurface
                  level={1}
                  fast
                  radius={ConcentricRadii.card}
                  contentStyle={styles.bentoCard}>
                  <View style={styles.bentoTop}>
                    <View
                      style={[
                        styles.bentoCircle,
                        { backgroundColor: tile.color, shadowColor: tile.color },
                      ]}>
                      <IOSIcon name={tile.icon} size={17} filled color="#FFFFFF" />
                    </View>
                    <Text
                      style={[
                        styles.bentoCount,
                        TypographyTokens.tabular,
                        { color: palette.text },
                      ]}>
                      {tile.count}
                    </Text>
                  </View>
                  <Text style={[styles.bentoTitle, { color: palette.textSecondary }]}>
                    {tile.title}
                  </Text>
                </GlassSurface>
              </Pressable>
            ))}
          </View>

          {/* Completed Full-Width Tile */}
          <Pressable
            onPress={() => {
              haptics.light();
              router.push('/list/completed');
            }}
            style={({ pressed }) => pressed && styles.pressedCard}>
            <GlassSurface
              level={1}
              fast
              radius={ConcentricRadii.card}
              contentStyle={styles.completedRow}>
              <View style={styles.rowLeft}>
                <View style={[styles.smallCircle, { backgroundColor: palette.green }]}>
                  <IOSIcon name="checkmark" size={15} color="#FFFFFF" weight="bold" />
                </View>
                <Text style={[styles.rowTitle, { color: palette.text }]}>Выполненные</Text>
              </View>
              <View style={styles.rowRight}>
                <Text
                  style={[
                    styles.rowCount,
                    TypographyTokens.tabular,
                    { color: palette.textSecondary },
                  ]}>
                  {smartCounts.completed}
                </Text>
                <IOSIcon name="chevronRight" size={15} color={palette.textTertiary} />
              </View>
            </GlassSurface>
          </Pressable>

          {/* Custom Lists Section */}
          <View style={styles.section}>
            <Text style={[styles.sectionHeader, { color: palette.text }]}>Мои списки</Text>
            <GlassSurface level={1} fast radius={ConcentricRadii.card}>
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
                    onLongPress={() => {
                      haptics.medium();
                      setContextList(item);
                    }}
                    style={({ pressed }) => [
                      styles.listRow,
                      pressed && { backgroundColor: palette.inputBackground },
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
                          style={[
                            styles.rowCount,
                            TypographyTokens.tabular,
                            { color: palette.textSecondary },
                          ]}>
                          {count}
                        </Text>
                        <IOSIcon name="chevronRight" size={15} color={palette.textTertiary} />
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </GlassSurface>
            <Text style={[styles.hintText, { color: palette.textTertiary }]}>
              Удерживайте список, чтобы открыть меню действий
            </Text>
          </View>

          {/* Tags Section */}
          {taskTagsWithCount.length > 0 ? (
            <View style={styles.section}>
              <Text style={[styles.sectionHeader, { color: palette.text }]}>Теги</Text>
              <GlassSurface
                level={1}
                fast
                radius={ConcentricRadii.card}
                contentStyle={styles.tagsCard}>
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
                        pressed && { opacity: 0.78, transform: [{ scale: 0.97 }] },
                      ]}>
                      <Text style={[styles.tagPillText, { color: palette.accent }]}>
                        #{tag}
                      </Text>
                      <Text
                        style={[
                          styles.tagCount,
                          TypographyTokens.tabular,
                          { color: palette.textSecondary },
                        ]}>
                        {count}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </GlassSurface>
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

      <GlassContextMenu
        visible={Boolean(contextList)}
        title={contextList?.name}
        subtitle="Задачи при удалении перенесутся во «Входящие»"
        onClose={() => setContextList(null)}
        items={
          contextList
            ? [
                {
                  id: 'open',
                  label: 'Открыть список',
                  icon: 'arrowRight',
                  onPress: () => router.push(`/list/${contextList.id}`),
                },
                {
                  id: 'delete',
                  label: 'Удалить список',
                  icon: 'trash',
                  destructive: true,
                  onPress: () => deleteList(contextList.id),
                },
              ]
            : []
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
    alignItems: 'center',
  },
  innerColumn: {
    width: '100%',
    maxWidth: MaxContentWidth,
    gap: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  headerCopy: {
    gap: 3,
  },
  subtitle: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  largeTitle: {
    fontFamily: Fonts.sans,
    ...TypographyTokens.largeTitle,
  },
  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  bentoSlot: {
    width: '47.5%',
    flexGrow: 1,
  },
  bentoCard: {
    padding: 16,
    gap: 12,
  },
  pressedCard: {
    opacity: 0.9,
    transform: [{ scale: 0.97 }],
  },
  bentoTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bentoCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
  },
  bentoCount: {
    fontFamily: Fonts.sans,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  bentoTitle: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    fontWeight: '600',
  },
  completedRow: {
    paddingHorizontal: 16,
    paddingVertical: 14,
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
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontFamily: Fonts.sans,
    fontSize: 16,
    fontWeight: '500',
    letterSpacing: -0.15,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowCount: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    fontWeight: '600',
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    fontFamily: Fonts.sans,
    ...TypographyTokens.title2,
    marginLeft: 2,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    gap: 12,
  },
  listRowBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 15,
    paddingRight: 16,
  },
  hintText: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    marginLeft: 4,
  },
  tagsCard: {
    padding: 16,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: ConcentricRadii.pill,
  },
  tagPillText: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    fontWeight: '600',
  },
  tagCount: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '700',
  },
});
