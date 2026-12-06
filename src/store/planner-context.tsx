import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';

import { Colors, type ThemePalette } from '@/constants/theme';
import { createSeedData } from '@/data/seed';
import { haptics } from '@/services/haptics';
import {
  cancelTaskNotification,
  configureNotifications,
  scheduleTaskNotification,
} from '@/services/notifications';
import type {
  AppIconName,
  NoteItem,
  Priority,
  RepeatRule,
  TaskItem,
  TaskList,
  ThemePreference,
} from '@/types/planner';
import { getNextRepeatDate, getTodayKey } from '@/utils/date';

const STORAGE_KEY = 'dayflow.planner.v1';

interface PersistedState {
  lists: TaskList[];
  tasks: TaskItem[];
  notes: NoteItem[];
  themePreference: ThemePreference;
}

export interface CreateTaskInput {
  title: string;
  notes?: string;
  listId?: string;
  dueDate?: string;
  startTime?: string;
  durationMinutes?: number;
  reminderEnabled?: boolean;
  repeat?: RepeatRule;
  priority?: Priority;
  flagged?: boolean;
  tags?: string[];
}

export interface CreateListInput {
  name: string;
  color: string;
  icon: AppIconName;
}

export interface CreateNoteInput {
  title: string;
  content: string;
  tags?: string[];
  pinned?: boolean;
  accentColor?: string;
  linkedNoteIds?: string[];
  canvasX?: number;
  canvasY?: number;
}

interface PlannerContextValue {
  hydrated: boolean;
  lists: TaskList[];
  tasks: TaskItem[];
  notes: NoteItem[];
  allTags: string[];
  themePreference: ThemePreference;
  colorScheme: 'light' | 'dark';
  palette: ThemePalette;
  setThemePreference: (pref: ThemePreference) => void;
  addTask: (input: CreateTaskInput) => Promise<TaskItem>;
  updateTask: (id: string, patch: Partial<TaskItem>) => Promise<void>;
  toggleTaskCompletion: (id: string) => Promise<void>;
  toggleTaskFlag: (id: string) => void;
  deleteTask: (id: string) => Promise<void>;
  addList: (input: CreateListInput) => TaskList;
  deleteList: (id: string) => void;
  addNote: (input: CreateNoteInput) => NoteItem;
  updateNote: (id: string, patch: Partial<NoteItem>) => void;
  toggleNoteLink: (sourceId: string, targetId: string) => void;
  deleteNote: (id: string) => void;
  convertNoteToTask: (noteId: string) => Promise<TaskItem | null>;
  resetDemoData: () => Promise<void>;
  clearCompletedTasks: () => Promise<void>;
}

const PlannerContext = createContext<PlannerContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function normalizeTags(tags?: string[]): string[] {
  if (!tags) return [];
  const cleaned = tags
    .map((t) => t.trim().replace(/^#/, '').toLowerCase())
    .filter(Boolean);
  return Array.from(new Set(cleaned));
}

export function PlannerProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [hydrated, setHydrated] = useState(false);
  const [lists, setLists] = useState<TaskList[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>('system');

  useEffect(() => {
    configureNotifications();
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (!active) return;
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedState>;
          setLists(Array.isArray(parsed.lists) ? parsed.lists : createSeedData().lists);
          setTasks(Array.isArray(parsed.tasks) ? parsed.tasks : []);
          setNotes(Array.isArray(parsed.notes) ? parsed.notes : []);
          setThemePreferenceState(parsed.themePreference ?? 'system');
        } else {
          const seed = createSeedData();
          setLists(seed.lists);
          setTasks(seed.tasks);
          setNotes(seed.notes);
          setThemePreferenceState('system');
        }
      } catch {
        const seed = createSeedData();
        if (active) {
          setLists(seed.lists);
          setTasks(seed.tasks);
          setNotes(seed.notes);
        }
      } finally {
        if (active) setHydrated(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const payload: PersistedState = { lists, tasks, notes, themePreference };
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload)).catch(() => {});
  }, [hydrated, lists, tasks, notes, themePreference]);

  const colorScheme: 'light' | 'dark' =
    themePreference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : themePreference;

  const palette = Colors[colorScheme];

  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    tasks.forEach((t) => t.tags.forEach((tag) => tagSet.add(tag)));
    notes.forEach((n) => n.tags.forEach((tag) => tagSet.add(tag)));
    return Array.from(tagSet).sort((a, b) => a.localeCompare(b, 'ru'));
  }, [tasks, notes]);

  const setThemePreference = useCallback((pref: ThemePreference) => {
    haptics.selection();
    setThemePreferenceState(pref);
  }, []);

  const addTask = useCallback(async (input: CreateTaskInput): Promise<TaskItem> => {
    const baseTask: TaskItem = {
      id: makeId('task'),
      title: input.title.trim(),
      notes: input.notes?.trim() || undefined,
      listId: input.listId || 'inbox',
      dueDate: input.dueDate,
      startTime: input.startTime,
      durationMinutes: input.durationMinutes ?? 45,
      reminderEnabled: Boolean(input.reminderEnabled && input.dueDate && input.startTime),
      repeat: input.repeat ?? 'none',
      priority: input.priority ?? 'none',
      flagged: Boolean(input.flagged),
      tags: normalizeTags(input.tags),
      completed: false,
      createdAt: new Date().toISOString(),
    };

    const notificationId = await scheduleTaskNotification(baseTask);
    const finalTask: TaskItem = notificationId ? { ...baseTask, notificationId } : baseTask;
    setTasks((prev) => [finalTask, ...prev]);
    haptics.success();
    return finalTask;
  }, []);

  const updateTask = useCallback(
    async (id: string, patch: Partial<TaskItem>) => {
      const existing = tasks.find((t) => t.id === id);
      if (!existing) return;

      await cancelTaskNotification(existing.notificationId);

      const merged: TaskItem = {
        ...existing,
        ...patch,
        tags: patch.tags !== undefined ? normalizeTags(patch.tags) : existing.tags,
        notificationId: undefined,
      };
      if (merged.reminderEnabled && (!merged.dueDate || !merged.startTime)) {
        merged.reminderEnabled = false;
      }

      const nextNotificationId = await scheduleTaskNotification(merged);
      const updatedTask: TaskItem = nextNotificationId
        ? { ...merged, notificationId: nextNotificationId }
        : merged;

      setTasks((prev) => prev.map((t) => (t.id === id ? updatedTask : t)));
    },
    [tasks]
  );

  const toggleTaskCompletion = useCallback(
    async (id: string) => {
      const target = tasks.find((t) => t.id === id);
      if (!target) return;

      const completing = !target.completed;
      if (completing) {
        haptics.success();
        await cancelTaskNotification(target.notificationId);
      } else {
        haptics.light();
      }

      let nextRecurringTask: TaskItem | null = null;
      if (completing && target.repeat !== 'none') {
        const nextDueDate = getNextRepeatDate(target.dueDate, target.repeat);
        const draft: TaskItem = {
          ...target,
          id: makeId('task'),
          dueDate: nextDueDate,
          completed: false,
          completedAt: undefined,
          notificationId: undefined,
          createdAt: new Date().toISOString(),
        };
        const notifId = await scheduleTaskNotification(draft);
        nextRecurringTask = notifId ? { ...draft, notificationId: notifId } : draft;
      }

      let rescheduledId: string | undefined;
      if (!completing) {
        rescheduledId = await scheduleTaskNotification({
          ...target,
          completed: false,
        });
      }

      setTasks((prev) => {
        const updated = prev.map((t) =>
          t.id === id
            ? {
                ...t,
                completed: completing,
                completedAt: completing ? new Date().toISOString() : undefined,
                notificationId: completing ? undefined : rescheduledId,
              }
            : t
        );
        return nextRecurringTask ? [nextRecurringTask, ...updated] : updated;
      });
    },
    [tasks]
  );

  const toggleTaskFlag = useCallback((id: string) => {
    haptics.light();
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, flagged: !t.flagged } : t)));
  }, []);

  const deleteTask = useCallback(
    async (id: string) => {
      const target = tasks.find((t) => t.id === id);
      if (target?.notificationId) {
        await cancelTaskNotification(target.notificationId);
      }
      haptics.medium();
      setTasks((prev) => prev.filter((t) => t.id !== id));
    },
    [tasks]
  );

  const addList = useCallback((input: CreateListInput): TaskList => {
    const newList: TaskList = {
      id: makeId('list'),
      name: input.name.trim(),
      color: input.color,
      icon: input.icon,
      createdAt: new Date().toISOString(),
    };
    setLists((prev) => [...prev, newList]);
    haptics.success();
    return newList;
  }, []);

  const deleteList = useCallback((id: string) => {
    haptics.medium();
    setLists((prev) => prev.filter((l) => l.id !== id));
    setTasks((prev) => prev.map((t) => (t.listId === id ? { ...t, listId: 'inbox' } : t)));
  }, []);

  const addNote = useCallback(
    (input: CreateNoteInput): NoteItem => {
      const now = new Date().toISOString();
      const idx = notes.length;
      const note: NoteItem = {
        id: makeId('note'),
        title: input.title.trim() || 'Без названия',
        content: input.content.trim(),
        tags: normalizeTags(input.tags),
        pinned: Boolean(input.pinned),
        accentColor: input.accentColor ?? '#007AFF',
        linkedNoteIds: input.linkedNoteIds ?? [],
        canvasX: input.canvasX ?? 70 + (idx % 2) * 250,
        canvasY: input.canvasY ?? 70 + Math.floor(idx / 2) * 190,
        createdAt: now,
        updatedAt: now,
      };
      setNotes((prev) => [note, ...prev]);
      haptics.success();
      return note;
    },
    [notes.length]
  );

  const updateNote = useCallback((id: string, patch: Partial<NoteItem>) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === id
          ? {
              ...n,
              ...patch,
              tags: patch.tags !== undefined ? normalizeTags(patch.tags) : n.tags,
              updatedAt: new Date().toISOString(),
            }
          : n
      )
    );
  }, []);

  const toggleNoteLink = useCallback((sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    haptics.selection();
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== sourceId) return n;
        const current = n.linkedNoteIds ?? [];
        const exists = current.includes(targetId);
        return {
          ...n,
          linkedNoteIds: exists
            ? current.filter((id) => id !== targetId)
            : [...current, targetId],
          updatedAt: new Date().toISOString(),
        };
      })
    );
  }, []);

  const deleteNote = useCallback((id: string) => {
    haptics.medium();
    setNotes((prev) =>
      prev
        .filter((n) => n.id !== id)
        .map((n) => ({
          ...n,
          linkedNoteIds: (n.linkedNoteIds ?? []).filter((lid) => lid !== id),
        }))
    );
  }, []);

  const convertNoteToTask = useCallback(
    async (noteId: string): Promise<TaskItem | null> => {
      const note = notes.find((n) => n.id === noteId);
      if (!note) return null;
      return addTask({
        title: note.title,
        notes: note.content,
        listId: 'inbox',
        dueDate: getTodayKey(),
        tags: note.tags,
        priority: 'none',
      });
    },
    [notes, addTask]
  );

  const resetDemoData = useCallback(async () => {
    for (const task of tasks) {
      if (task.notificationId) {
        await cancelTaskNotification(task.notificationId);
      }
    }
    const seed = createSeedData();
    setLists(seed.lists);
    setTasks(seed.tasks);
    setNotes(seed.notes);
    haptics.success();
  }, [tasks]);

  const clearCompletedTasks = useCallback(async () => {
    const completed = tasks.filter((t) => t.completed);
    for (const task of completed) {
      if (task.notificationId) {
        await cancelTaskNotification(task.notificationId);
      }
    }
    setTasks((prev) => prev.filter((t) => !t.completed));
    haptics.medium();
  }, [tasks]);

  const value = useMemo<PlannerContextValue>(
    () => ({
      hydrated,
      lists,
      tasks,
      notes,
      allTags,
      themePreference,
      colorScheme,
      palette,
      setThemePreference,
      addTask,
      updateTask,
      toggleTaskCompletion,
      toggleTaskFlag,
      deleteTask,
      addList,
      deleteList,
      addNote,
      updateNote,
      toggleNoteLink,
      deleteNote,
      convertNoteToTask,
      resetDemoData,
      clearCompletedTasks,
    }),
    [
      hydrated,
      lists,
      tasks,
      notes,
      allTags,
      themePreference,
      colorScheme,
      palette,
      setThemePreference,
      addTask,
      updateTask,
      toggleTaskCompletion,
      toggleTaskFlag,
      deleteTask,
      addList,
      deleteList,
      addNote,
      updateNote,
      toggleNoteLink,
      deleteNote,
      convertNoteToTask,
      resetDemoData,
      clearCompletedTasks,
    ]
  );

  return <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>;
}

export function usePlanner(): PlannerContextValue {
  const ctx = useContext(PlannerContext);
  if (!ctx) {
    throw new Error('usePlanner must be used inside PlannerProvider');
  }
  return ctx;
}
