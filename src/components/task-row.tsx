import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { IOSIcon } from '@/components/ios-icon';
import { TaskCheckbox } from '@/components/task-checkbox';
import { ConcentricRadii } from '@/constants/design-tokens';
import { Fonts } from '@/constants/theme';
import { usePlanner } from '@/store/planner-context';
import type { TaskItem, TaskList } from '@/types/planner';
import { formatShortDateLabel, getRepeatLabel, isOverdue } from '@/utils/date';

interface TaskRowProps {
  task: TaskItem;
  list?: TaskList;
  showListBadge?: boolean;
  showDateBadge?: boolean;
  isLast?: boolean;
  onPress: (task: TaskItem) => void;
  onToggleComplete: (taskId: string) => void;
  onToggleFlag: (taskId: string) => void;
}

export function TaskRow({
  task,
  list,
  showListBadge = true,
  showDateBadge = true,
  isLast = false,
  onPress,
  onToggleComplete,
  onToggleFlag,
}: TaskRowProps) {
  const { palette } = usePlanner();
  const overdue = !task.completed && isOverdue(task.dueDate, task.startTime);

  const priorityBadge =
    task.priority === 'high'
      ? { label: 'Срочно', color: palette.red, bg: palette.redSoft }
      : task.priority === 'medium'
        ? { label: 'Важно', color: palette.orange, bg: palette.orangeSoft }
        : task.priority === 'low'
          ? { label: 'Низкий', color: palette.accent, bg: palette.accentSoft }
          : null;

  const hasMeta =
    Boolean(priorityBadge) ||
    (showDateBadge && Boolean(task.dueDate)) ||
    Boolean(task.startTime) ||
    task.reminderEnabled ||
    task.repeat !== 'none' ||
    (showListBadge && Boolean(list)) ||
    task.tags.length > 0;

  return (
    <Pressable
      onPress={() => onPress(task)}
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: palette.inputBackground },
      ]}>
      <View style={styles.contentWrap}>
        <TaskCheckbox
          checked={task.completed}
          priority={task.priority}
          accentColor={list?.color ?? palette.accent}
          onToggle={() => onToggleComplete(task.id)}
        />

        <View
          style={[
            styles.body,
            !isLast && {
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: palette.separator,
            },
          ]}>
          <View style={[styles.mainCol, task.completed && styles.completedOpacity]}>
            <Text
              numberOfLines={2}
              style={[
                styles.title,
                { color: task.completed ? palette.textTertiary : palette.text },
                task.completed && styles.titleCompleted,
              ]}>
              {task.title}
            </Text>

            {task.notes ? (
              <Text
                numberOfLines={1}
                style={[styles.notes, { color: palette.textSecondary }]}>
                {task.notes}
              </Text>
            ) : null}

            {hasMeta ? (
              <View style={styles.metaRow}>
                {priorityBadge && !task.completed ? (
                  <View style={[styles.priorityPill, { backgroundColor: priorityBadge.bg }]}>
                    <Text style={[styles.priorityText, { color: priorityBadge.color }]}>
                      {priorityBadge.label}
                    </Text>
                  </View>
                ) : null}

                {showDateBadge && task.dueDate ? (
                  <View style={styles.metaItem}>
                    <IOSIcon
                      name="calendar"
                      size={12}
                      color={overdue ? palette.red : palette.textSecondary}
                    />
                    <Text
                      style={[
                        styles.metaText,
                        { color: overdue ? palette.red : palette.textSecondary },
                      ]}>
                      {formatShortDateLabel(task.dueDate)}
                    </Text>
                  </View>
                ) : null}

                {task.startTime ? (
                  <View
                    style={[
                      styles.timePill,
                      {
                        backgroundColor: overdue
                          ? palette.redSoft
                          : task.reminderEnabled
                            ? palette.accentSoft
                            : palette.inputBackground,
                      },
                    ]}>
                    <IOSIcon
                      name={task.reminderEnabled ? 'bell' : 'clock'}
                      size={11}
                      filled={task.reminderEnabled}
                      color={
                        overdue
                          ? palette.red
                          : task.reminderEnabled
                            ? palette.accent
                            : palette.textSecondary
                      }
                    />
                    <Text
                      style={[
                        styles.metaText,
                        styles.tabular,
                        {
                          color: overdue
                            ? palette.red
                            : task.reminderEnabled
                              ? palette.accent
                              : palette.textSecondary,
                        },
                      ]}>
                      {task.startTime}
                    </Text>
                  </View>
                ) : null}

                {task.repeat !== 'none' ? (
                  <View style={styles.metaItem}>
                    <IOSIcon name="repeat" size={11} color={palette.textSecondary} />
                    <Text style={[styles.metaText, { color: palette.textSecondary }]}>
                      {getRepeatLabel(task.repeat)}
                    </Text>
                  </View>
                ) : null}

                {showListBadge && list ? (
                  <View style={styles.metaItem}>
                    <View style={[styles.listDot, { backgroundColor: list.color }]} />
                    <Text style={[styles.metaText, { color: palette.textSecondary }]}>
                      {list.name}
                    </Text>
                  </View>
                ) : null}

                {task.tags.slice(0, 2).map((tag) => (
                  <View
                    key={tag}
                    style={[styles.tagChip, { backgroundColor: palette.accentSoft }]}>
                    <Text style={[styles.tagText, { color: palette.accent }]}>#{tag}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>

          <Pressable
            onPress={() => onToggleFlag(task.id)}
            hitSlop={8}
            accessibilityLabel={task.flagged ? 'Убрать флажок' : 'Отметить важным'}
            style={styles.flagButton}>
            <IOSIcon
              name="flag"
              size={16}
              filled={task.flagged}
              color={task.flagged ? palette.orange : palette.textTertiary}
            />
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingLeft: 16,
  },
  contentWrap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingTop: 14,
  },
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingRight: 10,
    paddingBottom: 14,
    gap: 8,
  },
  mainCol: {
    flex: 1,
    gap: 4,
  },
  completedOpacity: {
    opacity: 0.62,
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '500',
    letterSpacing: -0.22,
  },
  titleCompleted: {
    textDecorationLine: 'line-through',
  },
  notes: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: 18,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 7,
    marginTop: 4,
  },
  priorityPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: ConcentricRadii.pill,
  },
  priorityText: {
    fontFamily: Fonts.sans,
    fontSize: 11,
    fontWeight: '700',
  },
  timePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: ConcentricRadii.pill,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '500',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  listDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  tagChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: ConcentricRadii.pill,
  },
  tagText: {
    fontFamily: Fonts.sans,
    fontSize: 11,
    fontWeight: '600',
  },
  flagButton: {
    width: 38,
    height: 38,
    marginTop: -6,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
  },
});
