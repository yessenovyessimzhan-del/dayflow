import { router } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FloatingAddButton } from '@/components/floating-add-button';
import { IOSIcon } from '@/components/ios-icon';
import { TaskEditorModal } from '@/components/task-editor-modal';
import { TaskRow } from '@/components/task-row';
import { BottomTabInset, Fonts, MaxContentWidth, Radii } from '@/constants/theme';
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

  const sortTasks = (items: TaskItem[]) =>
    [...items].sort((a, b) => {
      const aMin = parseTimeToMinutes(a.startTime) ?? 9999;
      const bMin = parseTimeToMinutes(b.startTime) ?? 9999;
      if (aMin !== bMin) return aMin - bMin;
      if (a.flagged !== b.flagged) return a.flagged ? -1 : 1;
      return b.createdAt.localeCompare(a.createdAt);
    });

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
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: palette.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: BottomTabInset + 40 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        <View style={styles.innerColumn}>
          {/* Top Large Title Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerTextCol}>
              <Text style={[styles.dateSubtitle, { color: palette.accent }]}>
                {formatRussianDateHeader(today).toUpperCase()}
              </Text>
              <Text style={[styles.largeTitle, { color: palette.text }]}>Сегодня</Text>
            </View>

            <Pressable
              onPress={() => {
                haptics.light();
                router.push('/settings');
              }}
              style={[styles.settingsBtn, { backgroundColor: palette.card }]}>
              <IOSIcon name="settings" size={19} color={palette.textSecondary} />
            </Pressable>
          </View>

          {/* Daily Focus Progress Card */}
          <View style={[styles.progressCard, { backgroundColor: palette.card }]}>
            <View style={styles.progressTop}>
              <View>
                <Text style={[styles.progressHeadline, { color: palette.text }]}>
                  {totalTodayCount === 0
                    ? 'Свободный день'
                    : doneTodayCount === totalTodayCount
                      ? 'Все задачи на сегодня выполнены!'
                      : `Осталось ${totalTodayCount - doneTodayCount} из ${totalTodayCount}`}
                </Text>
                <Text style={[styles.progressSub, { color: palette.textSecondary }]}>
                  {totalTodayCount === 0
                    ? 'Добавьте главное дело или время для фокуса'
                    : `Выполнено ${Math.round(progressRatio * 100)}% плана`}
                </Text>
              </View>

              <View style={[styles.countBadge, { backgroundColor: palette.accentSoft }]}>
                <Text style={[styles.countBadgeText, styles.tabular, { color: palette.accent }]}>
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
          </View>

          {/* Search & Quick Filter Pills */}
          <View style={[styles.searchBar, { backgroundColor: palette.card }]}>
            <IOSIcon name="search" size={16} color={palette.textTertiary} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Поиск задач или #тегов..."
              placeholderTextColor={palette.textTertiary}
              style={[styles.searchInput, { color: palette.text }]}
            />
            {searchQuery ? (
              <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                <IOSIcon name="close" size={16} filled color={palette.textTertiary} />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.filterRow}>
            {(
              [
                { id: 'all', label: 'Все' },
                { id: 'flagged', label: 'Важное' },
                { id: 'reminders', label: 'Напоминания' },
              ] as const
            ).map((chip) => {
              const active = filter === chip.id;
              return (
                <Pressable
                  key={chip.id}
                  onPress={() => {
                    haptics.selection();
                    setFilter(chip.id);
                  }}
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: active ? palette.text : palette.card,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.filterText,
                      { color: active ? palette.background : palette.textSecondary },
                    ]}>
                    {chip.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Overdue Section */}
          {overdueTasks.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionTitleRow}>
                  <IOSIcon name="bell" size={14} filled color={palette.red} />
                  <Text style={[styles.sectionTitle, { color: palette.red }]}>
                    Просрочено ({overdueTasks.length})
                  </Text>
                </View>
                <Pressable onPress={handleMoveOverdueToToday} hitSlop={8}>
                  <Text style={[styles.sectionAction, { color: palette.accent }]}>
                    На сегодня
                  </Text>
                </Pressable>
              </View>

              <View style={[styles.card, { backgroundColor: palette.card }]}>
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
              </View>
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
                <Text style={[styles.sectionCount, styles.tabular, { color: palette.textTertiary }]}>
                  {bucket.items.length}
                </Text>
              </View>

              <View style={[styles.card, { backgroundColor: palette.card }]}>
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
              </View>
            </View>
          ))}

          {/* Empty State */}
          {activeToday.length === 0 && overdueTasks.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: palette.card }]}>
              <View style={[styles.emptyIcon, { backgroundColor: palette.accentSoft }]}>
                <IOSIcon name="sparkles" size={24} color={palette.accent} />
              </View>
              <Text style={[styles.emptyTitle, { color: palette.text }]}>
                {searchQuery || filter !== 'all' ? 'Ничего не найдено' : 'Всё спокойно'}
              </Text>
              <Text style={[styles.emptyBody, { color: palette.textSecondary }]}>
                {searchQuery || filter !== 'all'
                  ? 'Попробуйте изменить фильтр или поисковый запрос.'
                  : 'Нажмите «+», чтобы запланировать задачу, тайм-блок или напоминание на сегодня.'}
              </Text>
            </View>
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
                  Выполнено ({completedToday.length})
                </Text>
                <Text style={[styles.sectionAction, { color: palette.accent }]}>
                  {showCompleted ? 'Скрыть' : 'Показать'}
                </Text>
              </Pressable>

              {showCompleted ? (
                <View style={[styles.card, { backgroundColor: palette.card }]}>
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
                </View>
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
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    alignItems: 'center',
  },
  innerColumn: {
    width: '100%',
    maxWidth: MaxContentWidth,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  headerTextCol: {
    gap: 2,
  },
  dateSubtitle: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  largeTitle: {
    fontFamily: Fonts.sans,
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  settingsBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  progressCard: {
    borderRadius: Radii.lg,
    padding: 16,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 1,
  },
  progressTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  progressHeadline: {
    fontFamily: Fonts.sans,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  progressSub: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    marginTop: 2,
  },
  countBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  countBadgeText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    fontWeight: '700',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: Radii.md,
  },
  searchInput: {
    flex: 1,
    fontFamily: Fonts.sans,
    fontSize: 15,
    paddingVertical: 0,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  filterText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    fontWeight: '600',
  },
  section: {
    gap: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginTop: 4,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
  card: {
    borderRadius: Radii.lg,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 1,
  },
  emptyCard: {
    borderRadius: Radii.xl,
    padding: 28,
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontFamily: Fonts.sans,
    fontSize: 18,
    fontWeight: '600',
  },
  emptyBody: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 280,
  },
  completedToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
});
