import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FloatingAddButton } from '@/components/floating-add-button';
import { IOSIcon } from '@/components/ios-icon';
import { TaskCheckbox } from '@/components/task-checkbox';
import { TaskEditorModal } from '@/components/task-editor-modal';
import { GlassButton } from '@/components/ui/glass-button';
import { GlassCalendarModal } from '@/components/ui/glass-calendar-modal';
import { GlassSurface } from '@/components/ui/glass-surface';
import { ConcentricRadii, TypographyTokens } from '@/constants/design-tokens';
import { BottomTabInset, Fonts, MaxContentWidth, resolveSoftNoteTone } from '@/constants/theme';
import { haptics } from '@/services/haptics';
import { usePlanner } from '@/store/planner-context';
import type { TaskItem } from '@/types/planner';
import {
  formatRussianDateHeader,
  formatTimeRange,
  getDateRangeAroundDate,
  getDayNumber,
  getTodayKey,
  getWeekdayShort,
  parseTimeToMinutes,
} from '@/utils/date';

const START_HOUR = 6;
const END_HOUR = 23;
const HOUR_HEIGHT = 68;
const HOURS = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, idx) => START_HOUR + idx);

export default function TimelineScreen() {
  const { palette, colorScheme, tasks, lists, toggleTaskCompletion } = usePlanner();
  const today = getTodayKey();
  const [selectedDate, setSelectedDate] = useState(today);
  const [nowMinutes, setNowMinutes] = useState(() => {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  });

  const [editorVisible, setEditorVisible] = useState(false);
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [defaultTime, setDefaultTime] = useState<string | undefined>(undefined);

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setNowMinutes(now.getHours() * 60 + now.getMinutes());
    }, 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  const days = useMemo(() => getDateRangeAroundDate(selectedDate, 3, 10), [selectedDate]);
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
        .sort(
          (a, b) =>
            (parseTimeToMinutes(a.startTime) ?? 0) - (parseTimeToMinutes(b.startTime) ?? 0)
        ),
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
    <SafeAreaView edges={['top']} style={styles.safe}>
      <View style={styles.outerColumn}>
        {/* Header */}
        <View style={styles.headerRow}>
          <Pressable
            onPress={() => {
              haptics.selection();
              setCalendarVisible(true);
            }}
            style={styles.headerCopy}>
            <Text style={[styles.dateSubtitle, { color: palette.accent }]}>
              {formatRussianDateHeader(selectedDate).toUpperCase()}
            </Text>
            <Text style={[styles.largeTitle, { color: palette.text }]}>Таймлайн</Text>
          </Pressable>

          <View style={styles.headerActions}>
            {selectedDate !== today ? (
              <GlassButton
                label="Сегодня"
                size="sm"
                variant="tinted"
                onPress={() => setSelectedDate(today)}
              />
            ) : null}
            <GlassButton
              icon="calendar"
              size="icon"
              variant="glass"
              accessibilityLabel="Выбрать дату в календаре"
              onPress={() => setCalendarVisible(true)}
            />
          </View>
        </View>

        {/* Horizontal Glass Calendar Strip */}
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
                }}>
                <GlassSurface
                  level={isSelected ? 2 : 1}
                  fast
                  radius={18}
                  tintColor={isSelected ? palette.accent : undefined}
                  borderColor={
                    isSelected
                      ? 'rgba(255, 255, 255, 0.35)'
                      : isToday
                        ? `${palette.accent}70`
                        : undefined
                  }
                  noShadow={!isSelected}
                  contentStyle={styles.dayCell}>
                  <Text
                    style={[
                      styles.weekdayText,
                      {
                        color: isSelected
                          ? 'rgba(255, 255, 255, 0.88)'
                          : palette.textSecondary,
                      },
                    ]}>
                    {getWeekdayShort(dateKey)}
                  </Text>
                  <Text
                    style={[
                      styles.dayNumberText,
                      TypographyTokens.tabular,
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
                </GlassSurface>
              </Pressable>
            );
          })}
        </ScrollView>

        <ScrollView
          contentContainerStyle={{ paddingBottom: BottomTabInset + 48, paddingTop: 6, gap: 14 }}
          showsVerticalScrollIndicator={false}>
          {/* Unscheduled / All-day Tray */}
          {unscheduledTasks.length > 0 ? (
            <View style={styles.allDayWrap}>
              <Text style={[styles.allDayTitle, { color: palette.textSecondary }]}>
                БЕЗ ВРЕМЕНИ · {unscheduledTasks.length}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.allDayScroll}>
                {unscheduledTasks.map((task) => {
                  const listColor = listMap.get(task.listId)?.color ?? palette.accent;
                  const tone = resolveSoftNoteTone(listColor, colorScheme);
                  return (
                    <Pressable key={task.id} onPress={() => openEdit(task)}>
                      <GlassSurface
                        level={1}
                        fast
                        radius={16}
                        tintColor={tone.fill}
                        borderColor={tone.border}
                        contentStyle={styles.allDayCard}>
                        <TaskCheckbox
                          checked={task.completed}
                          priority={task.priority}
                          accentColor={tone.accent}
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
                      </GlassSurface>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          {/* Hourly Time Grid */}
          <GlassSurface
            level={1}
            fast
            radius={ConcentricRadii.panel}
            contentStyle={styles.gridCard}>
            <View style={[styles.gridInner, { height: HOURS.length * HOUR_HEIGHT }]}>
              {HOURS.map((hour, index) => (
                <Pressable
                  key={hour}
                  onPress={() => openForSlot(hour)}
                  style={[styles.hourRow, { top: index * HOUR_HEIGHT, height: HOUR_HEIGHT }]}>
                  <Text
                    style={[
                      styles.hourLabel,
                      TypographyTokens.tabular,
                      { color: palette.textTertiary },
                    ]}>
                    {`${String(hour).padStart(2, '0')}:00`}
                  </Text>
                  <View style={[styles.hourLine, { borderTopColor: palette.separator }]} />
                </Pressable>
              ))}

              {/* Scheduled Task Time Blocks */}
              {scheduledTasks.map((task) => {
                const startMins = parseTimeToMinutes(task.startTime);
                if (startMins === null) return null;
                const clampedStart = Math.max(START_HOUR * 60, startMins);
                const top = ((clampedStart - START_HOUR * 60) / 60) * HOUR_HEIGHT + 3;
                const duration = Math.max(30, task.durationMinutes ?? 45);
                const height = Math.max(46, (duration / 60) * HOUR_HEIGHT - 6);
                const listColor = listMap.get(task.listId)?.color ?? palette.accent;
                const tone = resolveSoftNoteTone(listColor, colorScheme);

                return (
                  <Pressable
                    key={task.id}
                    onPress={() => openEdit(task)}
                    style={[
                      styles.blockCard,
                      {
                        top,
                        height,
                        backgroundColor: task.completed ? palette.inputBackground : tone.fill,
                        borderColor: task.completed ? palette.separator : tone.border,
                      },
                    ]}>
                    <View
                      style={[
                        styles.blockAccentPill,
                        { backgroundColor: task.completed ? palette.textTertiary : tone.accent },
                      ]}
                    />
                    <TaskCheckbox
                      checked={task.completed}
                      priority={task.priority}
                      accentColor={tone.accent}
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
                            TypographyTokens.tabular,
                            { color: task.completed ? palette.textTertiary : tone.accent },
                          ]}>
                          {formatTimeRange(task.startTime, duration)}
                        </Text>
                        {task.reminderEnabled && !task.completed ? (
                          <IOSIcon name="bell" size={11} filled color={tone.accent} />
                        ) : null}
                      </View>
                    </View>
                  </Pressable>
                );
              })}

              {/* Glowing Current Time Indicator */}
              {nowOffsetTop !== null ? (
                <View pointerEvents="none" style={[styles.nowLineWrap, { top: nowOffsetTop }]}>
                  <View
                    style={[
                      styles.nowDot,
                      { backgroundColor: palette.red, shadowColor: palette.red },
                    ]}
                  />
                  <View style={[styles.nowLine, { backgroundColor: palette.red }]} />
                </View>
              ) : null}
            </View>
          </GlassSurface>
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

      <GlassCalendarModal
        visible={calendarVisible}
        selectedDate={selectedDate}
        taskCounts={dayCounts}
        onSelectDate={(nextDate) => {
          if (nextDate) setSelectedDate(nextDate);
        }}
        onClose={() => setCalendarVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  outerColumn: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingHorizontal: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 12,
    marginBottom: 14,
  },
  headerCopy: {
    flex: 1,
    gap: 3,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
  dateStripScroll: {
    flexGrow: 0,
    marginBottom: 12,
  },
  dateStrip: {
    gap: 9,
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  dayCell: {
    width: 54,
    height: 72,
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
  allDayWrap: {
    gap: 8,
  },
  allDayTitle: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginLeft: 4,
  },
  allDayScroll: {
    gap: 10,
    paddingVertical: 2,
  },
  allDayCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 12,
    paddingRight: 14,
    paddingVertical: 9,
    maxWidth: 230,
  },
  allDayTaskTitle: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    fontWeight: '500',
    flexShrink: 1,
  },
  gridCard: {
    paddingVertical: 14,
    paddingRight: 14,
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
    width: 58,
    textAlign: 'right',
    paddingRight: 12,
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '600',
    marginTop: -7,
  },
  hourLine: {
    flex: 1,
    borderTopWidth: StyleSheet.hairlineWidth,
    height: '100%',
  },
  blockCard: {
    position: 'absolute',
    left: 62,
    right: 4,
    borderRadius: 15,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  blockAccentPill: {
    width: 3.5,
    alignSelf: 'stretch',
    borderRadius: 2,
    marginVertical: 2,
  },
  blockBody: {
    flex: 1,
    gap: 2,
  },
  blockTitle: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.15,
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
    left: 52,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 20,
  },
  nowDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.65,
    shadowRadius: 6,
  },
  nowLine: {
    flex: 1,
    height: 1.8,
  },
});
