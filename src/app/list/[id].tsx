import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FloatingAddButton } from '@/components/floating-add-button';
import { IOSIcon } from '@/components/ios-icon';
import { TaskEditorModal } from '@/components/task-editor-modal';
import { TaskRow } from '@/components/task-row';
import { Fonts, MaxContentWidth, Radii } from '@/constants/theme';
import { haptics } from '@/services/haptics';
import { usePlanner } from '@/store/planner-context';
import type { TaskItem } from '@/types/planner';
import { getTodayKey, parseTimeToMinutes } from '@/utils/date';

export default function ListDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const decodedId = decodeURIComponent(id ?? 'inbox');
  const { palette, tasks, lists, toggleTaskCompletion, toggleTaskFlag } = usePlanner();

  const [showCompleted, setShowCompleted] = useState(decodedId === 'completed');
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);

  const today = getTodayKey();
  const listMap = useMemo(() => new Map(lists.map((l) => [l.id, l])), [lists]);

  const meta = useMemo(() => {
    if (decodedId === 'today') return { title: 'Сегодня', color: palette.accent };
    if (decodedId === 'scheduled') return { title: 'Запланировано', color: palette.orange };
    if (decodedId === 'important') return { title: 'Важное', color: palette.red };
    if (decodedId === 'inbox') return { title: 'Входящие', color: palette.indigo };
    if (decodedId === 'completed') return { title: 'Выполненные', color: palette.green };
    if (decodedId.startsWith('tag:')) {
      return { title: `#${decodedId.slice(4)}`, color: palette.accent };
    }
    const found = listMap.get(decodedId);
    return { title: found?.name ?? 'Список', color: found?.color ?? palette.accent };
  }, [decodedId, listMap, palette]);

  const filteredTasks = useMemo(() => {
    return tasks
      .filter((t) => {
        if (decodedId === 'today') return t.dueDate === today;
        if (decodedId === 'scheduled') return Boolean(t.dueDate);
        if (decodedId === 'important') return t.flagged || t.priority === 'high';
        if (decodedId === 'inbox') return t.listId === 'inbox';
        if (decodedId === 'completed') return t.completed;
        if (decodedId.startsWith('tag:')) return t.tags.includes(decodedId.slice(4));
        return t.listId === decodedId;
      })
      .sort((a, b) => {
        const dateA = a.dueDate ?? '9999-99-99';
        const dateB = b.dueDate ?? '9999-99-99';
        if (dateA !== dateB) return dateA.localeCompare(dateB);
        const timeA = parseTimeToMinutes(a.startTime) ?? 9999;
        const timeB = parseTimeToMinutes(b.startTime) ?? 9999;
        return timeA - timeB;
      });
  }, [tasks, decodedId, today]);

  const activeItems = useMemo(
    () => (decodedId === 'completed' ? [] : filteredTasks.filter((t) => !t.completed)),
    [filteredTasks, decodedId]
  );

  const completedItems = useMemo(
    () => filteredTasks.filter((t) => t.completed),
    [filteredTasks]
  );

  const openEdit = (task: TaskItem) => {
    haptics.light();
    setEditingTask(task);
    setEditorVisible(true);
  };

  const defaultListId =
    decodedId !== 'today' &&
    decodedId !== 'scheduled' &&
    decodedId !== 'important' &&
    decodedId !== 'completed' &&
    !decodedId.startsWith('tag:')
      ? decodedId
      : 'inbox';

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.safe, { backgroundColor: palette.background }]}>
      {/* Top iOS Back Nav */}
      <View style={styles.navBar}>
        <Pressable
          onPress={() => {
            haptics.light();
            router.back();
          }}
          hitSlop={10}
          style={styles.backBtn}>
          <IOSIcon name="chevronLeft" size={20} color={palette.accent} weight="semibold" />
          <Text style={[styles.backText, { color: palette.accent }]}>Списки</Text>
        </Pressable>

        {decodedId !== 'completed' && completedItems.length > 0 ? (
          <Pressable
            onPress={() => {
              haptics.selection();
              setShowCompleted((v) => !v);
            }}
            hitSlop={8}>
            <Text style={[styles.toggleDoneText, { color: palette.accent }]}>
              {showCompleted ? 'Скрыть готовые' : `Готовые (${completedItems.length})`}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <View style={styles.innerColumn}>
          <View style={styles.titleRow}>
            <Text style={[styles.largeTitle, { color: meta.color }]}>{meta.title}</Text>
            <Text style={[styles.totalCount, styles.tabular, { color: palette.textSecondary }]}>
              {decodedId === 'completed' ? completedItems.length : activeItems.length}
            </Text>
          </View>

          {activeItems.length > 0 ? (
            <View style={[styles.card, { backgroundColor: palette.card }]}>
              {activeItems.map((task, idx) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  list={listMap.get(task.listId)}
                  showListBadge={defaultListId === 'inbox' || decodedId === 'today' || decodedId === 'scheduled' || decodedId === 'important' || decodedId.startsWith('tag:')}
                  isLast={idx === activeItems.length - 1}
                  onPress={openEdit}
                  onToggleComplete={toggleTaskCompletion}
                  onToggleFlag={toggleTaskFlag}
                />
              ))}
            </View>
          ) : decodedId !== 'completed' ? (
            <View style={[styles.emptyCard, { backgroundColor: palette.card }]}>
              <Text style={[styles.emptyTitle, { color: palette.text }]}>Нет активных задач</Text>
              <Text style={[styles.emptyBody, { color: palette.textSecondary }]}>
                Нажмите «+», чтобы добавить новое напоминание в этот раздел.
              </Text>
            </View>
          ) : null}

          {showCompleted && completedItems.length > 0 ? (
            <View style={styles.completedSection}>
              {decodedId !== 'completed' ? (
                <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
                  Выполненные ({completedItems.length})
                </Text>
              ) : null}
              <View style={[styles.card, { backgroundColor: palette.card }]}>
                {completedItems.map((task, idx) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    list={listMap.get(task.listId)}
                    isLast={idx === completedItems.length - 1}
                    onPress={openEdit}
                    onToggleComplete={toggleTaskCompletion}
                    onToggleFlag={toggleTaskFlag}
                  />
                ))}
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>

      {decodedId !== 'completed' ? (
        <FloatingAddButton
          color={meta.color}
          onPress={() => {
            setEditingTask(null);
            setEditorVisible(true);
          }}
        />
      ) : null}

      <TaskEditorModal
        visible={editorVisible}
        editingTask={editingTask}
        defaultListId={defaultListId}
        defaultDate={decodedId === 'today' || decodedId === 'scheduled' ? today : undefined}
        defaultFlagged={decodedId === 'important'}
        onClose={() => setEditorVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  backText: {
    fontFamily: Fonts.sans,
    fontSize: 17,
    fontWeight: '400',
  },
  toggleDoneText: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    fontWeight: '500',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 110,
    alignItems: 'center',
  },
  innerColumn: {
    width: '100%',
    maxWidth: MaxContentWidth,
    gap: 14,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  largeTitle: {
    fontFamily: Fonts.sans,
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  totalCount: {
    fontFamily: Fonts.sans,
    fontSize: 22,
    fontWeight: '700',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  card: {
    borderRadius: Radii.lg,
    overflow: 'hidden',
  },
  emptyCard: {
    borderRadius: Radii.xl,
    padding: 28,
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  emptyTitle: {
    fontFamily: Fonts.sans,
    fontSize: 17,
    fontWeight: '600',
  },
  emptyBody: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    textAlign: 'center',
  },
  completedSection: {
    gap: 8,
    marginTop: 6,
  },
  sectionTitle: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 4,
  },
});
