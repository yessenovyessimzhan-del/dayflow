export type Priority = 'none' | 'low' | 'medium' | 'high';

export type RepeatRule = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly';

export type SmartListId = 'today' | 'scheduled' | 'important' | 'inbox' | 'completed';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface TaskList {
  id: string;
  name: string;
  color: string;
  icon: AppIconName;
  createdAt: string;
}

export interface TaskItem {
  id: string;
  title: string;
  notes?: string;
  listId: string;
  /** YYYY-MM-DD in local time */
  dueDate?: string;
  /** HH:mm 24-hour format */
  startTime?: string;
  /** Duration in minutes for timeline blocking (default 45) */
  durationMinutes?: number;
  /** Whether a reminder notification should fire at dueDate + startTime */
  reminderEnabled: boolean;
  /** Stored notification identifier returned by expo-notifications */
  notificationId?: string;
  repeat: RepeatRule;
  priority: Priority;
  flagged: boolean;
  tags: string[];
  completed: boolean;
  completedAt?: string;
  createdAt: string;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  tags: string[];
  pinned: boolean;
  accentColor?: string;
  /** Explicit directed links to other note IDs (for Graph & Canvas) */
  linkedNoteIds?: string[];
  /** Spatial X position on the Obsidian-style Canvas */
  canvasX?: number;
  /** Spatial Y position on the Obsidian-style Canvas */
  canvasY?: number;
  createdAt: string;
  updatedAt: string;
}

export type AppIconName =
  | 'star'
  | 'calendar'
  | 'flag'
  | 'tray'
  | 'checkmark'
  | 'plus'
  | 'list'
  | 'briefcase'
  | 'person'
  | 'cart'
  | 'heart'
  | 'book'
  | 'bolt'
  | 'home'
  | 'note'
  | 'tag'
  | 'bell'
  | 'repeat'
  | 'clock'
  | 'search'
  | 'pin'
  | 'trash'
  | 'settings'
  | 'chevronRight'
  | 'chevronLeft'
  | 'close'
  | 'sparkles'
  | 'arrowRight'
  | 'sun'
  | 'moon'
  | 'cursor'
  | 'hand'
  | 'link'
  | 'grid'
  | 'fit'
  | 'map'
  | 'minus'
  | 'undo';
