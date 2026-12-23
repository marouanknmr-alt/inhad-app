export type TaskCategory =
  | 'study'
  | 'review'
  | 'exercise'
  | 'reading'
  | 'work'
  | 'habit';

export type TaskPriority = 'high' | 'medium' | 'low';

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  high: 'أساسية',
  medium: 'مهمة',
  low: 'خفيفة',
};

export type MotivationTone = 'gentle' | 'balanced' | 'strict';

export type PhraseCategory =
  | 'on_time'
  | 'late_mild'
  | 'late_harsh'
  | 'during_focus'
  | 'all_done';

export type TimerMode =
  | 'pomodoro'
  | 'deep'
  | 'sprint'
  | 'custom'
  | 'stopwatch';

export type AppView = 'today' | 'timer' | 'history' | 'settings';

export interface Task {
  id: string;
  title: string;
  scheduledTime: string; // HH:MM (24h)
  durationMinutes: number;
  category: TaskCategory;
  priority?: TaskPriority; // default 'medium'
  useTimer?: boolean; // default true; false = no timer required
  completed: boolean;
  completedAt?: string;
  snoozedUntil?: number; // epoch ms
  snoozeCount: number;
  lastAlertKey?: string; // date + HH:MM or snooze epoch to avoid spamming
}

export interface Phrase {
  id: string;
  text: string;
  category: PhraseCategory;
  isCustom?: boolean;
}

export interface FocusSession {
  id: string;
  taskId?: string;
  taskTitle?: string;
  mode: TimerMode;
  durationMinutes: number;
  completedAt: string; // ISO
}

export interface DailyLog {
  date: string; // YYYY-MM-DD
  completedTasks: number;
  totalTasks: number;
  focusMinutes: number;
}

export interface ActiveTimerState {
  mode: TimerMode;
  phase: 'focus' | 'break';
  customMinutes: number;
  linkedTaskId: string | null;
  isRunning: boolean;
  targetEndTimeMs: number | null; // epoch ms when countdown completes
  pausedSecondsLeft: number; // remaining seconds when paused
  startedAtMs: number | null; // epoch ms baseline when stopwatch runs
  pausedElapsedSeconds: number; // elapsed seconds when stopwatch paused
}

export type SoundStyle =
  | 'bell'
  | 'morning'
  | 'radar'
  | 'classic'
  | 'wake'
  | 'urgent';

export interface AppSettings {
  theme: 'light' | 'dark';
  defaultTone: MotivationTone;
  soundEnabled: boolean;
  soundStyle: SoundStyle;
  soundVolume: number; // 0.2 to 1.0
  repeatAlertSound: boolean;
  notificationsEnabled: boolean;
}

export const SOUND_STYLE_LABELS: Record<SoundStyle, { label: string; desc: string }> = {
  bell: { label: 'جرس هادئ', desc: 'نغمة لطيفة ومريحة للتركيز.' },
  morning: { label: 'نغمة صباحية', desc: 'تصاعد دافئ يبدأ يومك بهدوء.' },
  radar: { label: 'نبض واضح', desc: 'إشارة سريعة وعصرية تلفت الانتباه.' },
  classic: { label: 'رنّة كلاسيكية', desc: 'صفارة ساعة رقمية تقليدية.' },
  wake: { label: 'منبّه إيقاظ', desc: 'نبض قوي ومتكرر لمقاومة الكسل.' },
  urgent: { label: 'إنذار حازم', desc: 'صوت حاد واضح يجعلك تنهض فوراً.' },
};

export interface ActiveAlert {
  taskId?: string;
  taskTitle: string;
  taskCategory?: TaskCategory;
  taskUseTimer?: boolean;
  minutesLate: number;
  phrase: Phrase;
  kind: 'due' | 'late' | 'all_done' | 'focus_done';
  isPreview?: boolean;
}

export const TASK_CATEGORY_LABELS: Record<TaskCategory, string> = {
  study: 'دراسة',
  review: 'مراجعة',
  exercise: 'تمرين',
  reading: 'قراءة',
  work: 'عمل',
  habit: 'عادة',
};

export const PHRASE_CATEGORY_LABELS: Record<PhraseCategory, string> = {
  on_time: 'عند الموعد',
  late_mild: 'تأخير بسيط',
  late_harsh: 'كلام صارم للنهوض',
  during_focus: 'أثناء التركيز',
  all_done: 'عند الإنجاز',
};

export const TONE_LABELS: Record<MotivationTone, string> = {
  gentle: 'مشجع ولطيف',
  balanced: 'متوازن وحازم',
  strict: 'صارم وقوي',
};
