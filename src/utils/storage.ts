import {
  ActiveTimerState,
  AppSettings,
  DailyLog,
  FocusSession,
  Phrase,
  Task,
} from '../types';

const KEYS = {
  TASKS: 'inhad_tasks_v1',
  SETTINGS: 'inhad_settings_v1',
  FAVORITES: 'inhad_favorites_v1',
  CUSTOM_PHRASES: 'inhad_custom_phrases_v1',
  SESSIONS: 'inhad_sessions_v1',
  DAILY_LOGS: 'inhad_daily_logs_v1',
  ACTIVE_TIMER: 'inhad_active_timer_v1',
  LAST_DATE: 'inhad_last_date_v1',
  STREAK: 'inhad_streak_v1',
  SEEN_PHRASES: 'inhad_seen_phrases_v1',
};

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatOffsetTime(offsetMinutes: number): string {
  const date = new Date(Date.now() + offsetMinutes * 60_000);
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function createStarterTasks(): Task[] {
  return [
    {
      id: 'starter-1',
      title: 'مراجعة الدرس الأول وتدوين النقاط الصعبة',
      scheduledTime: formatOffsetTime(-8),
      durationMinutes: 25,
      category: 'review',
      completed: false,
      snoozeCount: 0,
    },
    {
      id: 'starter-2',
      title: 'جلسة دراسة مركّزة بعيداً عن الهاتف',
      scheduledTime: formatOffsetTime(25),
      durationMinutes: 45,
      category: 'study',
      completed: false,
      snoozeCount: 0,
    },
    {
      id: 'starter-3',
      title: 'تمرين نشاط وإطالة لتنشيط الجسم',
      scheduledTime: formatOffsetTime(90),
      durationMinutes: 20,
      category: 'exercise',
      completed: false,
      snoozeCount: 0,
    },
    {
      id: 'starter-4',
      title: 'قراءة 15 صفحة قبل النوم',
      scheduledTime: formatOffsetTime(180),
      durationMinutes: 25,
      category: 'reading',
      completed: false,
      snoozeCount: 0,
    },
  ];
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  defaultTone: 'balanced',
  soundEnabled: true,
  soundStyle: 'wake',
  soundVolume: 0.85,
  repeatAlertSound: false,
  notificationsEnabled: false,
};

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function archiveTasksSnapshot(dateKey: string, tasks: Task[]) {
  if (!dateKey || tasks.length === 0) return;
  try {
    const logs = loadDailyLogs();
    const existing = logs[dateKey];
    const completedTasks = tasks.filter((t) => t.completed).length;
    const totalTasks = tasks.length;
    logs[dateKey] = {
      date: dateKey,
      completedTasks: Math.max(existing?.completedTasks ?? 0, completedTasks),
      totalTasks: Math.max(existing?.totalTasks ?? 0, totalTasks),
      focusMinutes: existing?.focusMinutes ?? 0,
    };
    saveDailyLogs(logs);
  } catch {
    // Ignore storage errors
  }
}

export function loadTasks(): Task[] {
  try {
    const raw = localStorage.getItem(KEYS.TASKS);
    const today = getTodayKey();
    const lastDate = localStorage.getItem(KEYS.LAST_DATE);

    if (!raw) {
      localStorage.setItem(KEYS.LAST_DATE, today);
      saveTasks([], today);
      return [];
    }

    const tasks = safeParse<Task[]>(raw, []);
    if (lastDate && lastDate !== today) {
      // New day: archive yesterday's progress into history and start today empty
      archiveTasksSnapshot(lastDate, tasks);
      saveTasks([], today);
      return [];
    }

    return tasks;
  } catch {
    return [];
  }
}

export function saveTasks(tasks: Task[], dateKey?: string) {
  try {
    localStorage.setItem(KEYS.TASKS, JSON.stringify(tasks));
    localStorage.setItem(KEYS.LAST_DATE, dateKey ?? getTodayKey());
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSettings(): AppSettings {
  try {
    const parsed = safeParse<
      Omit<Partial<AppSettings>, 'soundStyle'> & { soundStyle?: string }
    >(localStorage.getItem(KEYS.SETTINGS), {});
    const validStyles = ['bell', 'morning', 'radar', 'classic', 'wake', 'urgent'];
    let style: AppSettings['soundStyle'] = DEFAULT_SETTINGS.soundStyle;
    if (parsed.soundStyle === 'gentle') {
      style = 'bell';
    } else if (parsed.soundStyle && validStyles.includes(parsed.soundStyle)) {
      style = parsed.soundStyle as AppSettings['soundStyle'];
    }
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      soundStyle: style,
      soundVolume:
        typeof parsed.soundVolume === 'number'
          ? Math.max(0.2, Math.min(1, parsed.soundVolume))
          : DEFAULT_SETTINGS.soundVolume,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings) {
  try {
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadFavorites(): string[] {
  try {
    return safeParse<string[]>(localStorage.getItem(KEYS.FAVORITES), []);
  } catch {
    return [];
  }
}

export function saveFavorites(ids: string[]) {
  try {
    localStorage.setItem(KEYS.FAVORITES, JSON.stringify(ids));
  } catch {
    // Ignore
  }
}

export function loadCustomPhrases(): Phrase[] {
  try {
    return safeParse<Phrase[]>(localStorage.getItem(KEYS.CUSTOM_PHRASES), []);
  } catch {
    return [];
  }
}

export function saveCustomPhrases(phrases: Phrase[]) {
  try {
    localStorage.setItem(KEYS.CUSTOM_PHRASES, JSON.stringify(phrases));
  } catch {
    // Ignore
  }
}

export function loadSessions(): FocusSession[] {
  try {
    return safeParse<FocusSession[]>(localStorage.getItem(KEYS.SESSIONS), []);
  } catch {
    return [];
  }
}

export function saveSessions(sessions: FocusSession[]) {
  try {
    localStorage.setItem(KEYS.SESSIONS, JSON.stringify(sessions.slice(0, 200)));
  } catch {
    // Ignore
  }
}

export function loadSeenPhraseIds(): string[] {
  try {
    return safeParse<string[]>(localStorage.getItem(KEYS.SEEN_PHRASES), []);
  } catch {
    return [];
  }
}

export function saveSeenPhraseIds(ids: string[]) {
  try {
    localStorage.setItem(KEYS.SEEN_PHRASES, JSON.stringify(ids.slice(-6000)));
  } catch {
    // Ignore
  }
}

export function loadStreak(): { count: number; lastCompletedDate: string } {
  try {
    return safeParse(localStorage.getItem(KEYS.STREAK), {
      count: 0,
      lastCompletedDate: '',
    });
  } catch {
    return { count: 0, lastCompletedDate: '' };
  }
}

export function recordAllDoneStreak(): number {
  const today = getTodayKey();
  const current = loadStreak();
  if (current.lastCompletedDate === today) return current.count;

  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yKey = `${yesterdayDate.getFullYear()}-${String(
    yesterdayDate.getMonth() + 1
  ).padStart(2, '0')}-${String(yesterdayDate.getDate()).padStart(2, '0')}`;

  const nextCount = current.lastCompletedDate === yKey ? current.count + 1 : 1;
  try {
    localStorage.setItem(
      KEYS.STREAK,
      JSON.stringify({ count: nextCount, lastCompletedDate: today })
    );
  } catch {
    // Ignore
  }
  return nextCount;
}

export function loadDailyLogs(): Record<string, DailyLog> {
  try {
    return safeParse<Record<string, DailyLog>>(
      localStorage.getItem(KEYS.DAILY_LOGS),
      {}
    );
  } catch {
    return {};
  }
}

export function saveDailyLogs(logs: Record<string, DailyLog>) {
  try {
    // Keep last 90 days to stay compact
    const keys = Object.keys(logs).sort().slice(-90);
    const trimmed: Record<string, DailyLog> = {};
    for (const k of keys) {
      trimmed[k] = logs[k];
    }
    localStorage.setItem(KEYS.DAILY_LOGS, JSON.stringify(trimmed));
  } catch {
    // Ignore
  }
}

export function loadActiveTimer(): ActiveTimerState | null {
  try {
    const raw = localStorage.getItem(KEYS.ACTIVE_TIMER);
    if (!raw) return null;
    return JSON.parse(raw) as ActiveTimerState;
  } catch {
    return null;
  }
}

export function saveActiveTimer(state: ActiveTimerState | null) {
  try {
    if (!state) {
      localStorage.removeItem(KEYS.ACTIVE_TIMER);
      return;
    }
    localStorage.setItem(KEYS.ACTIVE_TIMER, JSON.stringify(state));
  } catch {
    // Ignore
  }
}

export interface BackupPayload {
  app: 'inhad';
  version: 1;
  exportedAt: string;
  tasks: Task[];
  sessions: FocusSession[];
  dailyLogs: Record<string, DailyLog>;
  settings: AppSettings;
  streak: { count: number; lastCompletedDate: string };
  seenPhraseIds: string[];
}

export function buildBackupJson(data: {
  tasks: Task[];
  sessions: FocusSession[];
  dailyLogs: Record<string, DailyLog>;
  settings: AppSettings;
}): string {
  const payload: BackupPayload = {
    app: 'inhad',
    version: 1,
    exportedAt: new Date().toISOString(),
    tasks: data.tasks,
    sessions: data.sessions,
    dailyLogs: data.dailyLogs,
    settings: data.settings,
    streak: loadStreak(),
    seenPhraseIds: loadSeenPhraseIds(),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseAndValidateBackup(raw: string): BackupPayload | null {
  try {
    const parsed = JSON.parse(raw) as Partial<BackupPayload>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.app !== 'inhad') return null;
    if (!Array.isArray(parsed.tasks)) return null;

    const validCategories = new Set([
      'study',
      'review',
      'exercise',
      'reading',
      'work',
      'habit',
    ]);
    const validPriorities = new Set(['high', 'medium', 'low']);

    const tasks: Task[] = parsed.tasks
      .filter(
        (t): t is Task =>
          Boolean(t) &&
          typeof t.id === 'string' &&
          typeof t.title === 'string' &&
          t.title.trim().length > 0 &&
          typeof t.scheduledTime === 'string'
      )
      .map((t) => ({
        id: t.id,
        title: t.title.trim().slice(0, 200),
        scheduledTime: /^\d{2}:\d{2}$/.test(t.scheduledTime)
          ? t.scheduledTime
          : '09:00',
        durationMinutes: Math.min(
          240,
          Math.max(5, Number(t.durationMinutes) || 25)
        ),
        category: validCategories.has(t.category) ? t.category : 'study',
        priority: t.priority && validPriorities.has(t.priority) ? t.priority : 'medium',
        useTimer: t.useTimer !== false,
        completed: Boolean(t.completed),
        completedAt: typeof t.completedAt === 'string' ? t.completedAt : undefined,
        snoozedUntil:
          typeof t.snoozedUntil === 'number' ? t.snoozedUntil : undefined,
        snoozeCount: Number(t.snoozeCount) || 0,
        lastAlertKey:
          typeof t.lastAlertKey === 'string' ? t.lastAlertKey : undefined,
      }));

    const sessions: FocusSession[] = Array.isArray(parsed.sessions)
      ? parsed.sessions
          .filter(
            (s): s is FocusSession =>
              Boolean(s) &&
              typeof s.id === 'string' &&
              typeof s.completedAt === 'string' &&
              typeof s.durationMinutes === 'number'
          )
          .slice(0, 200)
      : [];

    const dailyLogs: Record<string, DailyLog> =
      parsed.dailyLogs && typeof parsed.dailyLogs === 'object'
        ? parsed.dailyLogs
        : {};

    const validStyles = ['bell', 'morning', 'radar', 'classic', 'wake', 'urgent'];
    const incomingSettings =
      parsed.settings && typeof parsed.settings === 'object'
        ? (parsed.settings as Omit<Partial<AppSettings>, 'soundStyle'> & {
            soundStyle?: string;
          })
        : {};
    const soundStyle: AppSettings['soundStyle'] =
      incomingSettings.soundStyle &&
      validStyles.includes(incomingSettings.soundStyle)
        ? (incomingSettings.soundStyle as AppSettings['soundStyle'])
        : DEFAULT_SETTINGS.soundStyle;

    const settings: AppSettings = {
      ...DEFAULT_SETTINGS,
      ...incomingSettings,
      soundStyle,
      soundVolume:
        typeof incomingSettings.soundVolume === 'number'
          ? Math.max(0.2, Math.min(1, incomingSettings.soundVolume))
          : DEFAULT_SETTINGS.soundVolume,
    };

    const streak =
      parsed.streak &&
      typeof parsed.streak === 'object' &&
      typeof parsed.streak.count === 'number'
        ? {
            count: Math.max(0, Math.floor(parsed.streak.count)),
            lastCompletedDate:
              typeof parsed.streak.lastCompletedDate === 'string'
                ? parsed.streak.lastCompletedDate
                : '',
          }
        : { count: 0, lastCompletedDate: '' };

    const seenPhraseIds = Array.isArray(parsed.seenPhraseIds)
      ? parsed.seenPhraseIds
          .filter((id): id is string => typeof id === 'string')
          .slice(-6000)
      : [];

    return {
      app: 'inhad',
      version: 1,
      exportedAt:
        typeof parsed.exportedAt === 'string'
          ? parsed.exportedAt
          : new Date().toISOString(),
      tasks,
      sessions,
      dailyLogs,
      settings,
      streak,
      seenPhraseIds,
    };
  } catch {
    return null;
  }
}

export function applyStreakSnapshot(streak: {
  count: number;
  lastCompletedDate: string;
}) {
  try {
    localStorage.setItem(KEYS.STREAK, JSON.stringify(streak));
  } catch {
    // Ignore
  }
}

export function clearAllStoredData() {
  Object.values(KEYS).forEach((k) => {
    try {
      localStorage.removeItem(k);
    } catch {
      // Ignore
    }
  });
}
