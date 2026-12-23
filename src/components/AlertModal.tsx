import { useEffect } from 'react';
import {
  CheckCircle2,
  Clock,
  Flame,
  Play,
  X,
} from 'lucide-react';
import {
  ActiveAlert,
  TASK_CATEGORY_LABELS,
} from '../types';
import { formatMinutesArabic } from '../utils/time';

interface AlertModalProps {
  alert: ActiveAlert | null;
  onClose: () => void;
  onStartTimer: (taskId?: string) => void;
  onCompleteTask: (taskId?: string) => void;
  onSnooze: (taskId: string, minutes: number) => void;
}

export function AlertModal({
  alert,
  onClose,
  onStartTimer,
  onCompleteTask,
  onSnooze,
}: AlertModalProps) {
  useEffect(() => {
    if (!alert) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [alert, onClose]);

  if (!alert) return null;

  const isLate = alert.kind === 'late';
  const isAllDone = alert.kind === 'all_done';
  const isFocusDone = alert.kind === 'focus_done';
  const hasTimer = alert.taskUseTimer !== false;

  const heading = isAllDone
    ? 'أنهيت جميع مهامك اليوم'
    : isFocusDone
    ? 'انتهت جلسة التركيز'
    : isLate
    ? `تأخرت ${formatMinutesArabic(alert.minutesLate)}`
    : 'حان موعد المهمة الآن';

  const Icon = isAllDone || isFocusDone ? CheckCircle2 : isLate ? Flame : Clock;

  const toneHeaderClass =
    isAllDone || isFocusDone
      ? 'text-emerald-700 dark:text-emerald-400'
      : isLate
      ? 'text-red-700 dark:text-red-400'
      : 'text-amber-700 dark:text-amber-400';

  const iconBoxClass =
    isAllDone || isFocusDone
      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
      : isLate
      ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-400'
      : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400';

  const primaryBtnClass =
    isAllDone || isFocusDone
      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
      : isLate
      ? 'bg-red-600 hover:bg-red-700 text-white'
      : 'bg-amber-600 hover:bg-amber-700 text-white';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="alert-modal-heading"
    >
      <div
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${iconBoxClass}`}
            >
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <p className={`text-xs font-semibold ${toneHeaderClass}`}>
                {isAllDone
                  ? 'رسالة اليوم'
                  : isFocusDone
                  ? 'اكتملت الجلسة'
                  : isLate
                  ? 'تنبيه تأخير'
                  : 'تذكير تلقائي'}
              </p>
              <h2
                id="alert-modal-heading"
                className="text-xl font-bold text-slate-900 dark:text-slate-100"
              >
                {heading}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-5 border-y border-slate-200 py-6 dark:border-slate-800">
          <p className="font-display text-xl font-bold leading-relaxed text-slate-900 text-balance dark:text-slate-50 sm:text-2xl">
            {alert.phrase.text}
          </p>

          {!isAllDone && (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>المهمة:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {alert.taskTitle}
              </span>
              {alert.taskCategory && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{TASK_CATEGORY_LABELS[alert.taskCategory]}</span>
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3">
          {isAllDone ? (
            <button
              type="button"
              onClick={onClose}
              className={`w-full whitespace-nowrap rounded-lg px-6 py-3 text-sm font-semibold transition-colors ${primaryBtnClass}`}
            >
              إغلاق
            </button>
          ) : (
            <>
              <div className="flex flex-col gap-2 sm:flex-row">
                {(hasTimer || isFocusDone) ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onStartTimer(alert.taskId)}
                      className={`inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-5 py-3 text-sm font-semibold transition-colors ${primaryBtnClass}`}
                    >
                      <Play className="h-4 w-4" />
                      <span>
                        {isFocusDone ? 'جولة تركيز جديدة' : 'انهض وابدأ المؤقت الآن'}
                      </span>
                    </button>
                    {alert.taskId && !isFocusDone && (
                      <button
                        type="button"
                        onClick={() => onCompleteTask(alert.taskId)}
                        className="inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>أنجزتها</span>
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => onCompleteTask(alert.taskId)}
                    className={`inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-5 py-3 text-sm font-semibold transition-colors ${primaryBtnClass}`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>أنجزتها</span>
                  </button>
                )}
              </div>

              {alert.taskId && !isFocusDone && (
                <div className="flex items-center justify-center gap-2 pt-1">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    تأجيل:
                  </span>
                  <button
                    type="button"
                    onClick={() => onSnooze(alert.taskId!, 5)}
                    className="whitespace-nowrap shrink-0 rounded-md border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 tabular-nums transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    +5 د
                  </button>
                  <button
                    type="button"
                    onClick={() => onSnooze(alert.taskId!, 10)}
                    className="whitespace-nowrap shrink-0 rounded-md border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 tabular-nums transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    +10 د
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
