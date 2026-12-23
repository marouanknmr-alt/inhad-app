/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  CalendarCheck2,
  Plus,
  Settings,
  Timer,
} from 'lucide-react';
import {
  ActiveAlert,
  AppSettings,
  AppView,
  DailyLog,
  FocusSession,
  Phrase,
  PhraseCategory,
  Task,
  TaskCategory,
  TaskPriority,
  TimerMode,
} from './types';
import {
  pickUnseenPhrase,
  resolveCategoryForLate,
} from './data/phrases';
import {
  applyStreakSnapshot,
  archiveTasksSnapshot,
  buildBackupJson,
  clearAllStoredData,
  getTodayKey,
  loadDailyLogs,
  loadSeenPhraseIds,
  loadSessions,
  loadSettings,
  loadStreak,
  loadTasks,
  parseAndValidateBackup,
  recordAllDoneStreak,
  saveDailyLogs,
  saveSeenPhraseIds,
  saveSessions,
  saveSettings,
  saveTasks,
} from './utils/storage';
import {
  playAlertSound,
  sendBrowserNotification,
} from './utils/sound';
import { getTaskTimingState } from './utils/time';
import { TodayView } from './components/TodayView';
import { RunningTimerStatus, TimerView } from './components/TimerView';
import { WeeklyLogView } from './components/WeeklyLogView';
import { SettingsView } from './components/SettingsView';
import { TaskModal } from './components/TaskModal';
import { AlertModal } from './components/AlertModal';
import { OfflineIndicator } from './components/OfflineIndicator';

const NAV_ITEMS: { id: AppView; label: string; icon: typeof CalendarCheck2 }[] = [
  { id: 'today', label: 'اليوم', icon: CalendarCheck2 },
  { id: 'timer', label: 'المؤقت', icon: Timer },
  { id: 'history', label: 'السجل', icon: BarChart3 },
  { id: 'settings', label: 'الإعدادات', icon: Settings },
];

interface AppProps {
  onDownloadOfflineFile?: () => void;
}

function getInitialView(): AppView {
  try {
    const param = new URLSearchParams(window.location.search).get('view');
    if (
      param === 'today' ||
      param === 'timer' ||
      param === 'history' ||
      param === 'settings'
    ) {
      return param;
    }
  } catch {
    // Ignore on restricted protocols
  }
  return 'today';
}

export default function App({ onDownloadOfflineFile }: AppProps = {}) {
  const [view, setView] = useState<AppView>(getInitialView);
  const [now, setNow] = useState<Date>(() => new Date());

  const [tasks, setTasks] = useState<Task[]>(() => loadTasks());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [sessions, setSessions] = useState<FocusSession[]>(() => loadSessions());
  const [dailyLogs, setDailyLogs] = useState<Record<string, DailyLog>>(() =>
    loadDailyLogs()
  );
  const [streakCount, setStreakCount] = useState<number>(
    () => loadStreak().count
  );
  const seenIdsRef = useRef<string[]>(loadSeenPhraseIds());

  // Modal & Alert state
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [activeAlert, setActiveAlert] = useState<ActiveAlert | null>(null);

  // Timer state link
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [autoStartSignal, setAutoStartSignal] = useState(0);
  const [runningTimer, setRunningTimer] = useState<RunningTimerStatus>({
    isRunning: false,
    mode: 'pomodoro',
    phase: 'focus',
    displayText: '25:00',
  });
  const activeDateKeyRef = useRef<string>(getTodayKey());
  const tasksRef = useRef<Task[]>(tasks);
  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);

  // Draw a guaranteed-unseen hidden phrase and persist history
  const drawUnseenPhrase = useCallback((category: PhraseCategory): Phrase => {
    const { phrase, updatedSeenIds } = pickUnseenPhrase(
      category,
      seenIdsRef.current
    );
    seenIdsRef.current = updatedSeenIds;
    saveSeenPhraseIds(updatedSeenIds);
    return phrase;
  }, []);

  // Determine whether TodayView should display an automatic wake-up / due / all-done message
  const bannerState = useMemo(() => {
    if (tasks.length === 0) {
      return {
        tone: 'calm' as const,
        category: null as PhraseCategory | null,
        label: '',
      };
    }

    const incomplete = tasks.filter((t) => !t.completed);
    if (incomplete.length === 0) {
      return {
        tone: 'all_done' as const,
        category: 'all_done' as PhraseCategory,
        label: 'أتممت جميع مهام اليوم',
      };
    }

    let maxLate = 0;
    let hasDue = false;
    for (const t of incomplete) {
      const st = getTaskTimingState(t, now);
      if (st.status === 'late' && st.minutesDelta > maxLate) {
        maxLate = st.minutesDelta;
      }
      if (st.status === 'due') hasDue = true;
    }

    if (maxLate > 0) {
      const cat = resolveCategoryForLate(maxLate, settings.defaultTone);
      return {
        tone: 'late' as const,
        category: cat,
        label:
          cat === 'late_harsh'
            ? 'متأخر · انهض الآن'
            : 'تأخير بسيط · تدارك الموعد',
      };
    }

    if (hasDue) {
      return {
        tone: 'due' as const,
        category: 'on_time' as PhraseCategory,
        label: 'حان موعد مهمتك',
      };
    }

    return {
      tone: 'calm' as const,
      category: null as PhraseCategory | null,
      label: '',
    };
  }, [tasks, now, settings.defaultTone]);

  const [bannerPhrase, setBannerPhrase] = useState<Phrase | null>(null);
  const [focusPhrase, setFocusPhrase] = useState<Phrase | null>(null);
  const lastBannerKeyRef = useRef<string>('');

  // Automatically pick a fresh unseen phrase ONLY when state transitions into due / late / all_done
  useEffect(() => {
    if (!bannerState.category) {
      lastBannerKeyRef.current = 'calm';
      setBannerPhrase(null);
      return;
    }
    const key = `${bannerState.tone}-${bannerState.category}`;
    if (key !== lastBannerKeyRef.current) {
      lastBannerKeyRef.current = key;
      setBannerPhrase(drawUnseenPhrase(bannerState.category));
    }
  }, [bannerState.tone, bannerState.category, drawUnseenPhrase]);

  // Apply dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Persist state locally
  useEffect(() => {
    saveTasks(tasks, activeDateKeyRef.current);
  }, [tasks]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveSessions(sessions);
  }, [sessions]);

  // Automatically sync today's real completion & focus minutes into the weekly log
  useEffect(() => {
    const todayKey = getTodayKey();
    const completedTasks = tasks.filter((t) => t.completed).length;
    const totalTasks = tasks.length;
    const focusMinutes = sessions
      .filter((s) => {
        const d = new Date(s.completedAt);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        return key === todayKey;
      })
      .reduce((sum, s) => sum + s.durationMinutes, 0);

    setDailyLogs((prev) => {
      const existing = prev[todayKey];
      if (
        existing &&
        existing.completedTasks === completedTasks &&
        existing.totalTasks === totalTasks &&
        existing.focusMinutes === focusMinutes
      ) {
        return prev;
      }
      const next = {
        ...prev,
        [todayKey]: {
          date: todayKey,
          completedTasks,
          totalTasks,
          focusMinutes,
        },
      };
      saveDailyLogs(next);
      return next;
    });
  }, [tasks, sessions]);

  // Live 1-second clock + automatic midnight/new-day rollover (archives yesterday & clears tasks)
  useEffect(() => {
    const tick = () => {
      const current = new Date();
      setNow(current);
      const todayKey = getTodayKey();
      if (todayKey !== activeDateKeyRef.current) {
        const previousDate = activeDateKeyRef.current;
        const previousTasks = tasksRef.current;
        if (previousTasks.length > 0) {
          archiveTasksSnapshot(previousDate, previousTasks);
          setDailyLogs(loadDailyLogs());
        }
        activeDateKeyRef.current = todayKey;
        saveTasks([], todayKey);
        setTasks([]);
        setBannerPhrase(null);
        lastBannerKeyRef.current = 'calm';
        setActiveAlert((curr) =>
          curr && (curr.kind === 'due' || curr.kind === 'late') ? null : curr
        );
      }
    };

    const id = window.setInterval(tick, 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        tick();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', tick);
    window.addEventListener('pageshow', tick);

    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', tick);
      window.removeEventListener('pageshow', tick);
    };
  }, []);

  const initialMountTimeRef = useRef<number>(Date.now());
  const activeAlertRef = useRef<ActiveAlert | null>(null);
  useEffect(() => {
    activeAlertRef.current = activeAlert;
  }, [activeAlert]);

  // Repeat alert sound every 5 seconds while a due/late alert stays open
  useEffect(() => {
    if (
      !activeAlert ||
      !settings.soundEnabled ||
      !settings.repeatAlertSound ||
      (activeAlert.kind !== 'due' && activeAlert.kind !== 'late')
    ) {
      return;
    }
    const repeatId = window.setInterval(() => {
      playAlertSound(settings.soundStyle, settings.soundVolume);
    }, 5000);
    return () => window.clearInterval(repeatId);
  }, [
    activeAlert,
    settings.soundEnabled,
    settings.repeatAlertSound,
    settings.soundStyle,
    settings.soundVolume,
  ]);

  // Real-time automatic alert watcher (exact scheduled time, snooze expiry, & escalating lateness)
  useEffect(() => {
    const todayKey = getTodayKey();
    const nowMs = now.getTime();
    if (nowMs - initialMountTimeRef.current < 3000) return;
    if (activeAlertRef.current) return;

    for (const task of tasks) {
      if (task.completed) continue;

      // 1. Snooze expired -> escalate with a fresh unseen late message
      if (task.snoozedUntil && task.snoozedUntil <= nowMs) {
        const alertKey = `snooze-${task.snoozedUntil}`;
        if (task.lastAlertKey === alertKey) continue;

        const minsLate = Math.max(
          5,
          getTaskTimingState({ ...task, snoozedUntil: undefined }, now)
            .minutesDelta
        );
        const cat =
          task.snoozeCount >= 1 && settings.defaultTone !== 'gentle'
            ? 'late_harsh'
            : resolveCategoryForLate(minsLate, settings.defaultTone);
        const phrase = drawUnseenPhrase(cat);

        setTasks((prev) =>
          prev.map((t) =>
            t.id === task.id
              ? { ...t, snoozedUntil: undefined, lastAlertKey: alertKey }
              : t
          )
        );
        setActiveAlert({
          taskId: task.id,
          taskTitle: task.title,
          taskCategory: task.category,
          taskUseTimer: task.useTimer,
          minutesLate: minsLate,
          phrase,
          kind: 'late',
        });

        if (settings.soundEnabled) {
          playAlertSound(settings.soundStyle, settings.soundVolume);
        }
        if (settings.notificationsEnabled) {
          sendBrowserNotification(`انهض: ${task.title}`, phrase.text);
        }
        break;
      }

      // 2. Exact scheduled minute reached
      if (!task.snoozedUntil) {
        const timing = getTaskTimingState(task, now);
        if (timing.status === 'due') {
          const alertKey = `${todayKey}-${task.scheduledTime}`;
          if (task.lastAlertKey === alertKey) continue;

          const phrase = drawUnseenPhrase('on_time');
          setTasks((prev) =>
            prev.map((t) =>
              t.id === task.id ? { ...t, lastAlertKey: alertKey } : t
            )
          );
          setActiveAlert({
            taskId: task.id,
            taskTitle: task.title,
            taskCategory: task.category,
            taskUseTimer: task.useTimer,
            minutesLate: 0,
            phrase,
            kind: 'due',
          });

          if (settings.soundEnabled) {
            playAlertSound(settings.soundStyle, settings.soundVolume);
          }
          if (settings.notificationsEnabled) {
            sendBrowserNotification(`حان موعد: ${task.title}`, phrase.text);
          }
          break;
        }

        // 3. Periodic automatic reminder if task stays late for another 15 minutes
        if (timing.status === 'late' && timing.minutesDelta >= 15) {
          const bucket = Math.floor(timing.minutesDelta / 15);
          const lateKey = `${todayKey}-late-${task.id}-${bucket}`;
          if (task.lastAlertKey === lateKey) continue;

          const cat = resolveCategoryForLate(
            timing.minutesDelta,
            settings.defaultTone
          );
          const phrase = drawUnseenPhrase(cat);
          setTasks((prev) =>
            prev.map((t) =>
              t.id === task.id ? { ...t, lastAlertKey: lateKey } : t
            )
          );
          // Only trigger popup automatically after the first 15m bucket if app is actively running
          if (nowMs - initialMountTimeRef.current >= 10_000) {
            setActiveAlert({
              taskId: task.id,
              taskTitle: task.title,
              taskCategory: task.category,
              taskUseTimer: task.useTimer,
              minutesLate: timing.minutesDelta,
              phrase,
              kind: 'late',
            });
            if (settings.soundEnabled) {
              playAlertSound(settings.soundStyle, settings.soundVolume);
            }
            if (settings.notificationsEnabled) {
              sendBrowserNotification(`متأخر: ${task.title}`, phrase.text);
            }
            break;
          }
        }
      }
    }
  }, [now, tasks, settings, drawUnseenPhrase]);

  const totalFocusMinutes = useMemo(
    () => sessions.reduce((sum, s) => sum + s.durationMinutes, 0),
    [sessions]
  );

  // Task actions
  const handleSaveTask = (data: {
    title: string;
    scheduledTime: string;
    durationMinutes: number;
    category: TaskCategory;
    priority: TaskPriority;
    useTimer: boolean;
  }) => {
    if (editingTask) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === editingTask.id
            ? {
                ...t,
                ...data,
                snoozedUntil: undefined,
                lastAlertKey: undefined,
              }
            : t
        )
      );
      setEditingTask(null);
    } else {
      const next: Task = {
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: data.title,
        scheduledTime: data.scheduledTime,
        durationMinutes: data.durationMinutes,
        category: data.category,
        priority: data.priority,
        useTimer: data.useTimer,
        completed: false,
        snoozeCount: 0,
      };
      setTasks((prev) => [...prev, next]);
    }
  };

  const handleQuickAdd = (
    title: string,
    scheduledTime: string,
    category: TaskCategory,
    useTimer: boolean,
    priority: TaskPriority
  ) => {
    const next: Task = {
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      scheduledTime,
      durationMinutes: 25,
      category,
      priority,
      useTimer,
      completed: false,
      snoozeCount: 0,
    };
    setTasks((prev) => [...prev, next]);
  };

  const handleToggleComplete = (taskId: string) => {
    setTasks((prev) => {
      const updated = prev.map((t) => {
        if (t.id !== taskId) return t;
        const nextDone = !t.completed;
        return {
          ...t,
          completed: nextDone,
          completedAt: nextDone ? new Date().toISOString() : undefined,
          snoozedUntil: nextDone ? undefined : t.snoozedUntil,
        };
      });

      const target = updated.find((t) => t.id === taskId);
      const allDone = updated.length > 0 && updated.every((t) => t.completed);

      if (target?.completed && allDone) {
        const nextStreak = recordAllDoneStreak();
        setStreakCount(nextStreak);
        if (settings.soundEnabled) {
          playAlertSound('celebrate', settings.soundVolume);
        }
        const phrase = drawUnseenPhrase('all_done');
        lastBannerKeyRef.current = 'all_done-all_done';
        setBannerPhrase(phrase);
        window.setTimeout(() => {
          setActiveAlert({
            taskTitle: '',
            minutesLate: 0,
            phrase,
            kind: 'all_done',
          });
        }, 120);
      } else if (target?.completed && settings.soundEnabled) {
        playAlertSound('check', settings.soundVolume);
      }

      return updated;
    });
  };

  const handleDeleteTask = (taskId: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    if (selectedTaskId === taskId) {
      setSelectedTaskId(null);
    }
  };

  const handleResetToday = () => {
    setTasks([]);
    setBannerPhrase(null);
    lastBannerKeyRef.current = 'calm';
  };

  const handleStartTaskTimer = (task: Task) => {
    setView('timer');
    if (runningTimer.isRunning) return;
    setSelectedTaskId(task.id);
    setAutoStartSignal((n) => n + 1);
  };

  // AlertModal actions
  const handleSnooze = (taskId: string, minutes: number) => {
    const snoozedUntil = Date.now() + minutes * 60_000;
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              snoozedUntil,
              snoozeCount: t.snoozeCount + 1,
            }
          : t
      )
    );
    setActiveAlert(null);
  };

  const handleAlertStartTimer = (taskId?: string) => {
    setActiveAlert(null);
    setView('timer');
    if (runningTimer.isRunning) return;
    if (taskId) {
      setSelectedTaskId(taskId);
    }
    setAutoStartSignal((n) => n + 1);
  };

  const handleAlertCompleteTask = (taskId?: string) => {
    setActiveAlert(null);
    if (taskId) {
      const target = tasks.find((t) => t.id === taskId);
      if (target && !target.completed) {
        handleToggleComplete(taskId);
      }
    }
  };

  // Focus timer callbacks
  const handleRotateFocusPhrase = useCallback(() => {
    setFocusPhrase(drawUnseenPhrase('during_focus'));
  }, [drawUnseenPhrase]);

  const handleSessionComplete = useCallback(
    (payload: {
      taskId?: string;
      taskTitle?: string;
      mode: TimerMode;
      durationMinutes: number;
      finishedInBackground?: boolean;
    }) => {
      const entry: FocusSession = {
        id: `session-${Date.now()}`,
        taskId: payload.taskId,
        taskTitle: payload.taskTitle,
        mode: payload.mode,
        durationMinutes: payload.durationMinutes,
        completedAt: new Date().toISOString(),
      };
      setSessions((prev) => [entry, ...prev]);

      // Automatically mark linked task completed when focus session finishes (even if finished while browser was reloaded/closed!)
      let triggeredAllDone = false;
      if (payload.taskId) {
        setTasks((prev) => {
          const target = prev.find((t) => t.id === payload.taskId);
          if (!target || target.completed) return prev;
          const updated = prev.map((t) =>
            t.id === payload.taskId
              ? {
                  ...t,
                  completed: true,
                  completedAt: new Date().toISOString(),
                  snoozedUntil: undefined,
                }
              : t
          );
          if (updated.length > 0 && updated.every((t) => t.completed)) {
            triggeredAllDone = true;
            const nextStreak = recordAllDoneStreak();
            setStreakCount(nextStreak);
          }
          return updated;
        });
      }

      if (settings.soundEnabled) {
        playAlertSound(
          triggeredAllDone ? 'celebrate' : 'tick_done',
          settings.soundVolume
        );
      }
      const phrase = drawUnseenPhrase('all_done');
      if (settings.notificationsEnabled) {
        sendBrowserNotification(
          triggeredAllDone ? 'أتممت جميع مهام اليوم' : 'انتهت جلسة التركيز',
          phrase.text
        );
      }
      setActiveAlert({
        taskId: payload.taskId,
        taskTitle: payload.taskTitle || 'جلسة تركيز حرة',
        minutesLate: 0,
        phrase,
        kind: triggeredAllDone ? 'all_done' : 'focus_done',
      });
    },
    [
      settings.soundEnabled,
      settings.soundVolume,
      settings.notificationsEnabled,
      drawUnseenPhrase,
    ]
  );

  // Settings actions
  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleExportBackup = () => {
    const json = buildBackupJson({
      tasks,
      sessions,
      dailyLogs,
      settings,
    });
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inhad-backup-${getTodayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (
    rawJson: string
  ): { ok: boolean; message: string } => {
    const parsed = parseAndValidateBackup(rawJson);
    if (!parsed) {
      return {
        ok: false,
        message: 'الملف غير صالح أو ليس نسخة احتياطية من تطبيق انهض.',
      };
    }

    setTasks(parsed.tasks);
    saveTasks(parsed.tasks);

    setSessions(parsed.sessions);
    saveSessions(parsed.sessions);

    setDailyLogs(parsed.dailyLogs);
    saveDailyLogs(parsed.dailyLogs);

    setSettings(parsed.settings);
    saveSettings(parsed.settings);

    setStreakCount(parsed.streak.count);
    applyStreakSnapshot(parsed.streak);

    seenIdsRef.current = parsed.seenPhraseIds;
    saveSeenPhraseIds(parsed.seenPhraseIds);

    return {
      ok: true,
      message: `تمت الاستعادة بنجاح (${parsed.tasks.length} مهمة).`,
    };
  };

  const handleResetAllData = () => {
    clearAllStoredData();
    activeDateKeyRef.current = getTodayKey();
    setTasks([]);
    setSessions([]);
    setDailyLogs({});
    setStreakCount(0);
    setSelectedTaskId(null);
    setBannerPhrase(null);
    setFocusPhrase(null);
    lastBannerKeyRef.current = '';
    seenIdsRef.current = [];
  };

  return (
    <div className="min-h-screen bg-[#F5F6F8] text-slate-900 dark:bg-[#0B1120] dark:text-slate-100">
      {/* Simple 3-zone top navigation bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-[#0B1120]/95">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => setView('today')}
            className="font-display whitespace-nowrap shrink-0 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50"
          >
            انهض
          </button>

          {/* Zone 2: 3 concise nav links */}
          <nav
            className="hidden items-center gap-8 md:flex"
            aria-label="التنقل الرئيسي"
          >
            {NAV_ITEMS.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`whitespace-nowrap shrink-0 border-b-2 py-5 text-sm font-semibold transition-colors ${
                    active
                      ? 'border-amber-600 text-slate-900 dark:text-slate-50'
                      : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary action */}
          <button
            type="button"
            onClick={() => {
              setEditingTask(null);
              setIsTaskModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-amber-600 dark:hover:bg-amber-500 sm:text-sm"
          >
            <Plus className="h-4 w-4" />
            <span>مهمة جديدة</span>
          </button>
        </div>
      </header>

      {/* Compact live running timer bar when browsing other tabs */}
      {runningTimer.isRunning && view !== 'timer' && (
        <div className="border-b border-amber-200 bg-amber-50/90 dark:border-amber-900/60 dark:bg-amber-950/50">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
            <button
              type="button"
              onClick={() => setView('timer')}
              className="flex min-w-0 flex-1 items-center justify-between gap-3 text-right"
            >
              <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-200">
                <Timer className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {runningTimer.phase === 'break'
                    ? 'استراحة جارية'
                    : runningTimer.taskTitle || 'جلسة تركيز جارية'}
                </span>
              </span>
              <span className="font-mono-num shrink-0 text-sm font-bold text-amber-800 dark:text-amber-300">
                {runningTimer.displayText}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Main container */}
      <main className="mx-auto max-w-4xl px-4 pb-24 pt-7 sm:px-6 md:pb-14 md:pt-10">
        {view === 'today' && (
          <TodayView
            now={now}
            tasks={tasks}
            bannerPhrase={bannerPhrase}
            bannerTone={bannerState.tone}
            bannerLabel={bannerState.label}
            streakCount={streakCount}
            onQuickAdd={handleQuickAdd}
            onOpenNewModal={() => {
              setEditingTask(null);
              setIsTaskModalOpen(true);
            }}
            onEditTask={(task) => {
              setEditingTask(task);
              setIsTaskModalOpen(true);
            }}
            onToggleComplete={handleToggleComplete}
            onDeleteTask={handleDeleteTask}
            onStartTaskTimer={handleStartTaskTimer}
            onResetToday={handleResetToday}
          />
        )}

        {/* Keep TimerView mounted so an active session never stops when switching tabs */}
        <div className={view === 'timer' ? 'block' : 'hidden'}>
          <TimerView
            tasks={tasks}
            selectedTaskId={selectedTaskId}
            onSelectTask={setSelectedTaskId}
            focusPhrase={focusPhrase}
            onRotateFocusPhrase={handleRotateFocusPhrase}
            sessions={sessions}
            autoStartSignal={autoStartSignal}
            onTimerStatusChange={setRunningTimer}
            onSessionComplete={handleSessionComplete}
          />
        </div>

        {view === 'history' && (
          <WeeklyLogView
            dailyLogs={dailyLogs}
            sessions={sessions}
            streakCount={streakCount}
          />
        )}

        {view === 'settings' && (
          <SettingsView
            settings={settings}
            streakCount={streakCount}
            totalFocusMinutes={totalFocusMinutes}
            onUpdateSettings={handleUpdateSettings}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onDownloadOfflineFile={onDownloadOfflineFile}
            onResetAllData={handleResetAllData}
          />
        )}
      </main>

      {/* Compact mobile bottom navigation */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-[#0B1120]/95 md:hidden"
        aria-label="تنقل الجوال"
      >
        <div className="grid h-14 grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-4.5 w-4.5" />
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <TaskModal
        isOpen={isTaskModalOpen}
        editingTask={editingTask}
        onClose={() => {
          setIsTaskModalOpen(false);
          setEditingTask(null);
        }}
        onSave={handleSaveTask}
      />

      <AlertModal
        alert={activeAlert}
        onClose={() => setActiveAlert(null)}
        onStartTimer={handleAlertStartTimer}
        onCompleteTask={handleAlertCompleteTask}
        onSnooze={handleSnooze}
      />

      <OfflineIndicator />
    </div>
  );
}
