import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { combineDateAndTime } from '@/utils/date';
import type { TaskItem } from '@/types/planner';

let handlerConfigured = false;

export function configureNotifications(): void {
  if (Platform.OS === 'web' || handlerConfigured) return;
  handlerConfigured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

function isNotificationGranted(settings: Notifications.NotificationPermissionsStatus): boolean {
  // IosAuthorizationStatus: AUTHORIZED = 2, PROVISIONAL = 3
  return Boolean(settings.granted || settings.ios?.status === 2 || settings.ios?.status === 3);
}

export async function getNotificationPermissionStatus(): Promise<'granted' | 'denied' | 'undetermined' | 'web'> {
  if (Platform.OS === 'web') return 'web';
  try {
    const settings = await Notifications.getPermissionsAsync();
    if (isNotificationGranted(settings)) {
      return 'granted';
    }
    return settings.status === Notifications.PermissionStatus.DENIED ? 'denied' : 'undetermined';
  } catch {
    return 'undetermined';
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (isNotificationGranted(existing)) {
      return true;
    }
    const requested = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: true,
        allowSound: true,
      },
    });
    return isNotificationGranted(requested);
  } catch {
    return false;
  }
}

export async function cancelTaskNotification(notificationId?: string): Promise<void> {
  if (!notificationId || Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    // Ignore if already delivered or cancelled
  }
}

export async function scheduleTaskNotification(task: TaskItem): Promise<string | undefined> {
  if (Platform.OS === 'web') return undefined;
  if (task.completed || !task.reminderEnabled || !task.dueDate || !task.startTime) {
    return undefined;
  }

  const triggerDate = combineDateAndTime(task.dueDate, task.startTime);
  if (!triggerDate || triggerDate.getTime() <= Date.now() + 3000) {
    return undefined;
  }

  const hasPermission = await requestNotificationPermission();
  if (!hasPermission) return undefined;

  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: task.title,
        body: task.notes?.trim() ? task.notes.trim() : 'Напоминание из Dayflow',
        sound: 'default',
        data: { taskId: task.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
      },
    });
    return id;
  } catch {
    return undefined;
  }
}

export async function sendTestNotification(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const hasPermission = await requestNotificationPermission();
  if (!hasPermission) return false;
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Dayflow готов к работе',
        body: 'Уведомления о задачах и тайм-блоках настроены.',
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 2,
      },
    });
    return true;
  } catch {
    return false;
  }
}
