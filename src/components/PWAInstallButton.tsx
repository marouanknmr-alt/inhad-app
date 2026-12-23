import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'default' | 'settings';
}

export function PWAInstallButton({ variant = 'default' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'settings') {
      return (
        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          مثبّت على جهازك
        </span>
      );
    }
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-amber-600 dark:hover:bg-amber-500"
      >
        <Download className="h-3.5 w-3.5" />
        <span>تثبيت التطبيق</span>
      </button>
    );
  }

  // Show iOS guide on iPhone/iPad OR a clean instructional button inside Settings for any browser
  if (isIOS || variant === 'settings') {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <Download className="h-3.5 w-3.5" />
          <span>طريقة التثبيت</span>
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
            onClick={() => setShowGuide(false)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-guide-title"
          >
            <div
              className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between">
                <h3
                  id="pwa-guide-title"
                  className="text-base font-bold text-slate-900 dark:text-slate-100"
                >
                  تثبيت «انهض» على جهازك
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="إغلاق"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {isIOS ? (
                <ol className="space-y-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  <li className="flex items-start gap-2">
                    <span className="font-mono-num font-bold text-amber-600">1.</span>
                    <span>
                      اضغط على زر المشاركة <Share className="inline h-4 w-4" /> في
                      شريط سفاري.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono-num font-bold text-amber-600">2.</span>
                    <span>اختر «إضافة إلى الشاشة الرئيسية».</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono-num font-bold text-amber-600">3.</span>
                    <span>اضغط «إضافة» وسيعمل التطبيق بشاشة كاملة ودون إنترنت.</span>
                  </li>
                </ol>
              ) : (
                <ol className="space-y-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  <li className="flex items-start gap-2">
                    <span className="font-mono-num font-bold text-amber-600">1.</span>
                    <span>افتح قائمة المتصفح (النقاط الثلاث أو أيقونة التثبيت في شريط العنوان).</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono-num font-bold text-amber-600">2.</span>
                    <span>اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».</span>
                  </li>
                </ol>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full rounded-lg bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-amber-600 dark:hover:bg-amber-500"
              >
                حسناً
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
