import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FloatingAddButton } from '@/components/floating-add-button';
import { TaskEditorModal } from '@/components/task-editor-modal';
import { TaskRow } from '@/components/task-row';
import { EmptyState } from '@/components/ui/empty-state';
import { GlassButton } from '@/components/ui/glass-button';
import { GlassSurface } from '@/components/ui/glass-surface';
import { ConcentricRadii, TypographyTokens } from '@/constants/design-tokens';
import { Fonts, MaxContentWidth } from '@/constants/theme';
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
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      {/* Floating Top Bar */}
      <View style={styles.navBar}>
        <GlassButton
          label="Списки"
          icon="chevronLeft"
          size="sm"
          variant="glass"
          onPress={() => router.back()}
        />

        {decodedId !== 'completed' && completedItems.length > 0 ? (
          <GlassButton
            label={showCompleted ? 'Скрыть готовые' : `Готовые · ${completedItems.length}`}
            size="sm"
            variant="tinted"
            accentColor={meta.color}
            onPress={() => setShowCompleted((v) => !v)}
          />
        ) : null}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.innerColumn}>
          <View style={styles.titleRow}>
            <Text style={[styles.largeTitle, { color: meta.color }]}>{meta.title}</Text>
            <Text
              style={[
                styles.totalCount,
                TypographyTokens.tabular,
                { color: palette.textSecondary },
              ]}>
              {decodedId === 'completed' ? completedItems.length : activeItems.length}
            </Text>
          </View>

          {activeItems.length > 0 ? (
            <GlassSurface level={1} fast radius={ConcentricRadii.card}>
              {activeItems.map((task, idx) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  list={listMap.get(task.listId)}
                  showListBadge={
                    defaultListId === 'inbox' ||
                    decodedId === 'today' ||
                    decodedId === 'scheduled' ||
                    decodedId === 'important' ||
                    decodedId.startsWith('tag:')
                  }
                  isLast={idx === activeItems.length - 1}
                  onPress={openEdit}
                  onToggleComplete={toggleTaskCompletion}
                  onToggleFlag={toggleTaskFlag}
                />
              ))}
            </GlassSurface>
          ) : decodedId !== 'completed' ? (
            <EmptyState
              icon="checkmark"
              iconColor={meta.color}
              iconBg={`${meta.color}1E`}
              title="Нет активных задач"
              description="Нажмите «+», чтобы добавить новое напоминание в этот раздел."
              actionLabel="Добавить задачу"
              onAction={() => {
                setEditingTask(null);
                setEditorVisible(true);
              }}
            />
          ) : null}

          {showCompleted && completedItems.length > 0 ? (
            <View style={styles.completedSection}>
              {decodedId !== 'completed' ? (
                <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
                  Выполненные · {completedItems.length}
                </Text>
              ) : null}
              <GlassSurface level={1} fast radius={ConcentricRadii.card}>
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
              </GlassSurface>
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
    backgroundColor: 'transparent',
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 116,
    alignItems: 'center',
  },
  innerColumn: {
    width: '100%',
    maxWidth: MaxContentWidth,
    gap: 16,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  largeTitle: {
    fontFamily: Fonts.sans,
    ...TypographyTokens.largeTitle,
  },
  totalCount: {
    fontFamily: Fonts.sans,
    fontSize: 22,
    fontWeight: '700',
  },
  completedSection: {
    gap: 10,
    marginTop: 6,
  },
  sectionTitle: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 4,
  },
});
