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
import { Fonts, Radii } from '@/constants/theme';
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
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.container, { backgroundColor: palette.background }]}>
        {/* iOS Modal Navigation Header */}
        <View style={[styles.header, { borderBottomColor: palette.separator }]}>
          <Pressable onPress={onClose} hitSlop={8} style={styles.headerBtn}>
            <Text style={[styles.cancelText, { color: palette.accent }]}>Отмена</Text>
          </Pressable>

          <Text style={[styles.headerTitle, { color: palette.text }]}>
            {editingTask ? 'Задача' : 'Новое напоминание'}
          </Text>

          <Pressable
            onPress={handleSave}
            disabled={!title.trim()}
            hitSlop={8}
            style={styles.headerBtn}>
            <Text
              style={[
                styles.saveText,
                { color: title.trim() ? palette.accent : palette.textTertiary },
              ]}>
              {editingTask ? 'Готово' : 'Добавить'}
            </Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {/* Main Title + Notes Card */}
          <View style={[styles.card, { backgroundColor: palette.card }]}>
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
          </View>

          {/* Date & Time Section */}
          <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>ДАТА И ВРЕМЯ</Text>
          <View style={[styles.card, { backgroundColor: palette.card }]}>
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
                        styles.tabular,
                        { color: selected ? '#FFFFFF' : palette.text },
                      ]}>
                      {time}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={[styles.separator, { backgroundColor: palette.separator }]} />

            {/* Custom time input */}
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
                  styles.tabular,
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
                        Пуш-уведомление в {normalizedTime}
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
          </View>

          {/* Repeat & Priority */}
          <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
            ПОВТОР И ПРИОРИТЕТ
          </Text>
          <View style={[styles.card, { backgroundColor: palette.card }]}>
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

            <View style={styles.rowControl}>
              <Text style={[styles.rowLabel, { color: palette.text }]}>Приоритет</Text>
              <View style={[styles.segmented, { backgroundColor: palette.inputBackground }]}>
                {PRIORITIES.map((p) => {
                  const active = priority === p.id;
                  return (
                    <Pressable
                      key={p.id}
                      onPress={() => {
                        haptics.selection();
                        setPriority(p.id);
                      }}
                      style={[
                        styles.segmentItem,
                        active && [styles.segmentActive, { backgroundColor: palette.card }],
                      ]}>
                      <Text
                        style={[
                          styles.segmentText,
                          {
                            color: active
                              ? p.id === 'high'
                                ? palette.red
                                : p.id === 'medium'
                                  ? palette.orange
                                  : palette.text
                              : palette.textSecondary,
                          },
                        ]}>
                        {p.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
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
          </View>

          {/* List & Tags */}
          <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>СПИСОК И ТЕГИ</Text>
          <View style={[styles.card, { backgroundColor: palette.card }]}>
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
          </View>

          {editingTask ? (
            <Pressable
              onPress={handleDelete}
              style={[styles.deleteBtn, { backgroundColor: palette.card }]}>
              <Text style={[styles.deleteText, { color: palette.red }]}>Удалить задачу</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerBtn: {
    minWidth: 74,
  },
  headerTitle: {
    fontFamily: Fonts.sans,
    fontSize: 17,
    fontWeight: '600',
  },
  cancelText: {
    fontFamily: Fonts.sans,
    fontSize: 17,
    fontWeight: '400',
  },
  saveText: {
    fontFamily: Fonts.sans,
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'right',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 48,
    gap: 12,
  },
  card: {
    borderRadius: Radii.lg,
    overflow: 'hidden',
  },
  titleInput: {
    fontFamily: Fonts.sans,
    fontSize: 18,
    fontWeight: '600',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  notesInput: {
    fontFamily: Fonts.sans,
    fontSize: 15,
    lineHeight: 21,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 72,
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
    letterSpacing: 0.4,
    marginLeft: 14,
    marginTop: 6,
  },
  chipsScroll: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  listChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: Radii.pill,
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
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  rowControl: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  badgeIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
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
    paddingVertical: 7,
    borderRadius: 10,
    fontSize: 15,
    fontWeight: '600',
    minWidth: 74,
    textAlign: 'center',
  },
  durationWrap: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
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
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  durationText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    fontWeight: '600',
  },
  segmented: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 10,
    gap: 2,
  },
  segmentItem: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  segmentActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  segmentText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    fontWeight: '600',
  },
  tagInputWrap: {
    padding: 14,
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
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  activeTagText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    fontWeight: '600',
  },
  suggestedTag: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  suggestedTagText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    fontWeight: '500',
  },
  deleteBtn: {
    marginTop: 8,
    borderRadius: Radii.lg,
    paddingVertical: 15,
    alignItems: 'center',
  },
  deleteText: {
    fontFamily: Fonts.sans,
    fontSize: 16,
    fontWeight: '600',
  },
});
