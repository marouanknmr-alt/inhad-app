import { useMemo } from 'react';
import { DailyLog, FocusSession } from '../types';
import { getTodayKey } from '../utils/storage';

interface WeeklyLogViewProps {
  dailyLogs: Record<string, DailyLog>;
  sessions: FocusSession[];
  streakCount: number;
}

interface DayEntry {
  dateKey: string;
  dayName: string;
  shortDate: string;
  isToday: boolean;
  completedTasks: number;
  totalTasks: number;
  focusMinutes: number;
  completionRate: number;
}

function getLast7Days(): Date[] {
  const days: Date[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    days.push(d);
  }
  return days;
}

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function WeeklyLogView({
  dailyLogs,
  sessions,
  streakCount,
}: WeeklyLogViewProps) {
  const todayKey = getTodayKey();

  const weekEntries: DayEntry[] = useMemo(() => {
    const dayFormatter = new Intl.DateTimeFormat('ar-EG', { weekday: 'long' });
    const shortFormatter = new Intl.DateTimeFormat('ar-EG', {
      day: 'numeric',
      month: 'numeric',
    });

    const sessionMinutesByDate: Record<string, number> = {};
    for (const s of sessions) {
      const datePart = toDateKey(new Date(s.completedAt));
      sessionMinutesByDate[datePart] =
        (sessionMinutesByDate[datePart] || 0) + s.durationMinutes;
    }

    return getLast7Days().map((d) => {
      const dateKey = toDateKey(d);
      const log = dailyLogs[dateKey];
      const completedTasks = log?.completedTasks ?? 0;
      const totalTasks = log?.totalTasks ?? 0;
      const focusMinutes = Math.max(
        log?.focusMinutes ?? 0,
        sessionMinutesByDate[dateKey] ?? 0
      );
      const completionRate =
        totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

      return {
        dateKey,
        dayName: dayFormatter.format(d),
        shortDate: shortFormatter.format(d),
        isToday: dateKey === todayKey,
        completedTasks,
        totalTasks,
        focusMinutes,
        completionRate,
      };
    });
  }, [dailyLogs, sessions, todayKey]);

  const totals = useMemo(() => {
    let completedTasks = 0;
    let focusMinutes = 0;
    let perfectDays = 0;
    for (const entry of weekEntries) {
      completedTasks += entry.completedTasks;
      focusMinutes += entry.focusMinutes;
      if (entry.totalTasks > 0 && entry.completedTasks >= entry.totalTasks) {
        perfectDays++;
      }
    }
    return { completedTasks, focusMinutes, perfectDays };
  }, [weekEntries]);

  const maxFocus = useMemo(
    () => Math.max(30, ...weekEntries.map((e) => e.focusMinutes)),
    [weekEntries]
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl">
          السجل الأسبوعي
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          ملخص آخر 7 أيام من المهام المنجزة ودقائق التركيز.
        </p>
      </div>

      {/* Summary metrics strip */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-4 border-y border-slate-200 py-5 dark:border-slate-800 sm:grid-cols-4">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            مهام مكتملة
          </p>
          <p className="font-mono-num mt-1 text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {totals.completedTasks}
          </p>
        </div>

        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            دقائق التركيز
          </p>
          <p className="font-mono-num mt-1 text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {totals.focusMinutes} د
          </p>
        </div>

        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            أيام الإنجاز الكامل
          </p>
          <p className="font-mono-num mt-1 text-2xl font-semibold text-emerald-700 dark:text-emerald-400">
            {totals.perfectDays} / 7
          </p>
        </div>

        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            سلسلة الالتزام
          </p>
          <p className="font-mono-num mt-1 text-2xl font-semibold text-amber-700 dark:text-amber-400">
            {streakCount} يوم
          </p>
        </div>
      </div>

      {/* Clean 7-day completion & focus bar chart */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            نسبة إنجاز المهام ودقائق التركيز
          </h2>
          <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" />
              <span>إنجاز المهام</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
              <span>دقائق التركيز</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2 sm:gap-4">
          {weekEntries.map((entry) => {
            const taskBarHeight =
              entry.totalTasks > 0 ? Math.max(6, entry.completionRate) : 0;
            const focusBarHeight =
              entry.focusMinutes > 0
                ? Math.max(6, Math.round((entry.focusMinutes / maxFocus) * 100))
                : 0;

            return (
              <div
                key={entry.dateKey}
                className="flex flex-col items-center gap-2"
              >
                <div className="flex h-36 w-full items-end justify-center gap-1.5 rounded-lg bg-slate-50 px-1.5 pb-1.5 pt-3 dark:bg-slate-800/40 sm:h-40 sm:gap-2">
                  <div
                    title={`إنجاز المهام: ${entry.completionRate}%`}
                    className="w-2.5 rounded-t bg-emerald-600 transition-all duration-300 sm:w-3.5"
                    style={{ height: `${taskBarHeight}%` }}
                  />
                  <div
                    title={`التركيز: ${entry.focusMinutes} دقيقة`}
                    className="w-2.5 rounded-t bg-amber-500 transition-all duration-300 sm:w-3.5"
                    style={{ height: `${focusBarHeight}%` }}
                  />
                </div>
                <div className="text-center">
                  <p
                    className={`text-[11px] font-semibold sm:text-xs ${
                      entry.isToday
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {entry.isToday ? 'اليوم' : entry.dayName.replace('ال', '')}
                  </p>
                  <p className="font-mono-num text-[10px] text-slate-400 dark:text-slate-500">
                    {entry.shortDate}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Hairline 7-day detailed breakdown */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          تفاصيل الأيام
        </h2>
        <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {[...weekEntries].reverse().map((entry) => {
            const hasActivity = entry.totalTasks > 0 || entry.focusMinutes > 0;
            const isPerfect =
              entry.totalTasks > 0 && entry.completedTasks >= entry.totalTasks;
            const statusText = !hasActivity
              ? 'لا يوجد سجل'
              : isPerfect
              ? 'إنجاز كامل'
              : entry.completedTasks > 0
              ? 'إنجاز جزئي'
              : 'لم تبدأ بعد';

            const statusClass = isPerfect
              ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
              : entry.completedTasks > 0
              ? 'text-amber-700 dark:text-amber-400'
              : 'text-slate-400 dark:text-slate-500';

            return (
              <li
                key={entry.dateKey}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-sm"
              >
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {entry.isToday ? `اليوم (${entry.dayName})` : entry.dayName}
                  </span>
                  <span className="text-xs text-slate-400 font-mono-num">
                    {entry.shortDate}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <span className="text-slate-600 dark:text-slate-300">
                    المهام:{' '}
                    <strong className="font-mono-num">
                      {entry.completedTasks}/{entry.totalTasks}
                    </strong>
                  </span>
                  <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-slate-600 dark:text-slate-300">
                    التركيز:{' '}
                    <strong className="font-mono-num">{entry.focusMinutes} د</strong>
                  </span>
                  <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                    ·
                  </span>
                  <span className={statusClass}>{statusText}</span>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
