import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { IOSIcon } from '@/components/ios-icon';
import { GlassButton } from '@/components/ui/glass-button';
import { GlassSurface } from '@/components/ui/glass-surface';
import { ConcentricRadii, TypographyTokens } from '@/constants/design-tokens';
import { Fonts } from '@/constants/theme';
import { haptics } from '@/services/haptics';
import { usePlanner } from '@/store/planner-context';
import {
  addDays,
  addMonths,
  addYears,
  formatMonthYear,
  getTodayKey,
  parseLocalDateKey,
  toLocalDateKey,
} from '@/utils/date';

interface GlassCalendarModalProps {
  visible: boolean;
  selectedDate?: string;
  taskCounts?: Map<string, number>;
  allowClear?: boolean;
  onSelectDate: (dateKey: string | undefined) => void;
  onClose: () => void;
}

const WEEKDAY_HEADERS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

export function GlassCalendarModal({
  visible,
  selectedDate,
  taskCounts,
  allowClear = false,
  onSelectDate,
  onClose,
}: GlassCalendarModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}>
      {visible ? (
        <GlassCalendarBody
          key={selectedDate ?? 'today'}
          selectedDate={selectedDate}
          taskCounts={taskCounts}
          allowClear={allowClear}
          onSelectDate={onSelectDate}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}

function GlassCalendarBody({
  selectedDate,
  taskCounts,
  allowClear,
  onSelectDate,
  onClose,
}: Omit<GlassCalendarModalProps, 'visible'>) {
  const { palette, colorScheme } = usePlanner();
  const today = getTodayKey();
  const initialDate = parseLocalDateKey(selectedDate ?? today);

  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [yearPickerOpen, setYearPickerOpen] = useState(false);

  const currentYear = new Date().getFullYear();
  const selectableYears = useMemo(() => {
    const start = Math.min(currentYear - 2, viewYear - 2);
    const end = Math.max(currentYear + 15, viewYear + 5);
    const list: number[] = [];
    for (let y = start; y <= end; y += 1) {
      list.push(y);
    }
    return list;
  }, [currentYear, viewYear]);

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1, 12, 0, 0, 0);
    // Monday = 0 ... Sunday = 6
    const leadingBlanks = (firstOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: ({ dateKey: string; day: number } | null)[] = [];
    for (let i = 0; i < leadingBlanks; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dateKey = toLocalDateKey(new Date(viewYear, viewMonth, d, 12, 0, 0, 0));
      cells.push({ dateKey, day: d });
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  }, [viewYear, viewMonth]);

  const stepMonth = (delta: number) => {
    haptics.selection();
    const next = new Date(viewYear, viewMonth + delta, 1, 12, 0, 0, 0);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const pickDate = (dateKey: string | undefined) => {
    haptics.selection();
    onSelectDate(dateKey);
    onClose();
  };

  const backdropColor =
    colorScheme === 'dark' ? 'rgba(6, 8, 14, 0.72)' : 'rgba(15, 23, 42, 0.34)';

  return (
    <View style={[styles.backdrop, { backgroundColor: backdropColor }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

      <GlassSurface
        level={3}
        radius={ConcentricRadii.modal}
        style={styles.dialogOuter}
        contentStyle={styles.dialogInner}>
        {/* Top Month/Year Header */}
        <View style={styles.headerRow}>
          <Pressable
            onPress={() => {
              haptics.selection();
              setYearPickerOpen((v) => !v);
            }}
            style={({ pressed }) => [
              styles.monthYearTrigger,
              { backgroundColor: palette.inputBackground },
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.monthYearText, { color: palette.text }]}>
              {formatMonthYear(viewYear, viewMonth)}
            </Text>
            <IOSIcon
              name="chevronRight"
              size={14}
              color={palette.accent}
              style={{ transform: [{ rotate: yearPickerOpen ? '-90deg' : '90deg' }] }}
            />
          </Pressable>

          <View style={styles.navButtons}>
            <Pressable
              onPress={() => stepMonth(-1)}
              accessibilityLabel="Предыдущий месяц"
              style={({ pressed }) => [
                styles.navBtn,
                { backgroundColor: palette.inputBackground },
                pressed && styles.pressed,
              ]}>
              <IOSIcon
                name="chevronRight"
                size={15}
                color={palette.text}
                style={{ transform: [{ rotate: '180deg' }] }}
              />
            </Pressable>
            <Pressable
              onPress={() => stepMonth(1)}
              accessibilityLabel="Следующий месяц"
              style={({ pressed }) => [
                styles.navBtn,
                { backgroundColor: palette.inputBackground },
                pressed && styles.pressed,
              ]}>
              <IOSIcon name="chevronRight" size={15} color={palette.text} />
            </Pressable>
          </View>
        </View>

        {yearPickerOpen ? (
          /* Multi-year jump grid (18+ years) */
          <ScrollView
            style={styles.yearScroll}
            contentContainerStyle={styles.yearGrid}
            showsVerticalScrollIndicator={false}>
            {selectableYears.map((y) => {
              const active = y === viewYear;
              return (
                <Pressable
                  key={y}
                  onPress={() => {
                    haptics.selection();
                    setViewYear(y);
                    setYearPickerOpen(false);
                  }}
                  style={[
                    styles.yearCell,
                    {
                      backgroundColor: active ? palette.accent : palette.inputBackground,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.yearText,
                      TypographyTokens.tabular,
                      { color: active ? '#FFFFFF' : palette.text },
                    ]}>
                    {y}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : (
          <>
            {/* Weekday Headers */}
            <View style={styles.weekHeaderRow}>
              {WEEKDAY_HEADERS.map((label) => (
                <Text
                  key={label}
                  style={[styles.weekHeaderText, { color: palette.textTertiary }]}>
                  {label}
                </Text>
              ))}
            </View>

            {/* Calendar Days Grid */}
            <View style={styles.daysGrid}>
              {calendarCells.map((cell, idx) => {
                if (!cell) {
                  return <View key={`blank-${idx}`} style={styles.dayCellSlot} />;
                }
                const isSelected = cell.dateKey === selectedDate;
                const isToday = cell.dateKey === today;
                const hasTasks = (taskCounts?.get(cell.dateKey) ?? 0) > 0;

                return (
                  <View key={cell.dateKey} style={styles.dayCellSlot}>
                    <Pressable
                      onPress={() => pickDate(cell.dateKey)}
                      style={({ pressed }) => [
                        styles.dayCellBtn,
                        isSelected && { backgroundColor: palette.accent },
                        !isSelected &&
                          isToday && {
                            borderWidth: 1.5,
                            borderColor: palette.accent,
                          },
                        pressed && styles.pressed,
                      ]}>
                      <Text
                        style={[
                          styles.dayCellNum,
                          TypographyTokens.tabular,
                          {
                            color: isSelected
                              ? '#FFFFFF'
                              : isToday
                                ? palette.accent
                                : palette.text,
                            fontWeight: isSelected || isToday ? '700' : '500',
                          },
                        ]}>
                        {cell.day}
                      </Text>
                      <View
                        style={[
                          styles.dayDot,
                          {
                            backgroundColor: hasTasks
                              ? isSelected
                                ? '#FFFFFF'
                                : palette.accent
                              : 'transparent',
                          },
                        ]}
                      />
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </>
        )}

        {/* Quick Multi-Year Jump Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickRow}>
          <Pressable
            onPress={() => pickDate(today)}
            style={[styles.quickChip, { backgroundColor: palette.inputBackground }]}>
            <Text style={[styles.quickChipText, { color: palette.accent }]}>Сегодня</Text>
          </Pressable>
          <Pressable
            onPress={() => pickDate(addDays(selectedDate ?? today, 7))}
            style={[styles.quickChip, { backgroundColor: palette.inputBackground }]}>
            <Text style={[styles.quickChipText, { color: palette.text }]}>+1 нед.</Text>
          </Pressable>
          <Pressable
            onPress={() => pickDate(addMonths(selectedDate ?? today, 1))}
            style={[styles.quickChip, { backgroundColor: palette.inputBackground }]}>
            <Text style={[styles.quickChipText, { color: palette.text }]}>+1 мес.</Text>
          </Pressable>
          <Pressable
            onPress={() => pickDate(addYears(selectedDate ?? today, 1))}
            style={[styles.quickChip, { backgroundColor: palette.inputBackground }]}>
            <Text style={[styles.quickChipText, { color: palette.text }]}>+1 год</Text>
          </Pressable>
          {allowClear ? (
            <Pressable
              onPress={() => pickDate(undefined)}
              style={[styles.quickChip, { backgroundColor: palette.inputBackground }]}>
              <Text style={[styles.quickChipText, { color: palette.textSecondary }]}>
                Без даты
              </Text>
            </Pressable>
          ) : null}
        </ScrollView>

        <View style={styles.footerRow}>
          <GlassButton label="Закрыть" size="sm" variant="subtle" onPress={onClose} />
        </View>
      </GlassSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  dialogOuter: {
    width: '100%',
    maxWidth: 360,
  },
  dialogInner: {
    padding: 18,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  monthYearTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: ConcentricRadii.pill,
  },
  monthYearText: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    fontWeight: '700',
  },
  navButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  navBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekHeaderRow: {
    flexDirection: 'row',
  },
  weekHeaderText: {
    width: '14.285%',
    textAlign: 'center',
    fontFamily: Fonts.sans,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCellSlot: {
    width: '14.285%',
    alignItems: 'center',
    paddingVertical: 3,
  },
  dayCellBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  dayCellNum: {
    fontFamily: Fonts.sans,
    fontSize: 14,
  },
  dayDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  yearScroll: {
    maxHeight: 230,
  },
  yearGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingVertical: 4,
  },
  yearCell: {
    width: '31%',
    paddingVertical: 11,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearText: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    fontWeight: '600',
  },
  quickRow: {
    gap: 8,
    paddingVertical: 2,
  },
  quickChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: ConcentricRadii.pill,
  },
  quickChipText: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '600',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.94 }],
  },
});
