import type { RepeatRule } from '@/types/planner';

const MONTHS_NOMINATIVE = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
];

const MONTHS_SHORT = [
  'янв.',
  'фев.',
  'мар.',
  'апр.',
  'мая',
  'июн.',
  'июл.',
  'авг.',
  'сен.',
  'окт.',
  'ноя.',
  'дек.',
];

const MONTHS_GENITIVE = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

const WEEKDAYS_FULL = [
  'Воскресенье',
  'Понедельник',
  'Вторник',
  'Среда',
  'Четверг',
  'Пятница',
  'Суббота',
];

const WEEKDAYS_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function getTodayKey(): string {
  return toLocalDateKey(new Date());
}

export function addDays(dateKey: string, deltaDays: number): string {
  const date = parseLocalDateKey(dateKey);
  date.setDate(date.getDate() + deltaDays);
  return toLocalDateKey(date);
}

export function addMonths(dateKey: string, deltaMonths: number): string {
  const date = parseLocalDateKey(dateKey);
  const originalDay = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + deltaMonths);
  const daysInTargetMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(originalDay, daysInTargetMonth));
  return toLocalDateKey(date);
}

export function addYears(dateKey: string, deltaYears: number): string {
  return addMonths(dateKey, deltaYears * 12);
}

export function formatMonthYear(year: number, monthIndex: number): string {
  return `${MONTHS_NOMINATIVE[monthIndex] ?? ''} ${year}`;
}

export function formatRussianDateHeader(dateKey: string): string {
  const date = parseLocalDateKey(dateKey);
  const weekday = WEEKDAYS_FULL[date.getDay()];
  const day = date.getDate();
  const month = MONTHS_GENITIVE[date.getMonth()];
  const currentYear = new Date().getFullYear();
  if (date.getFullYear() !== currentYear) {
    return `${weekday}, ${day} ${month} ${date.getFullYear()}`;
  }
  return `${weekday}, ${day} ${month}`;
}

export function formatShortDateLabel(dateKey: string): string {
  const today = getTodayKey();
  if (dateKey === today) return 'Сегодня';
  if (dateKey === addDays(today, 1)) return 'Завтра';
  if (dateKey === addDays(today, -1)) return 'Вчера';
  const date = parseLocalDateKey(dateKey);
  const currentYear = new Date().getFullYear();
  if (date.getFullYear() !== currentYear) {
    return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()}`;
  }
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`;
}

export function getWeekdayShort(dateKey: string): string {
  const date = parseLocalDateKey(dateKey);
  return WEEKDAYS_SHORT[date.getDay()];
}

export function getDayNumber(dateKey: string): number {
  return parseLocalDateKey(dateKey).getDate();
}

export function getDateRangeAroundDate(
  anchorDateKey: string,
  pastDays = 3,
  futureDays = 10
): string[] {
  const days: string[] = [];
  for (let i = -pastDays; i <= futureDays; i += 1) {
    days.push(addDays(anchorDateKey, i));
  }
  return days;
}

export function getDateRangeAroundToday(pastDays = 2, futureDays = 11): string[] {
  return getDateRangeAroundDate(getTodayKey(), pastDays, futureDays);
}

export function parseTimeToMinutes(time?: string): number | null {
  if (!time) return null;
  const parts = time.split(':');
  if (parts.length !== 2) return null;
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  return hours * 60 + minutes;
}

export function minutesToTimeString(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTimeRange(startTime?: string, durationMinutes = 45): string | null {
  const start = parseTimeToMinutes(startTime);
  if (start === null) return null;
  const end = start + durationMinutes;
  return `${minutesToTimeString(start)} – ${minutesToTimeString(end)}`;
}

export function getTimeOfDayBucket(
  startTime?: string
): 'morning' | 'afternoon' | 'evening' | 'anytime' {
  const mins = parseTimeToMinutes(startTime);
  if (mins === null) return 'anytime';
  if (mins < 12 * 60) return 'morning';
  if (mins < 18 * 60) return 'afternoon';
  return 'evening';
}

export function getNextRepeatDate(dateKey: string | undefined, repeat: RepeatRule): string {
  const base = dateKey ?? getTodayKey();
  const date = parseLocalDateKey(base);

  switch (repeat) {
    case 'daily':
      date.setDate(date.getDate() + 1);
      return toLocalDateKey(date);
    case 'weekdays': {
      do {
        date.setDate(date.getDate() + 1);
      } while (date.getDay() === 0 || date.getDay() === 6);
      return toLocalDateKey(date);
    }
    case 'weekly':
      date.setDate(date.getDate() + 7);
      return toLocalDateKey(date);
    case 'monthly':
      date.setMonth(date.getMonth() + 1);
      return toLocalDateKey(date);
    default:
      return base;
  }
}

export function getRepeatLabel(repeat: RepeatRule): string {
  switch (repeat) {
    case 'daily':
      return 'Каждый день';
    case 'weekdays':
      return 'По будням';
    case 'weekly':
      return 'Каждую неделю';
    case 'monthly':
      return 'Каждый месяц';
    default:
      return 'Без повтора';
  }
}

export function isOverdue(dueDate?: string, startTime?: string): boolean {
  if (!dueDate) return false;
  const today = getTodayKey();
  if (dueDate < today) return true;
  if (dueDate > today) return false;
  const mins = parseTimeToMinutes(startTime);
  if (mins === null) return false;
  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();
  return mins < nowMins;
}

export function combineDateAndTime(dateKey: string, timeStr: string): Date | null {
  const mins = parseTimeToMinutes(timeStr);
  if (mins === null) return null;
  const [y, m, d] = dateKey.split('-').map(Number);
  const h = Math.floor(mins / 60);
  const mnt = mins % 60;
  return new Date(y, (m || 1) - 1, d || 1, h, mnt, 0, 0);
}
