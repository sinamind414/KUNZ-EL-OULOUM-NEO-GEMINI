import { useRef, useState } from 'react';
import { Download, PlusSquare, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useModalEscape } from '../hooks/useModalEscape';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const iosGuideRef = useRef<HTMLDivElement>(null);
  useModalEscape(showIOSGuide, () => setShowIOSGuide(false), iosGuideRef);

  if (isInstalled || (!isInstallable && !isIOS)) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void promptInstall();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        data-testid="header-install-pwa"
        onClick={handleClick}
        title="تثبيت تطبيق كوتش سينا على جهازك للعمل بدون إنترنت"
        aria-label="تثبيت تطبيق كوتش سينا"
        className="inline-flex h-7.5 w-7.5 shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-teal-600/35 bg-teal-50 text-xs font-extrabold text-teal-800 transition-colors hover:bg-teal-100 sm:h-9 sm:w-auto sm:px-2.5 dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25"
      >
        <Download className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
        <span className="hidden lg:inline">تثبيت التطبيق</span>
      </button>

      {showIOSGuide && (
        <div
          ref={iosGuideRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-pwa-guide-title"
          dir="rtl"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-5 text-right shadow-2xl dark:border-slate-700 dark:bg-slate-900"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2
                id="ios-pwa-guide-title"
                className="text-base font-extrabold text-stone-950 dark:text-white"
              >
                تثبيت كوتش سينا على iPhone / iPad
              </h2>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="إغلاق نافذة التثبيت"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="mb-4 text-xs leading-relaxed text-stone-600 dark:text-slate-300">
              أضف التطبيق إلى شاشتك الرئيسية لتشغيله بملء الشاشة ومراجعة الدروس والمنهجية حتى دون إنترنت:
            </p>

            <ol className="space-y-3 text-xs font-bold text-stone-800 dark:text-slate-100">
              <li className="flex items-center gap-2.5 rounded-xl bg-stone-50 p-2.5 dark:bg-slate-800/70">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-600/15 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                  <Share className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>1. اضغط على زر «مشاركة» (Share) في شريط Safari السفلي.</span>
              </li>
              <li className="flex items-center gap-2.5 rounded-xl bg-stone-50 p-2.5 dark:bg-slate-800/70">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-600/15 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                  <PlusSquare className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>2. اختر «إضافة إلى الشاشة الرئيسية» ثم اضغط «إضافة».</span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 w-full cursor-pointer rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              فهمت
            </button>
          </div>
        </div>
      )}
    </>
  );
}
