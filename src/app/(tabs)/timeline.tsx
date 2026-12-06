import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FloatingAddButton } from '@/components/floating-add-button';
import { IOSIcon } from '@/components/ios-icon';
import { TaskCheckbox } from '@/components/task-checkbox';
import { TaskEditorModal } from '@/components/task-editor-modal';
import { BottomTabInset, Fonts, MaxContentWidth, Radii } from '@/constants/theme';
import { haptics } from '@/services/haptics';
import { usePlanner } from '@/store/planner-context';
import type { TaskItem } from '@/types/planner';
import {
  formatRussianDateHeader,
  formatTimeRange,
  getDateRangeAroundToday,
  getDayNumber,
  getTodayKey,
  getWeekdayShort,
  parseTimeToMinutes,
} from '@/utils/date';

const START_HOUR = 6;
const END_HOUR = 23;
const HOUR_HEIGHT = 64;
const HOURS = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, idx) => START_HOUR + idx);

export default function TimelineScreen() {
  const { palette, tasks, lists, toggleTaskCompletion } = usePlanner();
  const today = getTodayKey();
  const [selectedDate, setSelectedDate] = useState(today);
  const [nowMinutes, setNowMinutes] = useState(() => {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  });

  const [editorVisible, setEditorVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [defaultTime, setDefaultTime] = useState<string | undefined>(undefined);

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setNowMinutes(now.getHours() * 60 + now.getMinutes());
    }, 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  const days = useMemo(() => getDateRangeAroundToday(2, 11), []);
  const listMap = useMemo(() => new Map(lists.map((l) => [l.id, l])), [lists]);

  const dayCounts = useMemo(() => {
    const map = new Map<string, number>();
    tasks.forEach((t) => {
      if (!t.completed && t.dueDate) {
        map.set(t.dueDate, (map.get(t.dueDate) ?? 0) + 1);
      }
    });
    return map;
  }, [tasks]);

  const dayTasks = useMemo(
    () => tasks.filter((t) => t.dueDate === selectedDate),
    [tasks, selectedDate]
  );

  const unscheduledTasks = useMemo(
    () => dayTasks.filter((t) => !t.startTime),
    [dayTasks]
  );

  const scheduledTasks = useMemo(
    () =>
      dayTasks
        .filter((t) => Boolean(t.startTime))
        .sort((a, b) => (parseTimeToMinutes(a.startTime) ?? 0) - (parseTimeToMinutes(b.startTime) ?? 0)),
    [dayTasks]
  );

  const nowOffsetTop = useMemo(() => {
    if (selectedDate !== today) return null;
    const minFromStart = nowMinutes - START_HOUR * 60;
    if (minFromStart < 0 || minFromStart > (END_HOUR - START_HOUR + 1) * 60) return null;
    return (minFromStart / 60) * HOUR_HEIGHT;
  }, [selectedDate, today, nowMinutes]);

  const openForSlot = (hour: number) => {
    haptics.light();
    setEditingTask(null);
    setDefaultTime(`${String(hour).padStart(2, '0')}:00`);
    setEditorVisible(true);
  };

  const openEdit = (task: TaskItem) => {
    haptics.light();
    setEditingTask(task);
    setDefaultTime(task.startTime);
    setEditorVisible(true);
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: palette.background }]}>
      <View style={styles.outerColumn}>
        {/* Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.dateSubtitle, { color: palette.accent }]}>
              {formatRussianDateHeader(selectedDate).toUpperCase()}
            </Text>
            <Text style={[styles.largeTitle, { color: palette.text }]}>Таймлайн</Text>
          </View>

          {selectedDate !== today ? (
            <Pressable
              onPress={() => {
                haptics.selection();
                setSelectedDate(today);
              }}
              style={[styles.todayPill, { backgroundColor: palette.accentSoft }]}>
              <Text style={[styles.todayPillText, { color: palette.accent }]}>Сегодня</Text>
            </Pressable>
          ) : null}
        </View>

        {/* Horizontal Calendar Strip */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dateStrip}
          style={styles.dateStripScroll}>
          {days.map((dateKey) => {
            const isSelected = dateKey === selectedDate;
            const isToday = dateKey === today;
            const count = dayCounts.get(dateKey) ?? 0;
            return (
              <Pressable
                key={dateKey}
                onPress={() => {
                  haptics.selection();
                  setSelectedDate(dateKey);
                }}
                style={[
                  styles.dayCell,
                  {
                    backgroundColor: isSelected ? palette.accent : palette.card,
                    borderColor: isToday && !isSelected ? palette.accent : 'transparent',
                    borderWidth: isToday && !isSelected ? 1.5 : 0,
                  },
                ]}>
                <Text
                  style={[
                    styles.weekdayText,
                    { color: isSelected ? 'rgba(255,255,255,0.85)' : palette.textSecondary },
                  ]}>
                  {getWeekdayShort(dateKey)}
                </Text>
                <Text
                  style={[
                    styles.dayNumberText,
                    styles.tabular,
                    { color: isSelected ? '#FFFFFF' : palette.text },
                  ]}>
                  {getDayNumber(dateKey)}
                </Text>
                <View
                  style={[
                    styles.dayDot,
                    {
                      backgroundColor:
                        count > 0
                          ? isSelected
                            ? '#FFFFFF'
                            : palette.accent
                          : 'transparent',
                    },
                  ]}
                />
              </Pressable>
            );
          })}
        </ScrollView>

        <ScrollView
          contentContainerStyle={{ paddingBottom: BottomTabInset + 40, paddingTop: 6 }}
          showsVerticalScrollIndicator={false}>
          {/* Unscheduled / All-day Tray */}
          {unscheduledTasks.length > 0 ? (
            <View style={styles.allDayWrap}>
              <Text style={[styles.allDayTitle, { color: palette.textSecondary }]}>
                БЕЗ ВРЕМЕНИ ({unscheduledTasks.length})
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.allDayScroll}>
                {unscheduledTasks.map((task) => {
                  const listColor = listMap.get(task.listId)?.color ?? palette.accent;
                  return (
                    <Pressable
                      key={task.id}
                      onPress={() => openEdit(task)}
                      style={[
                        styles.allDayCard,
                        { backgroundColor: palette.card, borderLeftColor: listColor },
                      ]}>
                      <TaskCheckbox
                        checked={task.completed}
                        priority={task.priority}
                        accentColor={listColor}
                        onToggle={() => toggleTaskCompletion(task.id)}
                      />
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.allDayTaskTitle,
                          {
                            color: task.completed ? palette.textTertiary : palette.text,
                            textDecorationLine: task.completed ? 'line-through' : 'none',
                          },
                        ]}>
                        {task.title}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          {/* Hourly Time Grid */}
          <View style={[styles.gridCard, { backgroundColor: palette.card }]}>
            <View style={[styles.gridInner, { height: HOURS.length * HOUR_HEIGHT }]}>
              {/* Hour Slots */}
              {HOURS.map((hour, index) => (
                <Pressable
                  key={hour}
                  onPress={() => openForSlot(hour)}
                  style={[styles.hourRow, { top: index * HOUR_HEIGHT, height: HOUR_HEIGHT }]}>
                  <Text
                    style={[styles.hourLabel, styles.tabular, { color: palette.textTertiary }]}>
                    {`${String(hour).padStart(2, '0')}:00`}
                  </Text>
                  <View
                    style={[
                      styles.hourLine,
                      { borderTopColor: palette.separator },
                    ]}
                  />
                </Pressable>
              ))}

              {/* Scheduled Task Blocks */}
              {scheduledTasks.map((task) => {
                const startMins = parseTimeToMinutes(task.startTime);
                if (startMins === null) return null;
                const clampedStart = Math.max(START_HOUR * 60, startMins);
                const top = ((clampedStart - START_HOUR * 60) / 60) * HOUR_HEIGHT + 2;
                const duration = Math.max(30, task.durationMinutes ?? 45);
                const height = Math.max(42, (duration / 60) * HOUR_HEIGHT - 4);
                const listColor = listMap.get(task.listId)?.color ?? palette.accent;

                return (
                  <Pressable
                    key={task.id}
                    onPress={() => openEdit(task)}
                    style={[
                      styles.blockCard,
                      {
                        top,
                        height,
                        backgroundColor: task.completed
                          ? palette.inputBackground
                          : `${listColor}1A`,
                        borderLeftColor: task.completed ? palette.textTertiary : listColor,
                      },
                    ]}>
                    <TaskCheckbox
                      checked={task.completed}
                      priority={task.priority}
                      accentColor={listColor}
                      onToggle={() => toggleTaskCompletion(task.id)}
                    />
                    <View style={styles.blockBody}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.blockTitle,
                          {
                            color: task.completed ? palette.textTertiary : palette.text,
                            textDecorationLine: task.completed ? 'line-through' : 'none',
                          },
                        ]}>
                        {task.title}
                      </Text>
                      <View style={styles.blockMeta}>
                        <Text
                          style={[
                            styles.blockTime,
                            styles.tabular,
                            { color: task.completed ? palette.textTertiary : listColor },
                          ]}>
                          {formatTimeRange(task.startTime, duration)}
                        </Text>
                        {task.reminderEnabled && !task.completed ? (
                          <IOSIcon name="bell" size={11} filled color={listColor} />
                        ) : null}
                      </View>
                    </View>
                  </Pressable>
                );
              })}

              {/* Current Time Line */}
              {nowOffsetTop !== null ? (
                <View
                  pointerEvents="none"
                  style={[styles.nowLineWrap, { top: nowOffsetTop }]}>
                  <View style={[styles.nowDot, { backgroundColor: palette.red }]} />
                  <View style={[styles.nowLine, { backgroundColor: palette.red }]} />
                </View>
              ) : null}
            </View>
          </View>
        </ScrollView>
      </View>

      <FloatingAddButton
        onPress={() => {
          setEditingTask(null);
          setDefaultTime('10:00');
          setEditorVisible(true);
        }}
        accessibilityLabel="Запланировать задачу"
      />

      <TaskEditorModal
        visible={editorVisible}
        editingTask={editingTask}
        defaultDate={selectedDate}
        defaultTime={defaultTime}
        onClose={() => setEditorVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    alignItems: 'center',
  },
  outerColumn: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingHorizontal: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 10,
    marginBottom: 12,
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
  todayPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    marginBottom: 4,
  },
  todayPillText: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    fontWeight: '600',
  },
  dateStripScroll: {
    flexGrow: 0,
    marginBottom: 10,
  },
  dateStrip: {
    gap: 8,
    paddingVertical: 2,
  },
  dayCell: {
    width: 50,
    height: 68,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  weekdayText: {
    fontFamily: Fonts.sans,
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  dayNumberText: {
    fontFamily: Fonts.sans,
    fontSize: 18,
    fontWeight: '700',
  },
  dayDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    marginTop: 1,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  allDayWrap: {
    marginBottom: 12,
    gap: 6,
  },
  allDayTitle: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.4,
    marginLeft: 4,
  },
  allDayScroll: {
    gap: 8,
  },
  allDayCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radii.md,
    borderLeftWidth: 3.5,
    maxWidth: 230,
  },
  allDayTaskTitle: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    fontWeight: '500',
    flexShrink: 1,
  },
  gridCard: {
    borderRadius: Radii.xl,
    paddingVertical: 10,
    paddingRight: 12,
    overflow: 'hidden',
  },
  gridInner: {
    position: 'relative',
  },
  hourRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  hourLabel: {
    width: 56,
    textAlign: 'right',
    paddingRight: 10,
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '500',
    marginTop: -7,
  },
  hourLine: {
    flex: 1,
    borderTopWidth: StyleSheet.hairlineWidth,
    height: '100%',
  },
  blockCard: {
    position: 'absolute',
    left: 60,
    right: 4,
    borderRadius: 12,
    borderLeftWidth: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  blockBody: {
    flex: 1,
    gap: 2,
  },
  blockTitle: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    fontWeight: '600',
  },
  blockMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  blockTime: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '600',
  },
  nowLineWrap: {
    position: 'absolute',
    left: 50,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 20,
  },
  nowDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  nowLine: {
    flex: 1,
    height: 1.8,
  },
});
