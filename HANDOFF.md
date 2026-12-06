# Handoff: Dayflow — iOS Planner & Reminder App (Expo / React Native)

**Дата:** 2026-12-01  
**Проект:** `C:\Users\yesse\.gemini\antigravity\scratch\dayflow-planner`  
**Рекомендация при возврате:** открыть папку `C:\Users\yesse\.gemini\antigravity\scratch\dayflow-planner` как активный workspace.

---

## 1. Выбранные требования пользователя

- **Платформа:** React Native / Expo (запуск на iPhone через **Expo Go**).
- **Дизайн-направление:** Чистый минимализм в духе **Apple Reminders + Things 3** (светлая и тёмная темы, сгруппированные карточки `#F2F2F7`/`#FFFFFF` и `#000000`/`#1C1C1E`, SF Symbols на iOS, тактильный отклик).
- **Функции v1:**
  - Списки задач и умные папки (`Сегодня`, `Запланировано`, `Важное`, `Входящие`, `Выполненные`, пользовательские списки).
  - Напоминания со временем, повторами (`daily`, `weekdays`, `weekly`, `monthly`), приоритетами и флагом.
  - Таймлайн дня / календарь с почасовой сеткой (06:00–23:00) и тайм-блоками.
  - Быстрые заметки и теги (с закреплением, фильтрацией по тегам и конвертацией заметки в задачу).
- **Хранение данных:** Локально на устройстве (`AsyncStorage`), без бэкенда и регистрации.

---

## 2. Что уже сделано

### Окружение и зависимости
- Установлен **Node.js v26.14.0 LTS** (`OpenJS.NodeJS.LTS` через `winget`).
  - **Важно для Windows PowerShell:** политика выполнения скриптов блокирует `npm.ps1`/`npx.ps1`, поэтому в терминале нужно использовать `npm.cmd` и `npx.cmd` (при необходимости добавляя `C:\Program Files\nodejs` в `PATH`).
- Создан проект Expo SDK 58 (`expo ~58.1.0`, `react 19.3.0`, `react-native 0.88.1`, `expo-router ~58.0.33`, `react-native-reanimated 4.7.1`, `expo-symbols ~58.0.5`).
- Через `npx.cmd expo install` установлены пакеты:
  - `@react-native-async-storage/async-storage` (`2.2.0`)
  - `expo-haptics` (`~58.0.8`)
  - `expo-notifications` (`~58.1.10`)
  - `expo-blur` (`~58.0.6`)
  - `@expo/vector-icons` (`^15.0.2`)
- При первом запуске `expo lint` автоматически доустановились `eslint@^9.0.0` и `eslint-config-expo@~58.0.4`.

### Реализованные файлы
- `app.json` — имя приложения `Dayflow`, scheme `dayflow`, плагин `expo-notifications`, адаптивный splash-экран.
- `src/types/planner.ts` — типы `TaskItem`, `TaskList`, `NoteItem`, `Priority`, `RepeatRule`, `SmartListId`, `ThemePreference`, `AppIconName`.
- `src/constants/theme.ts` — семантическая палитра iOS (`Colors.light` / `Colors.dark`), `ListAccentColors`, `Fonts`, `Spacing`, `Radii`.
- `src/utils/date.ts` — локальные даты `YYYY-MM-DD`, форматирование на русском, разбиение по времени суток (`morning`/`afternoon`/`evening`/`anytime`), расчёт следующей даты для повторяющихся задач.
- `src/services/haptics.ts` — обёртка над `expo-haptics` (с безопасным no-op для web).
- `src/services/notifications.ts` — настройка `Notifications.setNotificationHandler`, запрос разрешений, планирование и отмена локальных уведомлений.
- `src/data/seed.ts` — стартовый набор списков, задач, напоминаний и заметок на русском языке.
- `src/store/planner-context.tsx` — `PlannerProvider` + `usePlanner()`, хранение в `AsyncStorage` (`dayflow.planner.v1`), CRUD для задач/списков/заметок, автосоздание следующего повтора при завершении повторяющейся задачи, конвертация заметки в задачу.
- `src/components/ios-icon.tsx` — кроссплатформенные иконки (`SymbolView` из `expo-symbols` на iOS + `Ionicons` на Android/Web).
- `src/components/task-checkbox.tsx` — анимированный круглый чекбокс (Reanimated spring).
- `src/components/task-row.tsx` — строка задачи с метаданными, приоритетом, тегами и переключением флага.
- `src/components/floating-add-button.tsx` — плавающая кнопка `+`.
- `src/components/task-editor-modal.tsx` — iOS pageSheet модалка создания/редактирования задачи, даты, точного времени, длительности тайм-блока, уведомления, повтора, приоритета, списка и тегов.
- `src/components/list-editor-modal.tsx` — модалка создания пользовательского списка (цвет + иконка).
- `src/components/note-editor-modal.tsx` — модалка создания/редактирования заметки + кнопка «Превратить в задачу на сегодня».
- `src/components/app-tabs.tsx` и `src/components/app-tabs.web.tsx` — нижняя панель навигации (`Сегодня`, `Таймлайн`, `Списки`, `Заметки`).
- `src/app/_layout.tsx` — корневой `Stack` (`(tabs)`, `list/[id]`, модалка `settings`) + `PlannerProvider` + `GestureHandlerRootView`.
- `src/app/(tabs)/_layout.tsx` — обёртка вкладок.
- `src/app/(tabs)/index.tsx` — экран **Сегодня** (прогресс дня, поиск, фильтры, просроченные задачи с кнопкой «На сегодня», группы Утро/День/Вечер/В течение дня, блок «Выполнено»).
- `src/app/(tabs)/timeline.tsx` — экран **Таймлайн** (лента на 14 дней с индикаторами, задачи без времени, почасовая сетка 06:00–23:00, красная линия текущего времени, тап по пустому часу открывает создание задачи на это время).
- `src/app/(tabs)/lists.tsx` — экран **Списки** (Bento-сетка 2×2 умных списков, выполненные, пользовательские списки, облако тегов).
- `src/app/(tabs)/notes.tsx` — экран **Заметки** (поиск, фильтр по тегам, закреплённые заметки, быстрая конвертация в задачу).
- `src/app/list/[id].tsx` — экран деталей умного списка, пользовательского списка или тега (`tag:<name>`).
- `src/app/settings.tsx` — настройки темы, тест/статус уведомлений, очистка выполненных и сброс демо-данных.

---

## 3. Текущий статус проверок

- **`npx.cmd tsc --noEmit`**: **прошёл успешно (0 ошибок)**.
- **`npx.cmd expo lint`**: **остановлен после прогона, выявлено 12 проблем (9 ошибок, 3 предупреждения)**:
  1. `src/services/notifications.ts` (3 ошибки `import/namespace` на строках 26, 39, 49): `'IosAuthorizationStatus' not found in imported namespace 'Notifications'`. Нужно проверить реальный экспорт/поля `getPermissionsAsync()` в `expo-notifications` v58 и заменить обращение к `Notifications.IosAuthorizationStatus`.
  2. `src/components/floating-add-button.tsx` (2 ошибки `react-hooks/immutability` на строках 44, 47): React Compiler ругается на прямое присваивание `scale.value = withSpring(...)` внутри `onPressIn`/`onPressOut`. Нужно использовать `scale.set(...)` или state/pressed animation без мутации shared value в коллбэке, который ESLint-плагин React Compiler считает иммутабельным.
  3. `src/components/list-editor-modal.tsx` (стр. 44), `src/components/note-editor-modal.tsx` (стр. 46), `src/components/task-editor-modal.tsx` (стр. 70) — 3 ошибки `react-hooks/set-state-in-effect`: сброс/инициализация состояния формы внутри `useEffect` при `visible`. Чистое решение: вынести тело формы в дочерний компонент, который монтируется только при `visible === true` (или с `key`), инициализируя `useState` из пропсов напрямую без `useEffect`.
  4. `src/hooks/use-color-scheme.web.ts` (стр. 11) — 1 ошибка `react-hooks/set-state-in-effect` в файле шаблона Expo (`setHasHydrated(true)`). Файл не используется в новом коде — можно удалить или переписать через `useSyncExternalStore`.
  5. `src/app/(tabs)/index.tsx` (стр. 82, 90, 98) — 3 предупреждения `react-hooks/exhaustive-deps` для `matchesSearchAndFilter` в `useMemo`. Обернуть `matchesSearchAndFilter` в `useCallback` и добавить в зависимости `useMemo`.
- **Запуск в Expo Go / Web (`npx.cmd expo start`)**: ещё **не запускался**.

---

## 4. Следующие шаги при продолжении

1. Исправить 9 ошибок и 3 предупреждения ESLint из раздела 3.
2. Повторно прогнать `npx.cmd tsc --noEmit` и `npx.cmd expo lint` (оба должны завершиться с 0 ошибок).
3. Запустить `npx.cmd expo start` (или `npx.cmd expo start --tunnel`, если ПК и iPhone в разных сетях) и протестировать приложение на iPhone в **Expo Go**:
   - Проверка экрана «Сегодня» (добавление, завершение, флаг, перенос просроченного).
   - Проверка «Таймлайна» (переключение дней, тап по часу, отображение блоков).
   - Проверка «Списков» и «Заметок» (создание списка, теги, конвертация заметки в задачу).
   - Проверка локальных уведомлений и светлой/тёмной тем в настройках.
