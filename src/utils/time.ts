import { Task } from '../types';

export function getScheduledDateToday(hhmm: string, now: Date): Date {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  const d = new Date(now);
  d.setHours(Number.isFinite(h) ? h : 0, Number.isFinite(m) ? m : 0, 0, 0);
  return d;
}

export function getTaskTimingState(
  task: Task,
  now: Date
): {
  status: 'completed' | 'late' | 'due' | 'upcoming' | 'snoozed';
  minutesDelta: number; // positive when late, negative when remaining
} {
  if (task.completed) {
    return { status: 'completed', minutesDelta: 0 };
  }

  const nowMs = now.getTime();
  if (task.snoozedUntil && task.snoozedUntil > nowMs) {
    const minsLeft = Math.ceil((task.snoozedUntil - nowMs) / 60_000);
    return { status: 'snoozed', minutesDelta: -minsLeft };
  }

  const scheduled = getScheduledDateToday(task.scheduledTime, now);
  const diffMinutes = Math.floor((nowMs - scheduled.getTime()) / 60_000);

  if (diffMinutes >= 1) {
    return { status: 'late', minutesDelta: diffMinutes };
  }
  if (diffMinutes === 0) {
    return { status: 'due', minutesDelta: 0 };
  }
  return { status: 'upcoming', minutesDelta: diffMinutes };
}

export function formatClock(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  const s = String(date.getSeconds()).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export function formatArabicDate(date: Date): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(date);
  } catch {
    return date.toDateString();
  }
}

export function formatDurationSeconds(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(
      2,
      '0'
    )}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatMinutesArabic(mins: number): string {
  if (mins <= 0) return 'الآن';
  if (mins === 1) return 'دقيقة واحدة';
  if (mins === 2) return 'دقيقتين';
  if (mins <= 10) return `${mins} دقائق`;
  return `${mins} دقيقة`;
}

export function formatTimeUntilLabel(absMinutes: number): string {
  if (absMinutes < 60) {
    return `بعد ${formatMinutesArabic(absMinutes)}`;
  }
  const h = Math.floor(absMinutes / 60);
  const m = absMinutes % 60;
  const hPart = h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : `${h} ساعات`;
  if (m === 0) return `بعد ${hPart}`;
  return `بعد ${hPart} و${formatMinutesArabic(m)}`;
}
