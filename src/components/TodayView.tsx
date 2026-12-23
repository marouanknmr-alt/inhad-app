import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  Phrase,
  Task,
  TASK_CATEGORY_LABELS,
  TASK_PRIORITY_LABELS,
  TaskCategory,
  TaskPriority,
} from '../types';
import {
  formatArabicDate,
  formatClock,
  formatMinutesArabic,
  formatTimeUntilLabel,
  getTaskTimingState,
} from '../utils/time';
import { formatOffsetTime } from '../utils/storage';

type TaskFilter = 'all' | 'pending' | 'completed';
type TaskSort = 'time' | 'priority';

const PRIORITY_RANK: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

interface TodayViewProps {
  now: Date;
  tasks: Task[];
  bannerPhrase: Phrase | null;
  bannerTone: 'calm' | 'due' | 'late' | 'all_done';
  bannerLabel: string;
  streakCount: number;
  onQuickAdd: (
    title: string,
    scheduledTime: string,
    category: TaskCategory,
    useTimer: boolean,
    priority: TaskPriority
  ) => void;
  onOpenNewModal: () => void;
  onEditTask: (task: Task) => void;
  onToggleComplete: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  onStartTaskTimer: (task: Task) => void;
  onResetToday: () => void;
}

export function TodayView({
  now,
  tasks,
  bannerPhrase,
  bannerTone,
  bannerLabel,
  streakCount,
  onQuickAdd,
  onOpenNewModal,
  onEditTask,
  onToggleComplete,
  onDeleteTask,
  onStartTaskTimer,
  onResetToday,
}: TodayViewProps) {
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [sortBy, setSortBy] = useState<TaskSort>('time');
  const [quickTitle, setQuickTitle] = useState('');
  const [quickTime, setQuickTime] = useState(() => formatOffsetTime(15));
  const [quickCategory, setQuickCategory] = useState<TaskCategory>('study');
  const [quickPriority, setQuickPriority] = useState<TaskPriority>('medium');
  const [quickUseTimer, setQuickUseTimer] = useState(true);

  const sortedTasks = useMemo(() => {
    return [...tasks].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (sortBy === 'priority') {
        const rankDiff =
          PRIORITY_RANK[a.priority ?? 'medium'] -
          PRIORITY_RANK[b.priority ?? 'medium'];
        if (rankDiff !== 0) return rankDiff;
      }
      return a.scheduledTime.localeCompare(b.scheduledTime);
    });
  }, [tasks, sortBy]);

  const counts = useMemo(() => {
    let completed = 0;
    let late = 0;
    for (const t of tasks) {
      const state = getTaskTimingState(t, now);
      if (state.status === 'completed') {
        completed++;
      } else if (state.status === 'late') {
        late++;
      }
    }
    return {
      all: tasks.length,
      pending: tasks.length - completed,
      completed,
      late,
    };
  }, [tasks, now]);

  const filteredTasks = useMemo(() => {
    return sortedTasks.filter((t) => {
      if (filter === 'completed') return t.completed;
      if (filter === 'pending') return !t.completed;
      return true;
    });
  }, [sortedTasks, filter]);

  const completionPercent =
    tasks.length > 0 ? Math.round((counts.completed / tasks.length) * 100) : 0;

  const firstActionableTask = useMemo(() => {
    return (
      sortedTasks.find((t) => getTaskTimingState(t, now).status === 'late') ||
      sortedTasks.find((t) => getTaskTimingState(t, now).status === 'due') ||
      sortedTasks.find((t) => !t.completed)
    );
  }, [sortedTasks, now]);

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) {
      onOpenNewModal();
      return;
    }
    onQuickAdd(
      trimmed,
      quickTime || formatOffsetTime(15),
      quickCategory,
      quickUseTimer,
      quickPriority
    );
    setQuickTitle('');
    setQuickTime(formatOffsetTime(30));
  };

  const bannerSurfaceClass =
    bannerTone === 'late'
      ? 'border-red-200 bg-red-50/80 dark:border-red-900/60 dark:bg-red-950/35'
      : bannerTone === 'all_done'
      ? 'border-emerald-200 bg-emerald-50/80 dark:border-emerald-900/60 dark:bg-emerald-950/35'
      : 'border-amber-200 bg-amber-50/80 dark:border-amber-900/60 dark:bg-amber-950/35';

  const bannerLabelClass =
    bannerTone === 'late'
      ? 'text-red-700 dark:text-red-400'
      : bannerTone === 'all_done'
      ? 'text-emerald-700 dark:text-emerald-400'
      : 'text-amber-700 dark:text-amber-400';

  const actionableUsesTimer = firstActionableTask
    ? firstActionableTask.useTimer !== false
    : true;

  return (
    <div className="space-y-7">
      {/* Header row: Date + Live clock */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {formatArabicDate(now)}
          </p>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl">
            مهام اليوم
          </h1>
        </div>
        <span className="font-mono-num text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
          {formatClock(now)}
        </span>
      </div>

      {/* Automatic message banner */}
      {bannerPhrase && bannerTone !== 'calm' && (
        <section
          className={`rounded-xl border p-6 transition-colors sm:p-7 ${bannerSurfaceClass}`}
          aria-live="polite"
        >
          <p className={`text-xs font-semibold ${bannerLabelClass}`}>
            {bannerLabel}
          </p>
          <p className="mt-3 max-w-3xl font-display text-xl font-bold leading-relaxed text-slate-900 text-balance dark:text-slate-50 sm:text-2xl">
            {bannerPhrase.text}
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            {bannerTone === 'all_done' ? (
              <button
                type="button"
                onClick={onResetToday}
                className="whitespace-nowrap shrink-0 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
              >
                إفراغ المهام ليوم جديد
              </button>
            ) : (
              firstActionableTask && (
                <>
                  {actionableUsesTimer ? (
                    <button
                      type="button"
                      onClick={() => onStartTaskTimer(firstActionableTask)}
                      className={`inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition-colors ${
                        bannerTone === 'late'
                          ? 'bg-red-600 hover:bg-red-700'
                          : 'bg-amber-600 hover:bg-amber-700'
                      }`}
                    >
                      <Play className="h-4 w-4" />
                      <span>ابدأ الآن: {firstActionableTask.title}</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => onToggleComplete(firstActionableTask.id)}
                    className={`inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors ${
                      actionableUsesTimer
                        ? 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                        : bannerTone === 'late'
                        ? 'bg-red-600 text-white hover:bg-red-700'
                        : 'bg-amber-600 text-white hover:bg-amber-700'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {actionableUsesTimer
                        ? 'أنجزتها'
                        : `أنجزتها: ${firstActionableTask.title}`}
                    </span>
                  </button>
                </>
              )
            )}
          </div>
        </section>
      )}

      {/* Progress line */}
      <div className="space-y-2 border-y border-slate-200 py-4 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <span>
            أنجزت{' '}
            <strong className="font-mono-num text-slate-900 dark:text-slate-100">
              {counts.completed}
            </strong>{' '}
            من{' '}
            <strong className="font-mono-num text-slate-900 dark:text-slate-100">
              {counts.all}
            </strong>
            {counts.late > 0 && (
              <>
                {' '}
                ·{' '}
                <span className="font-semibold text-red-600 dark:text-red-400">
                  {counts.late} متأخرة
                </span>
              </>
            )}
          </span>
          <span className="tabular-nums">
            {streakCount > 0 ? `سلسلة الالتزام: ${streakCount} يوم · ` : ''}
            {completionPercent}%
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-emerald-600 transition-transform duration-300"
            style={{
              width: '100%',
              transform: `scaleX(${completionPercent / 100})`,
              transformOrigin: 'right',
            }}
          />
        </div>
      </div>

      {/* Quick add bar with timer/no-timer switch */}
      <form
        onSubmit={handleQuickSubmit}
        className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center"
      >
        <input
          type="text"
          value={quickTitle}
          onChange={(e) => setQuickTitle(e.target.value)}
          placeholder="أضف مهمة: مراجعة، دراسة، تمرين..."
          className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
        />
        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <select
            value={quickCategory}
            onChange={(e) => setQuickCategory(e.target.value as TaskCategory)}
            aria-label="تصنيف المهمة"
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {(Object.keys(TASK_CATEGORY_LABELS) as TaskCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {TASK_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
          <select
            value={quickPriority}
            onChange={(e) => setQuickPriority(e.target.value as TaskPriority)}
            aria-label="أولوية المهمة"
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {(Object.keys(TASK_PRIORITY_LABELS) as TaskPriority[]).map((p) => (
              <option key={p} value={p}>
                {TASK_PRIORITY_LABELS[p]}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setQuickUseTimer((v) => !v)}
            className={`whitespace-nowrap shrink-0 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
              quickUseTimer
                ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
            title="اختر إن كانت المهمة تحتاج مؤقتاً أو بدون مؤقت"
          >
            {quickUseTimer ? 'مع مؤقت' : 'بدون مؤقت'}
          </button>
          <input
            type="time"
            value={quickTime}
            onChange={(e) => setQuickTime(e.target.value)}
            aria-label="وقت المهمة"
            className="font-mono-num rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-amber-600 dark:hover:bg-amber-500"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة</span>
          </button>
        </div>
      </form>

      {/* Filter tabs + Task list */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800/80"
            role="tablist"
            aria-label="تصفية المهام"
          >
            {(
              [
                { id: 'all', label: 'الكل', count: counts.all },
                { id: 'pending', label: 'المتبقية', count: counts.pending },
                { id: 'completed', label: 'المكتملة', count: counts.completed },
              ] as { id: TaskFilter; label: string; count: number }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {tab.label} <span className="tabular-nums opacity-70">{tab.count}</span>
              </button>
            ))}
          </div>

          <div
            className="inline-flex items-center gap-1 text-xs"
            aria-label="ترتيب المهام"
          >
            <button
              type="button"
              onClick={() => setSortBy('time')}
              className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 font-medium transition-colors ${
                sortBy === 'time'
                  ? 'bg-slate-200/80 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              حسب الوقت
            </button>
            <button
              type="button"
              onClick={() => setSortBy('priority')}
              className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 font-medium transition-colors ${
                sortBy === 'priority'
                  ? 'bg-slate-200/80 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              حسب الأولوية
            </button>
          </div>
        </div>

        {filteredTasks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white/50 px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900/40">
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
              {filter === 'all'
                ? 'لا توجد مهام لليوم بعد. أضف نظامك الخاص حسب وقتك وسيبدأ التذكير في موعدها.'
                : filter === 'completed'
                ? 'لم تكمل أي مهمة بعد.'
                : 'أنهيت جميع المهام المتبقية.'}
            </p>
            {filter === 'all' && (
              <button
                type="button"
                onClick={onOpenNewModal}
                className="mt-4 whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-amber-600 dark:hover:bg-amber-500"
              >
                إضافة مهمة
              </button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {filteredTasks.map((task) => {
              const state = getTaskTimingState(task, now);
              const isLate = state.status === 'late';
              const isDue = state.status === 'due';
              const isSnoozed = state.status === 'snoozed';
              const taskUsesTimer = task.useTimer !== false;

              const statusText = task.completed
                ? 'مكتملة'
                : isLate
                ? `متأخرة ${formatMinutesArabic(state.minutesDelta)}`
                : isDue
                ? 'الآن'
                : isSnoozed
                ? `مؤجلة · ${formatTimeUntilLabel(Math.abs(state.minutesDelta))}`
                : formatTimeUntilLabel(Math.abs(state.minutesDelta));

              const statusTextClass = task.completed
                ? 'text-emerald-700 dark:text-emerald-400'
                : isLate
                ? 'text-red-700 dark:text-red-400 font-semibold'
                : isDue
                ? 'text-amber-700 dark:text-amber-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400';

              return (
                <li
                  key={task.id}
                  className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
                    <button
                      type="button"
                      onClick={() => onToggleComplete(task.id)}
                      aria-label={
                        task.completed ? 'إلغاء إكمال المهمة' : 'تحديد كمكتملة'
                      }
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors sm:mt-0 ${
                        task.completed
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : isLate
                          ? 'border-red-400 bg-white hover:border-red-600 dark:border-red-700 dark:bg-slate-950'
                          : 'border-slate-300 bg-white hover:border-slate-500 dark:border-slate-600 dark:bg-slate-950'
                      }`}
                    >
                      {task.completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-sm font-semibold sm:text-[0.95rem] ${
                          task.completed
                            ? 'text-slate-400 line-through dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {task.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono-num font-medium text-slate-700 dark:text-slate-300">
                          {task.scheduledTime}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            (task.priority ?? 'medium') === 'high'
                              ? 'font-semibold text-red-700 dark:text-red-400'
                              : (task.priority ?? 'medium') === 'low'
                              ? 'text-slate-400 dark:text-slate-500'
                              : 'text-slate-600 dark:text-slate-300'
                          }
                        >
                          {TASK_PRIORITY_LABELS[task.priority ?? 'medium']}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{TASK_CATEGORY_LABELS[task.category]}</span>
                        <span aria-hidden="true">·</span>
                        {taskUsesTimer ? (
                          <span className="tabular-nums">{task.durationMinutes} د</span>
                        ) : (
                          <span>بدون مؤقت</span>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className={statusTextClass}>{statusText}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 sm:shrink-0">
                    {!task.completed && (
                      taskUsesTimer ? (
                        <button
                          type="button"
                          onClick={() => onStartTaskTimer(task)}
                          className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                            isLate
                              ? 'bg-red-600 text-white hover:bg-red-700'
                              : isDue
                              ? 'bg-amber-600 text-white hover:bg-amber-700'
                              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          <Play className="h-3.5 w-3.5" />
                          <span>ابدأ</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onToggleComplete(task.id)}
                          className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                            isLate
                              ? 'bg-red-600 text-white hover:bg-red-700'
                              : isDue
                              ? 'bg-amber-600 text-white hover:bg-amber-700'
                              : 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>أنجزتها</span>
                        </button>
                      )
                    )}
                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      title="تعديل"
                      aria-label="تعديل المهمة"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      title="حذف"
                      aria-label="حذف المهمة"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
