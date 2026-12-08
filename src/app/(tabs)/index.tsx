import { router } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FloatingAddButton } from '@/components/floating-add-button';
import { IOSIcon } from '@/components/ios-icon';
import { TaskEditorModal } from '@/components/task-editor-modal';
import { TaskRow } from '@/components/task-row';
import { EmptyState } from '@/components/ui/empty-state';
import { GlassButton } from '@/components/ui/glass-button';
import { GlassInput } from '@/components/ui/glass-input';
import { GlassSegmentedControl } from '@/components/ui/glass-segmented-control';
import { GlassSurface } from '@/components/ui/glass-surface';
import { ConcentricRadii, TypographyTokens } from '@/constants/design-tokens';
import { BottomTabInset, Fonts, MaxContentWidth } from '@/constants/theme';
import { haptics } from '@/services/haptics';
import { usePlanner } from '@/store/planner-context';
import type { TaskItem } from '@/types/planner';
import {
  formatRussianDateHeader,
  getTimeOfDayBucket,
  getTodayKey,
  parseTimeToMinutes,
} from '@/utils/date';

type FilterChip = 'all' | 'flagged' | 'reminders';

const FILTER_OPTIONS: { id: FilterChip; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'flagged', label: 'Важное' },
  { id: 'reminders', label: 'Напоминания' },
];

function sortTasks(items: TaskItem[]) {
  return [...items].sort((a, b) => {
    const aMin = parseTimeToMinutes(a.startTime) ?? 9999;
    const bMin = parseTimeToMinutes(b.startTime) ?? 9999;
    if (aMin !== bMin) return aMin - bMin;
    if (a.flagged !== b.flagged) return a.flagged ? -1 : 1;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export default function TodayScreen() {
  const {
    palette,
    tasks,
    lists,
    toggleTaskCompletion,
    toggleTaskFlag,
    updateTask,
  } = usePlanner();

  const [filter, setFilter] = useState<FilterChip>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCompleted, setShowCompleted] = useState(false);
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);

  const today = getTodayKey();
  const listMap = useMemo(() => new Map(lists.map((l) => [l.id, l])), [lists]);

  const matchesSearchAndFilter = useCallback(
    (task: TaskItem) => {
      if (filter === 'flagged' && !task.flagged) return false;
      if (filter === 'reminders' && !task.reminderEnabled) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        task.title.toLowerCase().includes(q) ||
        (task.notes?.toLowerCase().includes(q) ?? false) ||
        task.tags.some((tag) => tag.includes(q.replace(/^#/, '')))
      );
    },
    [filter, searchQuery]
  );

  const todayAll = useMemo(
    () => tasks.filter((t) => t.dueDate === today),
    [tasks, today]
  );

  const overdueTasks = useMemo(
    () =>
      sortTasks(
        tasks.filter(
          (t) => !t.completed && t.dueDate && t.dueDate < today && matchesSearchAndFilter(t)
        )
      ),
    [tasks, today, matchesSearchAndFilter]
  );

  const activeToday = useMemo(
    () =>
      sortTasks(
        todayAll.filter((t) => !t.completed && matchesSearchAndFilter(t))
      ),
    [todayAll, matchesSearchAndFilter]
  );

  const completedToday = useMemo(
    () =>
      sortTasks(
        todayAll.filter((t) => t.completed && matchesSearchAndFilter(t))
      ),
    [todayAll, matchesSearchAndFilter]
  );

  const buckets = useMemo(() => {
    const morning: TaskItem[] = [];
    const afternoon: TaskItem[] = [];
    const evening: TaskItem[] = [];
    const anytime: TaskItem[] = [];

    activeToday.forEach((task) => {
      const bucket = getTimeOfDayBucket(task.startTime);
      if (bucket === 'morning') morning.push(task);
      else if (bucket === 'afternoon') afternoon.push(task);
      else if (bucket === 'evening') evening.push(task);
      else anytime.push(task);
    });

    return [
      { key: 'morning', title: 'Утро', icon: 'sun' as const, color: palette.orange, items: morning },
      { key: 'afternoon', title: 'День', icon: 'clock' as const, color: palette.accent, items: afternoon },
      { key: 'evening', title: 'Вечер', icon: 'moon' as const, color: palette.indigo, items: evening },
      { key: 'anytime', title: 'В течение дня', icon: 'star' as const, color: palette.textSecondary, items: anytime },
    ].filter((b) => b.items.length > 0);
  }, [activeToday, palette]);

  const totalTodayCount = todayAll.length;
  const doneTodayCount = todayAll.filter((t) => t.completed).length;
  const progressRatio = totalTodayCount > 0 ? doneTodayCount / totalTodayCount : 0;

  const handleMoveOverdueToToday = async () => {
    haptics.success();
    for (const task of overdueTasks) {
      await updateTask(task.id, { dueDate: today });
    }
  };

  const openCreate = () => {
    setEditingTask(null);
    setEditorVisible(true);
  };

  const openEdit = (task: TaskItem) => {
    haptics.light();
    setEditingTask(task);
    setEditorVisible(true);
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: BottomTabInset + 48 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        <View style={styles.innerColumn}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerTextCol}>
              <Text style={[styles.dateSubtitle, { color: palette.accent }]}>
                {formatRussianDateHeader(today).toUpperCase()}
              </Text>
              <Text style={[styles.largeTitle, { color: palette.text }]}>Сегодня</Text>
            </View>

            <GlassButton
              icon="settings"
              size="icon"
              variant="glass"
              iconSize={19}
              accessibilityLabel="Настройки"
              onPress={() => router.push('/settings')}
            />
          </View>

          {/* Daily Focus Liquid Glass Card */}
          <GlassSurface
            level={1}
            radius={ConcentricRadii.panel}
            contentStyle={styles.progressCard}>
            <View style={styles.progressTop}>
              <View style={styles.progressCopy}>
                <Text style={[styles.progressHeadline, { color: palette.text }]}>
                  {totalTodayCount === 0
                    ? 'Свободный день'
                    : doneTodayCount === totalTodayCount
                      ? 'Все задачи выполнены'
                      : `Осталось ${totalTodayCount - doneTodayCount} из ${totalTodayCount}`}
                </Text>
                <Text style={[styles.progressSub, { color: palette.textSecondary }]}>
                  {totalTodayCount === 0
                    ? 'Добавьте главное дело или тайм-блок'
                    : `Выполнено ${Math.round(progressRatio * 100)}% плана на день`}
                </Text>
              </View>

              <View
                style={[
                  styles.countBadge,
                  {
                    backgroundColor:
                      progressRatio === 1 && totalTodayCount > 0
                        ? palette.greenSoft
                        : palette.accentSoft,
                  },
                ]}>
                <Text
                  style={[
                    styles.countBadgeText,
                    TypographyTokens.tabular,
                    {
                      color:
                        progressRatio === 1 && totalTodayCount > 0
                          ? palette.green
                          : palette.accent,
                    },
                  ]}>
                  {doneTodayCount}/{totalTodayCount}
                </Text>
              </View>
            </View>

            <View style={[styles.progressTrack, { backgroundColor: palette.inputBackground }]}>
              <View
                style={[
                  styles.progressFill,
                  {
                    backgroundColor:
                      progressRatio === 1 && totalTodayCount > 0 ? palette.green : palette.accent,
                    width: `${Math.round(progressRatio * 100)}%`,
                  },
                ]}
              />
            </View>
          </GlassSurface>

          {/* Search & Sliding Segmented Filter */}
          <View style={styles.controlsStack}>
            <GlassInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              onClear={() => setSearchQuery('')}
              placeholder="Поиск задач или #тегов..."
            />

            <GlassSegmentedControl
              options={FILTER_OPTIONS}
              value={filter}
              onChange={setFilter}
            />
          </View>

          {/* Overdue Section */}
          {overdueTasks.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionTitleRow}>
                  <IOSIcon name="bell" size={14} filled color={palette.red} />
                  <Text style={[styles.sectionTitle, { color: palette.red }]}>
                    Просрочено · {overdueTasks.length}
                  </Text>
                </View>
                <GlassButton
                  label="На сегодня"
                  size="sm"
                  variant="tinted"
                  accentColor={palette.accent}
                  onPress={handleMoveOverdueToToday}
                />
              </View>

              <GlassSurface level={1} fast radius={ConcentricRadii.card}>
                {overdueTasks.map((task, idx) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    list={listMap.get(task.listId)}
                    isLast={idx === overdueTasks.length - 1}
                    onPress={openEdit}
                    onToggleComplete={toggleTaskCompletion}
                    onToggleFlag={toggleTaskFlag}
                  />
                ))}
              </GlassSurface>
            </View>
          ) : null}

          {/* Time-of-day Buckets */}
          {buckets.map((bucket) => (
            <View key={bucket.key} style={styles.section}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionTitleRow}>
                  <IOSIcon name={bucket.icon} size={14} filled color={bucket.color} />
                  <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
                    {bucket.title}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.sectionCount,
                    TypographyTokens.tabular,
                    { color: palette.textTertiary },
                  ]}>
                  {bucket.items.length}
                </Text>
              </View>

              <GlassSurface level={1} fast radius={ConcentricRadii.card}>
                {bucket.items.map((task, idx) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    list={listMap.get(task.listId)}
                    showDateBadge={false}
                    isLast={idx === bucket.items.length - 1}
                    onPress={openEdit}
                    onToggleComplete={toggleTaskCompletion}
                    onToggleFlag={toggleTaskFlag}
                  />
                ))}
              </GlassSurface>
            </View>
          ))}

          {/* Empty State */}
          {activeToday.length === 0 && overdueTasks.length === 0 ? (
            <EmptyState
              icon="sparkles"
              iconColor={palette.accent}
              iconBg={palette.accentSoft}
              title={searchQuery || filter !== 'all' ? 'Ничего не найдено' : 'Спокойный день'}
              description={
                searchQuery || filter !== 'all'
                  ? 'Попробуйте изменить фильтр или поисковый запрос.'
                  : 'Запланируйте важное дело, тайм-блок или напоминание на сегодня.'
              }
              actionLabel={searchQuery || filter !== 'all' ? undefined : 'Добавить задачу'}
              onAction={openCreate}
            />
          ) : null}

          {/* Completed Today Drawer */}
          {completedToday.length > 0 ? (
            <View style={styles.section}>
              <Pressable
                onPress={() => {
                  haptics.selection();
                  setShowCompleted((v) => !v);
                }}
                style={styles.completedToggle}>
                <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
                  Выполнено · {completedToday.length}
                </Text>
                <Text style={[styles.sectionAction, { color: palette.accent }]}>
                  {showCompleted ? 'Скрыть' : 'Показать'}
                </Text>
              </Pressable>

              {showCompleted ? (
                <GlassSurface level={1} fast radius={ConcentricRadii.card}>
                  {completedToday.map((task, idx) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      list={listMap.get(task.listId)}
                      showDateBadge={false}
                      isLast={idx === completedToday.length - 1}
                      onPress={openEdit}
                      onToggleComplete={toggleTaskCompletion}
                      onToggleFlag={toggleTaskFlag}
                    />
                  ))}
                </GlassSurface>
              ) : null}
            </View>
          ) : null}
        </View>
      </ScrollView>

      <FloatingAddButton
        onPress={openCreate}
        accessibilityLabel="Добавить задачу на сегодня"
      />

      <TaskEditorModal
        visible={editorVisible}
        editingTask={editingTask}
        defaultDate={today}
        onClose={() => setEditorVisible(false)}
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
    paddingTop: 10,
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
    marginTop: 4,
  },
  headerTextCol: {
    gap: 3,
  },
  dateSubtitle: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  largeTitle: {
    fontFamily: Fonts.sans,
    ...TypographyTokens.largeTitle,
  },
  progressCard: {
    padding: 18,
    gap: 14,
  },
  progressTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  progressCopy: {
    flex: 1,
    gap: 2,
  },
  progressHeadline: {
    fontFamily: Fonts.sans,
    ...TypographyTokens.headline,
  },
  progressSub: {
    fontFamily: Fonts.sans,
    fontSize: 13,
  },
  countBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: ConcentricRadii.pill,
  },
  countBadgeText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    fontWeight: '700',
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  controlsStack: {
    gap: 12,
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sectionTitle: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  sectionCount: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    fontWeight: '600',
  },
  sectionAction: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    fontWeight: '600',
  },
  completedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 38,
    paddingHorizontal: 4,
  },
});
