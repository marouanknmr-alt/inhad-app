import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  ActiveTimerState,
  FocusSession,
  Phrase,
  Task,
  TimerMode,
} from '../types';
import { formatDurationSeconds } from '../utils/time';
import { loadActiveTimer, saveActiveTimer } from '../utils/storage';

interface TimerViewProps {
  tasks: Task[];
  selectedTaskId: string | null;
  onSelectTask: (taskId: string | null) => void;
  focusPhrase: Phrase | null;
  onRotateFocusPhrase: () => void;
  sessions: FocusSession[];
  autoStartSignal: number;
  onSessionComplete: (payload: {
    taskId?: string;
    taskTitle?: string;
    mode: TimerMode;
    durationMinutes: number;
    finishedInBackground?: boolean;
  }) => void;
}

interface ModeConfig {
  id: TimerMode;
  label: string;
  focusMinutes: number;
  breakMinutes: number;
}

const TIMER_MODES: ModeConfig[] = [
  { id: 'pomodoro', label: 'بومودورو 25/5', focusMinutes: 25, breakMinutes: 5 },
  { id: 'deep', label: 'تركيز 50/10', focusMinutes: 50, breakMinutes: 10 },
  { id: 'sprint', label: 'انطلاقة 10 د', focusMinutes: 10, breakMinutes: 2 },
  { id: 'custom', label: 'مخصص', focusMinutes: 30, breakMinutes: 5 },
  { id: 'stopwatch', label: 'ساعة إيقاف', focusMinutes: 0, breakMinutes: 0 },
];

const MODE_LABEL_MAP: Record<TimerMode, string> = {
  pomodoro: 'بومودورو',
  deep: 'تركيز عميق',
  sprint: 'انطلاقة سريعة',
  custom: 'مخصص',
  stopwatch: 'ساعة إيقاف',
};

function getPlannedDurationSeconds(
  targetMode: TimerMode,
  targetPhase: 'focus' | 'break',
  targetCustomMins: number
) {
  if (targetMode === 'stopwatch') return 0;
  const cfg = TIMER_MODES.find((m) => m.id === targetMode) || TIMER_MODES[0];
  if (targetMode === 'custom') {
    return (targetPhase === 'focus' ? targetCustomMins : 5) * 60;
  }
  return (targetPhase === 'focus' ? cfg.focusMinutes : cfg.breakMinutes) * 60;
}

export function TimerView({
  tasks,
  selectedTaskId,
  onSelectTask,
  focusPhrase,
  onRotateFocusPhrase,
  sessions,
  autoStartSignal,
  onSessionComplete,
}: TimerViewProps) {
  // Restore persisted timer once on initial mount (survives weak-phone browser reloads!)
  const initialSavedRef = useRef<ActiveTimerState | null>(loadActiveTimer());

  const [mode, setMode] = useState<TimerMode>(
    () => initialSavedRef.current?.mode ?? 'pomodoro'
  );
  const [phase, setPhase] = useState<'focus' | 'break'>(
    () => initialSavedRef.current?.phase ?? 'focus'
  );
  const [customMinutes, setCustomMinutes] = useState<number>(
    () => initialSavedRef.current?.customMinutes ?? 30
  );
  const [isRunning, setIsRunning] = useState<boolean>(() => {
    const saved = initialSavedRef.current;
    if (!saved || !saved.isRunning) return false;
    if (saved.mode === 'stopwatch') return saved.startedAtMs !== null;
    return saved.targetEndTimeMs !== null && saved.targetEndTimeMs > Date.now();
  });

  const [secondsLeft, setSecondsLeft] = useState<number>(() => {
    const saved = initialSavedRef.current;
    if (!saved || saved.mode === 'stopwatch') return 25 * 60;
    if (saved.isRunning && saved.targetEndTimeMs) {
      return Math.max(0, Math.ceil((saved.targetEndTimeMs - Date.now()) / 1000));
    }
    return saved.pausedSecondsLeft;
  });

  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() => {
    const saved = initialSavedRef.current;
    if (!saved || saved.mode !== 'stopwatch') return 0;
    if (saved.isRunning && saved.startedAtMs) {
      return Math.max(0, Math.floor((Date.now() - saved.startedAtMs) / 1000));
    }
    return saved.pausedElapsedSeconds;
  });

  const targetEndTimeRef = useRef<number | null>(
    initialSavedRef.current?.targetEndTimeMs ?? null
  );
  const startedAtRef = useRef<number | null>(
    initialSavedRef.current?.startedAtMs ?? null
  );
  const handledBgFinishRef = useRef<boolean>(false);
  const lastAutoStartRef = useRef<number>(autoStartSignal);
  const lastPhraseRotateRef = useRef<number>(0);

  const persistState = (next: ActiveTimerState) => {
    saveActiveTimer(next);
  };

  const linkedTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) || null,
    [tasks, selectedTaskId]
  );

  const pendingTasks = useMemo(
    () => tasks.filter((t) => !t.completed && t.useTimer !== false),
    [tasks]
  );

  // On mount: recover linked task & finalize if a countdown FINISHED while the phone closed the tab
  useEffect(() => {
    const saved = initialSavedRef.current;
    if (!saved || handledBgFinishRef.current) return;
    handledBgFinishRef.current = true;

    if (saved.linkedTaskId && !selectedTaskId) {
      onSelectTask(saved.linkedTaskId);
    }

    if (
      saved.isRunning &&
      saved.mode !== 'stopwatch' &&
      saved.targetEndTimeMs !== null &&
      saved.targetEndTimeMs <= Date.now()
    ) {
      const plannedSeconds = getPlannedDurationSeconds(
        saved.mode,
        saved.phase,
        saved.customMinutes
      );
      const minsCompleted = Math.max(1, Math.round(plannedSeconds / 60));
      const matchedTask = tasks.find((t) => t.id === saved.linkedTaskId);

      targetEndTimeRef.current = null;
      setIsRunning(false);

      if (saved.phase === 'focus') {
        const nextBreakSecs = getPlannedDurationSeconds(
          saved.mode,
          'break',
          saved.customMinutes
        );
        setPhase('break');
        setSecondsLeft(nextBreakSecs);
        saveActiveTimer({
          ...saved,
          phase: 'break',
          isRunning: false,
          targetEndTimeMs: null,
          pausedSecondsLeft: nextBreakSecs,
        });
        onSessionComplete({
          taskId: saved.linkedTaskId ?? undefined,
          taskTitle: matchedTask?.title,
          mode: saved.mode,
          durationMinutes: minsCompleted,
          finishedInBackground: true,
        });
      } else {
        const nextFocusSecs = getPlannedDurationSeconds(
          saved.mode,
          'focus',
          saved.customMinutes
        );
        setPhase('focus');
        setSecondsLeft(nextFocusSecs);
        saveActiveTimer(null);
      }
    } else if (saved.isRunning && saved.phase === 'focus') {
      onRotateFocusPhrase();
    }
    // Run only once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When user clicks "Start Task" from Today view or AlertModal
  useEffect(() => {
    if (autoStartSignal === lastAutoStartRef.current) return;
    lastAutoStartRef.current = autoStartSignal;

    const task = tasks.find((t) => t.id === selectedTaskId);
    let nextMode: TimerMode = 'pomodoro';
    let nextCustom = customMinutes;
    let nextSecs = 25 * 60;

    if (task && task.durationMinutes) {
      if (task.durationMinutes === 25) {
        nextMode = 'pomodoro';
        nextSecs = 25 * 60;
      } else if (task.durationMinutes === 50) {
        nextMode = 'deep';
        nextSecs = 50 * 60;
      } else if (task.durationMinutes === 10) {
        nextMode = 'sprint';
        nextSecs = 10 * 60;
      } else {
        nextMode = 'custom';
        nextCustom = task.durationMinutes;
        nextSecs = task.durationMinutes * 60;
      }
    }

    const targetEnd = Date.now() + nextSecs * 1000;
    targetEndTimeRef.current = targetEnd;
    startedAtRef.current = null;

    setMode(nextMode);
    setCustomMinutes(nextCustom);
    setPhase('focus');
    setElapsedSeconds(0);
    setSecondsLeft(nextSecs);
    setIsRunning(true);

    persistState({
      mode: nextMode,
      phase: 'focus',
      customMinutes: nextCustom,
      linkedTaskId: task?.id ?? null,
      isRunning: true,
      targetEndTimeMs: targetEnd,
      pausedSecondsLeft: nextSecs,
      startedAtMs: null,
      pausedElapsedSeconds: 0,
    });
    onRotateFocusPhrase();
  }, [autoStartSignal, selectedTaskId, tasks, customMinutes, onRotateFocusPhrase]);

  // Persist paused/idle edits when task link changes
  useEffect(() => {
    const saved = loadActiveTimer();
    if (!saved) return;
    if (saved.linkedTaskId !== selectedTaskId) {
      saveActiveTimer({ ...saved, linkedTaskId: selectedTaskId });
    }
  }, [selectedTaskId]);

  // Wall-clock accurate timer loop (also handles phone sleep / tab backgrounding cleanly!)
  useEffect(() => {
    if (!isRunning) return;

    const syncTick = () => {
      if (mode === 'stopwatch') {
        if (!startedAtRef.current) return;
        const nextElapsed = Math.max(
          0,
          Math.floor((Date.now() - startedAtRef.current) / 1000)
        );
        setElapsedSeconds(nextElapsed);
        if (nextElapsed - lastPhraseRotateRef.current >= 240) {
          lastPhraseRotateRef.current = nextElapsed;
          onRotateFocusPhrase();
        }
      } else {
        if (!targetEndTimeRef.current) return;
        const remaining = Math.ceil((targetEndTimeRef.current - Date.now()) / 1000);
        if (remaining <= 0) {
          targetEndTimeRef.current = null;
          setIsRunning(false);

          const plannedSeconds = getPlannedDurationSeconds(
            mode,
            phase,
            customMinutes
          );
          const minsCompleted = Math.max(1, Math.round(plannedSeconds / 60));

          if (phase === 'focus') {
            const nextBreakSecs = getPlannedDurationSeconds(
              mode,
              'break',
              customMinutes
            );
            setPhase('break');
            setSecondsLeft(nextBreakSecs);
            saveActiveTimer({
              mode,
              phase: 'break',
              customMinutes,
              linkedTaskId: linkedTask?.id ?? null,
              isRunning: false,
              targetEndTimeMs: null,
              pausedSecondsLeft: nextBreakSecs,
              startedAtMs: null,
              pausedElapsedSeconds: 0,
            });
            onSessionComplete({
              taskId: linkedTask?.id,
              taskTitle: linkedTask?.title,
              mode,
              durationMinutes: minsCompleted,
            });
          } else {
            const nextFocusSecs = getPlannedDurationSeconds(
              mode,
              'focus',
              customMinutes
            );
            setPhase('focus');
            setSecondsLeft(nextFocusSecs);
            saveActiveTimer(null);
            onRotateFocusPhrase();
          }
          return;
        }
        setSecondsLeft(remaining);
        if (phase === 'focus' && remaining > 0 && remaining % 240 === 0) {
          onRotateFocusPhrase();
        }
      }
    };

    syncTick();
    const interval = window.setInterval(syncTick, 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncTick();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [
    isRunning,
    mode,
    phase,
    customMinutes,
    linkedTask,
    onSessionComplete,
    onRotateFocusPhrase,
  ]);

  const startTimer = () => {
    if (mode === 'stopwatch') {
      const startBase = Date.now() - elapsedSeconds * 1000;
      startedAtRef.current = startBase;
      targetEndTimeRef.current = null;
      setIsRunning(true);
      persistState({
        mode,
        phase,
        customMinutes,
        linkedTaskId: selectedTaskId,
        isRunning: true,
        targetEndTimeMs: null,
        pausedSecondsLeft: 0,
        startedAtMs: startBase,
        pausedElapsedSeconds: elapsedSeconds,
      });
    } else {
      const secs =
        secondsLeft > 0
          ? secondsLeft
          : getPlannedDurationSeconds(mode, phase, customMinutes);
      const targetEnd = Date.now() + secs * 1000;
      targetEndTimeRef.current = targetEnd;
      startedAtRef.current = null;
      setSecondsLeft(secs);
      setIsRunning(true);
      persistState({
        mode,
        phase,
        customMinutes,
        linkedTaskId: selectedTaskId,
        isRunning: true,
        targetEndTimeMs: targetEnd,
        pausedSecondsLeft: secs,
        startedAtMs: null,
        pausedElapsedSeconds: 0,
      });
    }
    if (phase === 'focus' && !focusPhrase) {
      onRotateFocusPhrase();
    }
  };

  const pauseTimer = () => {
    if (mode === 'stopwatch') {
      const currentElapsed = startedAtRef.current
        ? Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000))
        : elapsedSeconds;
      startedAtRef.current = null;
      setElapsedSeconds(currentElapsed);
      setIsRunning(false);
      persistState({
        mode,
        phase,
        customMinutes,
        linkedTaskId: selectedTaskId,
        isRunning: false,
        targetEndTimeMs: null,
        pausedSecondsLeft: 0,
        startedAtMs: null,
        pausedElapsedSeconds: currentElapsed,
      });
    } else {
      const remaining = targetEndTimeRef.current
        ? Math.max(0, Math.ceil((targetEndTimeRef.current - Date.now()) / 1000))
        : secondsLeft;
      targetEndTimeRef.current = null;
      setSecondsLeft(remaining);
      setIsRunning(false);
      persistState({
        mode,
        phase,
        customMinutes,
        linkedTaskId: selectedTaskId,
        isRunning: false,
        targetEndTimeMs: null,
        pausedSecondsLeft: remaining,
        startedAtMs: null,
        pausedElapsedSeconds: 0,
      });
    }
  };

  const handleToggleRunning = () => {
    if (isRunning) pauseTimer();
    else startTimer();
  };

  const handleReset = () => {
    const freshSecs = getPlannedDurationSeconds(mode, phase, customMinutes);
    targetEndTimeRef.current = null;
    startedAtRef.current = null;
    setIsRunning(false);
    setElapsedSeconds(0);
    setSecondsLeft(freshSecs);
    lastPhraseRotateRef.current = 0;
    saveActiveTimer(null);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleToggleRunning();
      } else if (e.key === 'r' || e.key === 'R') {
        handleReset();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const handleModeChange = (nextMode: TimerMode) => {
    const freshSecs = getPlannedDurationSeconds(
      nextMode,
      'focus',
      customMinutes
    );
    targetEndTimeRef.current = null;
    startedAtRef.current = null;
    setIsRunning(false);
    setMode(nextMode);
    setPhase('focus');
    setElapsedSeconds(0);
    lastPhraseRotateRef.current = 0;
    setSecondsLeft(freshSecs);
    saveActiveTimer(null);
  };

  const handlePhaseChange = (nextPhase: 'focus' | 'break') => {
    const freshSecs = getPlannedDurationSeconds(mode, nextPhase, customMinutes);
    targetEndTimeRef.current = null;
    setIsRunning(false);
    setPhase(nextPhase);
    setSecondsLeft(freshSecs);
    saveActiveTimer(null);
  };

  const handleLogStopwatchSession = () => {
    const mins = Math.max(1, Math.round(elapsedSeconds / 60));
    startedAtRef.current = null;
    setIsRunning(false);
    setElapsedSeconds(0);
    saveActiveTimer(null);
    onSessionComplete({
      taskId: linkedTask?.id,
      taskTitle: linkedTask?.title,
      mode: 'stopwatch',
      durationMinutes: mins,
    });
  };

  const handleCustomMinutesChange = (val: number) => {
    const safe = Math.min(180, Math.max(1, Number(val) || 1));
    setCustomMinutes(safe);
    if (!isRunning && mode === 'custom' && phase === 'focus') {
      setSecondsLeft(safe * 60);
    }
  };

  const totalSecondsForRing = getPlannedDurationSeconds(
    mode,
    phase,
    customMinutes
  );
  const progress =
    mode === 'stopwatch'
      ? (elapsedSeconds % 3600) / 3600
      : totalSecondsForRing > 0
      ? Math.max(0, Math.min(1, 1 - secondsLeft / totalSecondsForRing))
      : 0;

  const radius = 122;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  const ringStrokeClass =
    phase === 'break'
      ? 'stroke-emerald-600 dark:stroke-emerald-500'
      : isRunning
      ? 'stroke-amber-600 dark:stroke-amber-500'
      : 'stroke-slate-900 dark:stroke-slate-100';

  return (
    <div className="space-y-7">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl">
          مؤقت التركيز
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          يُحفظ وقت المؤقت تلقائياً، حتى لو أُغلق المتصفح أو خرجت من التطبيق على هاتفك.
        </p>
      </div>

      {/* Mode selector */}
      <div className="flex flex-wrap items-center gap-2">
        <div
          className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800/80"
          role="tablist"
          aria-label="أنماط المؤقت"
        >
          {TIMER_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={mode === m.id}
              onClick={() => handleModeChange(m.id)}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                mode === m.id
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {mode === 'custom' && (
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={180}
              value={customMinutes}
              onChange={(e) => handleCustomMinutesChange(Number(e.target.value))}
              aria-label="عدد الدقائق"
              className="font-mono-num w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <span className="text-xs text-slate-500 dark:text-slate-400">
              دقيقة
            </span>
          </div>
        )}
      </div>

      {/* Main timer surface */}
      <section className="flex flex-col items-center rounded-xl border border-slate-200 bg-white px-6 py-9 dark:border-slate-800 dark:bg-slate-900 sm:py-11">
        {mode !== 'stopwatch' && (
          <div className="mb-6 flex items-center gap-5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => handlePhaseChange('focus')}
              className={`border-b-2 pb-1 transition-colors ${
                phase === 'focus'
                  ? 'border-amber-600 text-slate-900 dark:text-slate-100'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              تركيز
            </button>
            <button
              type="button"
              onClick={() => handlePhaseChange('break')}
              className={`border-b-2 pb-1 transition-colors ${
                phase === 'break'
                  ? 'border-emerald-600 text-slate-900 dark:text-slate-100'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              استراحة
            </button>
          </div>
        )}

        <div className="mb-6 w-full max-w-xs">
          <select
            value={selectedTaskId || ''}
            onChange={(e) => onSelectTask(e.target.value || null)}
            aria-label="ربط المؤقت بمهمة"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-center text-xs font-medium text-slate-700 focus:border-amber-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="">جلسة حرة</option>
            {pendingTasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </div>

        {/* Circular SVG progress ring */}
        <div className="relative flex h-68 w-68 items-center justify-center sm:h-72 sm:w-72">
          <svg
            className="h-full w-full -rotate-90"
            viewBox="0 0 280 280"
            aria-hidden="true"
          >
            <circle
              cx="140"
              cy="140"
              r={radius}
              fill="none"
              strokeWidth="6"
              className="stroke-slate-200 dark:stroke-slate-800"
            />
            <circle
              cx="140"
              cy="140"
              r={radius}
              fill="none"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className={`transition-all duration-300 ${ringStrokeClass}`}
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-mono-num text-5xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 sm:text-6xl">
              {formatDurationSeconds(
                mode === 'stopwatch' ? elapsedSeconds : secondsLeft
              )}
            </span>
            {linkedTask && (
              <span className="mt-2 max-w-[180px] truncate text-xs text-slate-500 dark:text-slate-400">
                {linkedTask.title}
              </span>
            )}
          </div>
        </div>

        {/* Controls */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleReset}
            aria-label="إعادة ضبط"
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-300 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleToggleRunning}
            className={`inline-flex h-11 min-w-[152px] items-center justify-center gap-2 whitespace-nowrap rounded-lg px-7 text-sm font-semibold text-white transition-colors ${
              isRunning
                ? 'bg-slate-800 hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600'
                : phase === 'break'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-amber-600 hover:bg-amber-700'
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="h-4 w-4" />
                <span>إيقاف مؤقت</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                <span>
                  {mode === 'stopwatch' && elapsedSeconds > 0
                    ? 'متابعة'
                    : 'ابدأ الآن'}
                </span>
              </>
            )}
          </button>

          {mode === 'stopwatch' && elapsedSeconds >= 60 && (
            <button
              type="button"
              onClick={handleLogStopwatchSession}
              className="inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-600 px-4 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50 dark:border-emerald-500 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>حفظ الجلسة</span>
            </button>
          )}
        </div>

        {/* Automatic focus phrase — shown ONLY while actively running in focus phase */}
        {isRunning && phase === 'focus' && focusPhrase && (
          <div className="mt-7 w-full max-w-xl border-t border-slate-200 pt-5 text-center dark:border-slate-800">
            <p className="font-display text-base font-bold leading-relaxed text-slate-800 dark:text-slate-100 sm:text-lg">
              {focusPhrase.text}
            </p>
          </div>
        )}
      </section>

      {/* Recent sessions */}
      {sessions.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-slate-700 dark:text-slate-300">
            الجلسات الأخيرة
          </h2>
          <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {sessions.slice(0, 5).map((s) => {
              const dt = new Date(s.completedAt);
              const timeStr = `${String(dt.getHours()).padStart(
                2,
                '0'
              )}:${String(dt.getMinutes()).padStart(2, '0')}`;
              return (
                <li
                  key={s.id}
                  className="flex items-center justify-between gap-4 px-5 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                      {s.taskTitle || 'جلسة تركيز حرة'}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {MODE_LABEL_MAP[s.mode]} ·{' '}
                      <span className="font-mono-num">{timeStr}</span>
                    </p>
                  </div>
                  <span className="font-mono-num shrink-0 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                    {s.durationMinutes} د
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
