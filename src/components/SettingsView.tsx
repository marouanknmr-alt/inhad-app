import React, { useRef, useState } from 'react';
import {
  Bell,
  Download,
  Moon,
  Sun,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  AppSettings,
  MotivationTone,
  SOUND_STYLE_LABELS,
  SoundStyle,
  TONE_LABELS,
} from '../types';
import {
  canUseBrowserNotifications,
  playAlertSound,
  requestNotificationPermission,
} from '../utils/sound';
import { PWAInstallButton } from './PWAInstallButton';

const IS_STANDALONE_OFFLINE =
  import.meta.env.VITE_OFFLINE_SINGLEFILE === 'true' ||
  (typeof window !== 'undefined' && window.location.protocol === 'file:');

interface SettingsViewProps {
  settings: AppSettings;
  streakCount: number;
  totalFocusMinutes: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportBackup: () => void;
  onImportBackup: (rawJson: string) => { ok: boolean; message: string };
  onDownloadOfflineFile?: () => void;
  onResetAllData: () => void;
}

const TONE_DESCRIPTIONS: Record<MotivationTone, string> = {
  gentle: 'رسائل هادئة ومشجعة حتى مع التأخير.',
  balanced: 'تشجيع عند الموعد وحزم يتصاعد مع التأخير.',
  strict: 'كلام مباشر وقوي فور تأخرك لإيقاظك.',
};

const SOUND_STYLES: SoundStyle[] = [
  'bell',
  'morning',
  'radar',
  'classic',
  'wake',
  'urgent',
];

export function SettingsView({
  settings,
  streakCount,
  totalFocusMinutes,
  onUpdateSettings,
  onExportBackup,
  onImportBackup,
  onDownloadOfflineFile,
  onResetAllData,
}: SettingsViewProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [notifFeedback, setNotifFeedback] = useState('');
  const [offlineDownloaded, setOfflineDownloaded] = useState(false);
  const [backupFeedback, setBackupFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExportClick = () => {
    onExportBackup();
    setBackupFeedback({
      ok: true,
      text: 'تم تنزيل ملف النسخة الاحتياطية على جهازك.',
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const res = onImportBackup(content);
      setBackupFeedback({ ok: res.ok, text: res.message });
    };
    reader.onerror = () => {
      setBackupFeedback({
        ok: false,
        text: 'تعذّر قراءة الملف. تأكد من اختيار ملف نسخة احتياطية صحيح.',
      });
    };
    reader.readAsText(file);
  };

  const handleToggleNotifications = async () => {
    setNotifFeedback('');
    if (settings.notificationsEnabled) {
      onUpdateSettings({ notificationsEnabled: false });
      return;
    }
    if (!canUseBrowserNotifications()) {
      setNotifFeedback('المتصفح الحالي لا يدعم الإشعارات الخارجية.');
      return;
    }
    const granted = await requestNotificationPermission();
    if (granted) {
      onUpdateSettings({ notificationsEnabled: true });
      setNotifFeedback('تم تفعيل إشعارات المتصفح.');
    } else {
      setNotifFeedback('ستبقى التنبيهات تظهر تلقائياً داخل التطبيق.');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl">
          الإعدادات
        </h1>
      </div>

      {/* Compact stats row */}
      <div className="flex flex-wrap items-center gap-8 border-y border-slate-200 py-4 text-sm dark:border-slate-800">
        <div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            سلسلة الالتزام
          </span>
          <p className="font-mono-num mt-0.5 text-xl font-semibold text-slate-900 dark:text-slate-100">
            {streakCount} يوم
          </p>
        </div>
        <div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            إجمالي التركيز
          </span>
          <p className="font-mono-num mt-0.5 text-xl font-semibold text-slate-900 dark:text-slate-100">
            {totalFocusMinutes} د
          </p>
        </div>
      </div>

      {/* Tone intensity */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          شدّة الرسائل التلقائية عند التأخير
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {(['gentle', 'balanced', 'strict'] as MotivationTone[]).map((tone) => {
            const active = settings.defaultTone === tone;
            return (
              <button
                key={tone}
                type="button"
                onClick={() => onUpdateSettings({ defaultTone: tone })}
                className={`rounded-xl border p-4 text-right transition-colors ${
                  active
                    ? 'border-amber-600 bg-amber-50/70 dark:border-amber-500 dark:bg-amber-950/30'
                    : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/70'
                }`}
              >
                <p
                  className={`text-sm font-bold ${
                    active
                      ? 'text-amber-800 dark:text-amber-300'
                      : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {TONE_LABELS[tone]}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {TONE_DESCRIPTIONS[tone]}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Alert sounds picker */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            أصوات التنبيه
          </h2>
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({ soundEnabled: !settings.soundEnabled })
            }
            className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              settings.soundEnabled
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {settings.soundEnabled ? 'الصوت مفعّل' : 'الصوت مكتوم'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
          {SOUND_STYLES.map((style) => {
            const active = settings.soundStyle === style;
            const info = SOUND_STYLE_LABELS[style];
            return (
              <button
                key={style}
                type="button"
                onClick={() => {
                  onUpdateSettings({ soundStyle: style, soundEnabled: true });
                  playAlertSound(style, settings.soundVolume);
                }}
                className={`flex items-start justify-between gap-2 rounded-xl border p-3.5 text-right transition-colors ${
                  active
                    ? 'border-amber-600 bg-amber-50/70 dark:border-amber-500 dark:bg-amber-950/30'
                    : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/70'
                }`}
              >
                <div>
                  <p
                    className={`text-sm font-bold ${
                      active
                        ? 'text-amber-800 dark:text-amber-300'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {info.label}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {info.desc}
                  </p>
                </div>
                <Volume2
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    active
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-slate-400'
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* Volume slider + repeat toggle */}
        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
            <label
              htmlFor="sound-volume"
              className="text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              مستوى الصوت
            </label>
            <div className="flex items-center gap-3">
              <input
                id="sound-volume"
                type="range"
                min={20}
                max={100}
                step={5}
                value={Math.round(settings.soundVolume * 100)}
                onChange={(e) => {
                  const next = Number(e.target.value) / 100;
                  onUpdateSettings({ soundVolume: next });
                }}
                onMouseUp={() =>
                  playAlertSound(settings.soundStyle, settings.soundVolume)
                }
                onTouchEnd={() =>
                  playAlertSound(settings.soundStyle, settings.soundVolume)
                }
                className="w-32 accent-amber-600"
              />
              <span className="font-mono-num w-10 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">
                {Math.round(settings.soundVolume * 100)}%
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                تكرار الرنين حتى الاستجابة
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                يعيد تشغيل النغمة كل 5 ثوانٍ عند ظهور التنبيه حتى تضغط «ابدأ» أو «أنجزتها».
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ repeatAlertSound: !settings.repeatAlertSound })
              }
              className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                settings.repeatAlertSound
                  ? 'bg-amber-600 text-white hover:bg-amber-700'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              {settings.repeatAlertSound ? 'مفعّل' : 'متوقف'}
            </button>
          </div>
        </div>
      </section>

      {/* General Controls */}
      <section className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            المظهر
          </p>
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: 'light' })}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                settings.theme === 'light'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>فاتح</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: 'dark' })}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                settings.theme === 'dark'
                  ? 'bg-slate-900 text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>داكن</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="max-w-md">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              إشعارات المتصفح في الخلفية
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {notifFeedback ||
                'تصلك الرسالة خارج التطبيق طالما المتصفح أو التطبيق مفتوح في الخلفية، ولا تصل إذا أُغلق بالكامل.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleToggleNotifications}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              settings.notificationsEnabled
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            <Bell className="h-3.5 w-3.5" />
            <span>{settings.notificationsEnabled ? 'مفعّلة' : 'تفعيل'}</span>
          </button>
        </div>

        {!IS_STANDALONE_OFFLINE && (
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                تثبيت التطبيق على الجهاز
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                يعمل بشاشة كاملة ودون إنترنت على الهاتف والحاسوب.
              </p>
            </div>
            <PWAInstallButton variant="settings" />
          </div>
        )}
      </section>

      {/* Standalone offline single-file download (100% client-side Blob — never hits cookie/auth proxy) */}
      {!IS_STANDALONE_OFFLINE && onDownloadOfflineFile && (
        <section className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-5 dark:border-amber-900/60 dark:bg-amber-950/30 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              ملف واحد يعمل بدون إنترنت (لإرساله لأصدقائك)
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {offlineDownloaded
                ? 'تم تنزيل الملف الحقيقي بنجاح! افتحه من مدير الملفات أو كروم، أو أرسله مباشرة عبر واتساب أو تيليجرام.'
                : 'حمّل التطبيق كاملاً في ملف واحد خفيف (inhad-offline.html) وأرسله لأي شخص ليعمل مباشرةً بدون إنترنت وبدون موقع.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onDownloadOfflineFile();
              setOfflineDownloaded(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-amber-700"
          >
            <Download className="h-4 w-4" />
            <span>تحميل الملف (بدون نت)</span>
          </button>
        </section>
      )}

      {/* Backup & Restore */}
      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            النسخ الاحتياطي والاستعادة
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            احفظ نسخة خفيفة من مهامك وسجلك الأسبوعي واستعدها في أي وقت أو على هاتف جديد.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportClick}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-amber-600 dark:hover:bg-amber-500"
          >
            <Download className="h-3.5 w-3.5" />
            <span>تصدير نسخة احتياطية</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>استعادة نسخة</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {backupFeedback && (
          <p
            role="status"
            className={`text-xs font-semibold ${
              backupFeedback.ok
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {backupFeedback.text}
          </p>
        )}
      </section>

      {/* Reset data */}
      <section className="border-t border-slate-200 pt-6 dark:border-slate-800">
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-700 dark:border-slate-700 dark:text-slate-300 dark:hover:border-red-800 dark:hover:bg-red-950/40 dark:hover:text-red-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>إعادة ضبط البيانات</span>
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold text-red-700 dark:text-red-400">
              مسح جميع المهام والجلسات؟
            </span>
            <button
              type="button"
              onClick={() => {
                onResetAllData();
                setConfirmReset(false);
              }}
              className="whitespace-nowrap shrink-0 rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
            >
              تأكيد المسح
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="whitespace-nowrap shrink-0 rounded-lg border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              إلغاء
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
