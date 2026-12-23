import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  Task,
  TASK_CATEGORY_LABELS,
  TASK_PRIORITY_LABELS,
  TaskCategory,
  TaskPriority,
} from '../types';
import { formatOffsetTime } from '../utils/storage';

interface TaskModalProps {
  isOpen: boolean;
  editingTask: Task | null;
  onClose: () => void;
  onSave: (data: {
    title: string;
    scheduledTime: string;
    durationMinutes: number;
    category: TaskCategory;
    priority: TaskPriority;
    useTimer: boolean;
  }) => void;
}

const CATEGORIES: TaskCategory[] = [
  'study',
  'review',
  'exercise',
  'reading',
  'work',
  'habit',
];

const PRIORITIES: TaskPriority[] = ['high', 'medium', 'low'];

const DURATION_PRESETS = [10, 15, 25, 45, 60];

export function TaskModal({
  isOpen,
  editingTask,
  onClose,
  onSave,
}: TaskModalProps) {
  const [title, setTitle] = useState('');
  const [scheduledTime, setScheduledTime] = useState('09:00');
  const [durationMinutes, setDurationMinutes] = useState(25);
  const [category, setCategory] = useState<TaskCategory>('study');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [useTimer, setUseTimer] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (editingTask) {
      setTitle(editingTask.title);
      setScheduledTime(editingTask.scheduledTime);
      setDurationMinutes(editingTask.durationMinutes);
      setCategory(editingTask.category);
      setPriority(editingTask.priority ?? 'medium');
      setUseTimer(editingTask.useTimer !== false);
    } else {
      setTitle('');
      setScheduledTime(formatOffsetTime(15));
      setDurationMinutes(25);
      setCategory('study');
      setPriority('medium');
      setUseTimer(true);
    }
  }, [isOpen, editingTask]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = title.trim();
    if (!cleaned) {
      setError('اكتب عنوان المهمة أولاً.');
      return;
    }
    const safeDuration = Math.min(240, Math.max(5, Number(durationMinutes) || 25));
    onSave({
      title: cleaned,
      scheduledTime: scheduledTime || formatOffsetTime(10),
      durationMinutes: safeDuration,
      category,
      priority,
      useTimer,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
    >
      <div
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
          <h2
            id="task-modal-title"
            className="text-lg font-bold text-slate-900 dark:text-slate-100"
          >
            {editingTask ? 'تعديل المهمة' : 'مهمة جديدة'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="task-title"
              className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-300"
            >
              عنوان المهمة
            </label>
            <input
              id="task-title"
              type="text"
              autoFocus
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError('');
              }}
              placeholder="مثال: مراجعة الفصل الثاني من الفيزياء"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
            {error && (
              <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                {error}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="task-time"
                className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-300"
              >
                وقت البدء
              </label>
              <input
                id="task-time"
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="font-mono-num w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-amber-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <span className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-300">
                طريقة التنفيذ
              </span>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setUseTimer(true)}
                  className={`whitespace-nowrap rounded-md py-2 text-xs font-semibold transition-colors ${
                    useTimer
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  مع مؤقت
                </button>
                <button
                  type="button"
                  onClick={() => setUseTimer(false)}
                  className={`whitespace-nowrap rounded-md py-2 text-xs font-semibold transition-colors ${
                    !useTimer
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  بدون مؤقت
                </button>
              </div>
            </div>
          </div>

          {!useTimer ? (
            <p className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
              مناسبة إذا كنت تستخدم هاتفك للدراسة أو الحفظ؛ عند الانتهاء اضغط «أنجزتها» مباشرة دون الحاجة لتشغيل مؤقت.
            </p>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-4">
                <label
                  htmlFor="task-duration"
                  className="text-sm font-semibold text-slate-700 dark:text-slate-300"
                >
                  المدة (بالدقائق)
                </label>
                <input
                  id="task-duration"
                  type="number"
                  min={5}
                  max={240}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="font-mono-num w-24 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-amber-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                {DURATION_PRESETS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDurationMinutes(mins)}
                    className={`whitespace-nowrap shrink-0 rounded-md border px-3 py-1.5 text-xs font-medium tabular-nums transition-colors ${
                      durationMinutes === mins
                        ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    {mins} د
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <span className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-300">
              الأولوية
            </span>
            <div className="grid grid-cols-3 gap-2">
              {PRIORITIES.map((p) => {
                const active = priority === p;
                const activeClass =
                  p === 'high'
                    ? 'border-red-600 bg-red-600 text-white'
                    : p === 'medium'
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-amber-600 dark:bg-amber-600'
                    : 'border-slate-500 bg-slate-600 text-white';
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`whitespace-nowrap shrink-0 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? activeClass
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {TASK_PRIORITY_LABELS[p]}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-300">
              النوع
            </span>
            <div className="grid grid-cols-3 gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`whitespace-nowrap shrink-0 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                    category === cat
                      ? 'border-amber-600 bg-amber-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {TASK_CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="whitespace-nowrap shrink-0 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-amber-600 dark:text-white dark:hover:bg-amber-500"
            >
              {editingTask ? 'حفظ التعديلات' : 'إضافة إلى جدول اليوم'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
