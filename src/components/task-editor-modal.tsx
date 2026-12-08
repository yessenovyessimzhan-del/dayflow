import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { IOSIcon } from '@/components/ios-icon';
import { AmbientBackground } from '@/components/ui/ambient-background';
import { GlassButton } from '@/components/ui/glass-button';
import { GlassCalendarModal } from '@/components/ui/glass-calendar-modal';
import { GlassSegmentedControl } from '@/components/ui/glass-segmented-control';
import { GlassSurface } from '@/components/ui/glass-surface';
import { ConcentricRadii, TypographyTokens } from '@/constants/design-tokens';
import { Fonts } from '@/constants/theme';
import { haptics } from '@/services/haptics';
import { usePlanner } from '@/store/planner-context';
import type { Priority, RepeatRule, TaskItem } from '@/types/planner';
import { addDays, formatShortDateLabel, getRepeatLabel, getTodayKey } from '@/utils/date';

interface TaskEditorModalProps {
  visible: boolean;
  editingTask?: TaskItem | null;
  defaultListId?: string;
  defaultDate?: string;
  defaultTime?: string;
  defaultFlagged?: boolean;
  onClose: () => void;
}

const QUICK_TIMES = ['09:00', '11:00', '13:00', '15:00', '18:00', '20:00'];
const DURATIONS = [15, 30, 45, 60, 90];
const REPEAT_OPTIONS: RepeatRule[] = ['none', 'daily', 'weekdays', 'weekly', 'monthly'];
const PRIORITIES: { id: Priority; label: string }[] = [
  { id: 'none', label: 'Нет' },
  { id: 'low', label: '!' },
  { id: 'medium', label: '!!' },
  { id: 'high', label: '!!!' },
];

export function TaskEditorModal({
  visible,
  editingTask,
  defaultListId = 'inbox',
  defaultDate,
  defaultTime,
  defaultFlagged = false,
  onClose,
}: TaskEditorModalProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}>
      {visible ? (
        <TaskEditorBody
          key={editingTask?.id ?? `${defaultListId}-${defaultDate ?? ''}-${defaultTime ?? ''}`}
          editingTask={editingTask}
          defaultListId={defaultListId}
          defaultDate={defaultDate}
          defaultTime={defaultTime}
          defaultFlagged={defaultFlagged}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}

function TaskEditorBody({
  editingTask,
  defaultListId = 'inbox',
  defaultDate,
  defaultTime,
  defaultFlagged = false,
  onClose,
}: Omit<TaskEditorModalProps, 'visible'>) {
  const { palette, lists, allTags, addTask, updateTask, deleteTask } = usePlanner();

  const [title, setTitle] = useState(editingTask?.title ?? '');
  const [notes, setNotes] = useState(editingTask?.notes ?? '');
  const [listId, setListId] = useState(editingTask?.listId ?? defaultListId);
  const [dueDate, setDueDate] = useState<string | undefined>(
    editingTask ? editingTask.dueDate : defaultDate
  );
  const [startTime, setStartTime] = useState<string | undefined>(
    editingTask ? editingTask.startTime : defaultTime
  );
  const [customTimeText, setCustomTimeText] = useState(
    editingTask ? (editingTask.startTime ?? '') : (defaultTime ?? '')
  );
  const [durationMinutes, setDurationMinutes] = useState<number>(
    editingTask?.durationMinutes ?? 45
  );
  const [reminderEnabled, setReminderEnabled] = useState(
    editingTask ? editingTask.reminderEnabled : Boolean(defaultDate && defaultTime)
  );
  const [repeat, setRepeat] = useState<RepeatRule>(editingTask?.repeat ?? 'none');
  const [priority, setPriority] = useState<Priority>(editingTask?.priority ?? 'none');
  const [flagged, setFlagged] = useState(editingTask?.flagged ?? defaultFlagged);
  const [tags, setTags] = useState<string[]>(editingTask?.tags ?? []);
  const [tagInput, setTagInput] = useState('');
  const [calendarVisible, setCalendarVisible] = useState(false);

  const today = getTodayKey();
  const quickDates = useMemo(
    () => [
      { label: 'Сегодня', value: today },
      { label: 'Завтра', value: addDays(today, 1) },
      { label: formatShortDateLabel(addDays(today, 2)), value: addDays(today, 2) },
      { label: formatShortDateLabel(addDays(today, 3)), value: addDays(today, 3) },
      { label: 'Без даты', value: undefined },
    ],
    [today]
  );

  const isCustomDateSelected =
    Boolean(dueDate) && !quickDates.some((item) => item.value === dueDate);

  const normalizedTime = useMemo(() => {
    const trimmed = customTimeText.trim();
    if (!trimmed) return startTime;
    const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(trimmed);
    if (match) {
      return `${match[1].padStart(2, '0')}:${match[2]}`;
    }
    return startTime;
  }, [customTimeText, startTime]);

  const handleSelectTime = (time?: string) => {
    haptics.selection();
    setStartTime(time);
    setCustomTimeText(time ?? '');
    if (time) {
      if (!dueDate) setDueDate(today);
      setReminderEnabled(true);
    } else {
      setReminderEnabled(false);
    }
  };

  const handleAddTag = (raw: string) => {
    const clean = raw.trim().replace(/^#/, '').toLowerCase();
    if (!clean) return;
    if (!tags.includes(clean)) {
      setTags((prev) => [...prev, clean]);
    }
    setTagInput('');
  };

  const handleSave = async () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    const pendingTag = tagInput.trim().replace(/^#/, '').toLowerCase();
    const finalTags = pendingTag && !tags.includes(pendingTag) ? [...tags, pendingTag] : tags;

    if (editingTask) {
      await updateTask(editingTask.id, {
        title: cleanTitle,
        notes: notes.trim() || undefined,
        listId,
        dueDate,
        startTime: normalizedTime,
        durationMinutes,
        reminderEnabled: Boolean(reminderEnabled && dueDate && normalizedTime),
        repeat,
        priority,
        flagged,
        tags: finalTags,
      });
    } else {
      await addTask({
        title: cleanTitle,
        notes: notes.trim() || undefined,
        listId,
        dueDate,
        startTime: normalizedTime,
        durationMinutes,
        reminderEnabled: Boolean(reminderEnabled && dueDate && normalizedTime),
        repeat,
        priority,
        flagged,
        tags: finalTags,
      });
    }
    onClose();
  };

  const handleDelete = async () => {
    if (!editingTask) return;
    await deleteTask(editingTask.id);
    onClose();
  };

  const suggestedTags = useMemo(() => {
    const defaults = ['фокус', 'дизайн', 'рутина', 'дом', 'здоровье'];
    return Array.from(new Set([...allTags, ...defaults])).slice(0, 8);
  }, [allTags]);

  return (
    <View style={styles.root}>
      <AmbientBackground />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}>
        <View style={[styles.header, { borderBottomColor: palette.separator }]}>
          <GlassButton label="Отмена" size="sm" variant="subtle" onPress={onClose} />

          <Text style={[styles.headerTitle, { color: palette.text }]}>
            {editingTask ? 'Задача' : 'Новое напоминание'}
          </Text>

          <GlassButton
            label={editingTask ? 'Готово' : 'Добавить'}
            size="sm"
            variant="primary"
            disabled={!title.trim()}
            onPress={handleSave}
          />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {/* Main Title + Notes Card */}
          <GlassSurface level={1} fast radius={ConcentricRadii.card}>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Что нужно сделать?"
              placeholderTextColor={palette.textTertiary}
              autoFocus={!editingTask}
              returnKeyType="next"
              style={[styles.titleInput, { color: palette.text }]}
            />
            <View style={[styles.separator, { backgroundColor: palette.separator }]} />
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Заметки, ссылка или детали..."
              placeholderTextColor={palette.textTertiary}
              multiline
              style={[styles.notesInput, { color: palette.text }]}
            />
          </GlassSurface>

          {/* Date & Time Section */}
          <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>ДАТА И ВРЕМЯ</Text>
          <GlassSurface level={1} fast radius={ConcentricRadii.card}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsScroll}>
              {quickDates.map((item) => {
                const selected = dueDate === item.value;
                return (
                  <Pressable
                    key={item.label}
                    onPress={() => {
                      haptics.selection();
                      setDueDate(item.value);
                      if (!item.value) {
                        setStartTime(undefined);
                        setCustomTimeText('');
                        setReminderEnabled(false);
                      }
                    }}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected ? palette.accent : palette.inputBackground,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.chipText,
                        { color: selected ? '#FFFFFF' : palette.text },
                      ]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}

              <Pressable
                onPress={() => {
                  haptics.selection();
                  setCalendarVisible(true);
                }}
                style={[
                  styles.chip,
                  styles.calendarChip,
                  {
                    backgroundColor: isCustomDateSelected
                      ? palette.accent
                      : palette.inputBackground,
                  },
                ]}>
                <IOSIcon
                  name="calendar"
                  size={13}
                  color={isCustomDateSelected ? '#FFFFFF' : palette.accent}
                />
                <Text
                  style={[
                    styles.chipText,
                    { color: isCustomDateSelected ? '#FFFFFF' : palette.text },
                  ]}>
                  {isCustomDateSelected && dueDate
                    ? formatShortDateLabel(dueDate)
                    : 'Календарь'}
                </Text>
              </Pressable>
            </ScrollView>

            <View style={[styles.separator, { backgroundColor: palette.separator }]} />

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsScroll}>
              <Pressable
                onPress={() => handleSelectTime(undefined)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: !normalizedTime ? palette.text : palette.inputBackground,
                  },
                ]}>
                <Text
                  style={[
                    styles.chipText,
                    { color: !normalizedTime ? palette.background : palette.text },
                  ]}>
                  Без времени
                </Text>
              </Pressable>
              {QUICK_TIMES.map((time) => {
                const selected = normalizedTime === time;
                return (
                  <Pressable
                    key={time}
                    onPress={() => handleSelectTime(time)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected ? palette.accent : palette.inputBackground,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.chipText,
                        TypographyTokens.tabular,
                        { color: selected ? '#FFFFFF' : palette.text },
                      ]}>
                      {time}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={[styles.separator, { backgroundColor: palette.separator }]} />

            <View style={styles.rowControl}>
              <View style={styles.rowLeft}>
                <View style={[styles.badgeIcon, { backgroundColor: palette.accentSoft }]}>
                  <IOSIcon name="clock" size={16} color={palette.accent} />
                </View>
                <Text style={[styles.rowLabel, { color: palette.text }]}>Точное время (ЧЧ:ММ)</Text>
              </View>
              <TextInput
                value={customTimeText}
                onChangeText={(txt) => {
                  setCustomTimeText(txt);
                  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(txt.trim());
                  if (match) {
                    const formatted = `${match[1].padStart(2, '0')}:${match[2]}`;
                    setStartTime(formatted);
                    if (!dueDate) setDueDate(today);
                    setReminderEnabled(true);
                  } else if (!txt.trim()) {
                    setStartTime(undefined);
                    setReminderEnabled(false);
                  }
                }}
                placeholder="14:30"
                placeholderTextColor={palette.textTertiary}
                keyboardType="numbers-and-punctuation"
                maxLength={5}
                style={[
                  styles.timeInput,
                  TypographyTokens.tabular,
                  { backgroundColor: palette.inputBackground, color: palette.text },
                ]}
              />
            </View>

            {normalizedTime ? (
              <>
                <View style={[styles.separator, { backgroundColor: palette.separator }]} />
                <View style={styles.rowControl}>
                  <View style={styles.rowLeft}>
                    <View style={[styles.badgeIcon, { backgroundColor: palette.orangeSoft }]}>
                      <IOSIcon name="bell" size={16} filled color={palette.orange} />
                    </View>
                    <View>
                      <Text style={[styles.rowLabel, { color: palette.text }]}>Напомнить</Text>
                      <Text style={[styles.rowSub, { color: palette.textSecondary }]}>
                        Уведомление в {normalizedTime}
                      </Text>
                    </View>
                  </View>
                  <Switch
                    value={reminderEnabled}
                    onValueChange={(val) => {
                      haptics.selection();
                      setReminderEnabled(val);
                    }}
                    trackColor={{ true: palette.green }}
                  />
                </View>

                <View style={[styles.separator, { backgroundColor: palette.separator }]} />
                <View style={styles.durationWrap}>
                  <Text style={[styles.durationTitle, { color: palette.textSecondary }]}>
                    Длительность блока в таймлайне
                  </Text>
                  <View style={styles.durationRow}>
                    {DURATIONS.map((mins) => {
                      const active = durationMinutes === mins;
                      return (
                        <Pressable
                          key={mins}
                          onPress={() => {
                            haptics.selection();
                            setDurationMinutes(mins);
                          }}
                          style={[
                            styles.durationPill,
                            {
                              backgroundColor: active
                                ? palette.accentSoft
                                : palette.inputBackground,
                              borderColor: active ? palette.accent : 'transparent',
                            },
                          ]}>
                          <Text
                            style={[
                              styles.durationText,
                              { color: active ? palette.accent : palette.textSecondary },
                            ]}>
                            {mins >= 60 ? `${mins / 60} ч` : `${mins} мин`}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </>
            ) : null}
          </GlassSurface>

          {/* Repeat & Priority */}
          <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
            ПОВТОР И ПРИОРИТЕТ
          </Text>
          <GlassSurface level={1} fast radius={ConcentricRadii.card}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsScroll}>
              {REPEAT_OPTIONS.map((rule) => {
                const selected = repeat === rule;
                return (
                  <Pressable
                    key={rule}
                    onPress={() => {
                      haptics.selection();
                      setRepeat(rule);
                    }}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected ? palette.indigo : palette.inputBackground,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.chipText,
                        { color: selected ? '#FFFFFF' : palette.text },
                      ]}>
                      {getRepeatLabel(rule)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={[styles.separator, { backgroundColor: palette.separator }]} />

            <View style={styles.priorityWrap}>
              <Text style={[styles.rowLabel, { color: palette.text }]}>Приоритет</Text>
              <GlassSegmentedControl
                options={PRIORITIES}
                value={priority}
                onChange={setPriority}
              />
            </View>

            <View style={[styles.separator, { backgroundColor: palette.separator }]} />

            <View style={styles.rowControl}>
              <View style={styles.rowLeft}>
                <View style={[styles.badgeIcon, { backgroundColor: palette.redSoft }]}>
                  <IOSIcon name="flag" size={16} filled color={palette.red} />
                </View>
                <Text style={[styles.rowLabel, { color: palette.text }]}>Важное (Флажок)</Text>
              </View>
              <Switch
                value={flagged}
                onValueChange={(val) => {
                  haptics.selection();
                  setFlagged(val);
                }}
                trackColor={{ true: palette.orange }}
              />
            </View>
          </GlassSurface>

          {/* List & Tags */}
          <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>СПИСОК И ТЕГИ</Text>
          <GlassSurface level={1} fast radius={ConcentricRadii.card}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsScroll}>
              <Pressable
                onPress={() => {
                  haptics.selection();
                  setListId('inbox');
                }}
                style={[
                  styles.listChip,
                  {
                    backgroundColor: listId === 'inbox' ? palette.text : palette.inputBackground,
                  },
                ]}>
                <IOSIcon
                  name="tray"
                  size={14}
                  color={listId === 'inbox' ? palette.background : palette.textSecondary}
                />
                <Text
                  style={[
                    styles.chipText,
                    { color: listId === 'inbox' ? palette.background : palette.text },
                  ]}>
                  Входящие
                </Text>
              </Pressable>

              {lists.map((item) => {
                const selected = listId === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      haptics.selection();
                      setListId(item.id);
                    }}
                    style={[
                      styles.listChip,
                      {
                        backgroundColor: selected ? item.color : palette.inputBackground,
                      },
                    ]}>
                    <View
                      style={[
                        styles.listDot,
                        { backgroundColor: selected ? '#FFFFFF' : item.color },
                      ]}
                    />
                    <Text
                      style={[
                        styles.chipText,
                        { color: selected ? '#FFFFFF' : palette.text },
                      ]}>
                      {item.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={[styles.separator, { backgroundColor: palette.separator }]} />

            <View style={styles.tagInputWrap}>
              <View style={styles.tagInputRow}>
                <IOSIcon name="tag" size={16} color={palette.accent} />
                <TextInput
                  value={tagInput}
                  onChangeText={setTagInput}
                  onSubmitEditing={() => handleAddTag(tagInput)}
                  placeholder="Добавить тег (например: фокус)"
                  placeholderTextColor={palette.textTertiary}
                  returnKeyType="done"
                  style={[styles.tagInput, { color: palette.text }]}
                />
                {tagInput.trim() ? (
                  <Pressable onPress={() => handleAddTag(tagInput)} style={styles.addTagBtn}>
                    <Text style={[styles.addTagText, { color: palette.accent }]}>+</Text>
                  </Pressable>
                ) : null}
              </View>

              <View style={styles.tagWrap}>
                {tags.map((tag) => (
                  <Pressable
                    key={tag}
                    onPress={() => setTags((prev) => prev.filter((t) => t !== tag))}
                    style={[styles.activeTag, { backgroundColor: palette.accentSoft }]}>
                    <Text style={[styles.activeTagText, { color: palette.accent }]}>#{tag} ×</Text>
                  </Pressable>
                ))}
                {suggestedTags
                  .filter((t) => !tags.includes(t))
                  .map((tag) => (
                    <Pressable
                      key={tag}
                      onPress={() => {
                        haptics.selection();
                        setTags((prev) => [...prev, tag]);
                      }}
                      style={[styles.suggestedTag, { backgroundColor: palette.inputBackground }]}>
                      <Text style={[styles.suggestedTagText, { color: palette.textSecondary }]}>
                        + #{tag}
                      </Text>
                    </Pressable>
                  ))}
              </View>
            </View>
          </GlassSurface>

          {editingTask ? (
            <GlassButton
              label="Удалить задачу"
              icon="trash"
              variant="danger"
              radius={ConcentricRadii.card}
              onPress={handleDelete}
              style={styles.deleteWrap}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <GlassCalendarModal
        visible={calendarVisible}
        selectedDate={dueDate}
        allowClear
        onSelectDate={(nextDate) => {
          setDueDate(nextDate);
          if (!nextDate) {
            setStartTime(undefined);
            setCustomTimeText('');
            setReminderEnabled(false);
          }
        }}
        onClose={() => setCalendarVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontFamily: Fonts.sans,
    ...TypographyTokens.headline,
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 52,
    gap: 14,
  },
  titleInput: {
    fontFamily: Fonts.sans,
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: -0.25,
    paddingHorizontal: 16,
    paddingVertical: 15,
  },
  notesInput: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    lineHeight: 21,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 74,
    textAlignVertical: 'top',
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 16,
  },
  sectionLabel: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginLeft: 10,
    marginTop: 6,
  },
  chipsScroll: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 8,
  },
  chip: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: ConcentricRadii.pill,
  },
  calendarChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  listChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: ConcentricRadii.pill,
  },
  listDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  chipText: {
    fontFamily: Fonts.sans,
    fontSize: 14,
    fontWeight: '500',
  },
  rowControl: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  badgeIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    fontWeight: '500',
  },
  rowSub: {
    fontFamily: Fonts.sans,
    fontSize: 12,
    marginTop: 1,
  },
  timeInput: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: ConcentricRadii.chip,
    fontSize: 15,
    fontWeight: '600',
    minWidth: 78,
    textAlign: 'center',
  },
  durationWrap: {
    paddingHorizontal: 16,
    paddingVertical: 13,
    gap: 9,
  },
  durationTitle: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    fontWeight: '500',
  },
  durationRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  durationPill: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: ConcentricRadii.pill,
    borderWidth: 1,
  },
  durationText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    fontWeight: '600',
  },
  priorityWrap: {
    paddingHorizontal: 16,
    paddingVertical: 13,
    gap: 10,
  },
  tagInputWrap: {
    padding: 15,
    gap: 10,
  },
  tagInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tagInput: {
    flex: 1,
    fontFamily: Fonts.sans,
    fontSize: 15,
    paddingVertical: 4,
  },
  addTagBtn: {
    paddingHorizontal: 8,
  },
  addTagText: {
    fontSize: 22,
    fontWeight: '600',
  },
  tagWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  activeTag: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: ConcentricRadii.pill,
  },
  activeTagText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    fontWeight: '600',
  },
  suggestedTag: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: ConcentricRadii.pill,
  },
  suggestedTagText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    fontWeight: '500',
  },
  deleteWrap: {
    marginTop: 4,
  },
});
