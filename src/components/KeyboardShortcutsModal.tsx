// src/components/KeyboardShortcutsModal.tsx
// Lazy-loaded RTL Arabic Keyboard Shortcuts reference guide modal.

import { useRef } from 'react';
import { Keyboard, X } from 'lucide-react';
import { useModalEscape } from '../hooks/useModalEscape';
import {
  KEYBOARD_SHORTCUTS_CATALOG,
  type KeyboardShortcutItem,
} from '../lib/keyboardShortcuts';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SECTIONS: {
  id: KeyboardShortcutItem['category'];
  titleAr: string;
}[] = [
  { id: 'navigation', titleAr: 'التنقل السريع' },
  { id: 'tools', titleAr: 'الإعدادات والأدوات' },
  { id: 'focus', titleAr: 'أوضاع التركيز والراحة' },
];

export function KeyboardShortcutsModal({
  isOpen,
  onClose,
}: KeyboardShortcutsModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalEscape(isOpen, onClose, dialogRef);

  if (!isOpen) return null;

  return (
    <div
      ref={dialogRef}
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="keyboard-shortcuts-title"
      data-testid="keyboard-shortcuts-modal"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-stone-200 bg-white p-5 shadow-2xl sm:p-6 dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-stone-200/80 pb-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
              <Keyboard className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="keyboard-shortcuts-title"
                className="text-base font-black text-stone-900 dark:text-white"
              >
                اختصارات لوحة المفاتيح
              </h2>
              <p className="text-xs font-medium text-stone-500 dark:text-slate-400">
                تنقّل أسرع داخل كوتش سينا — تعمل حتى مع لوحة المفاتيح العربية
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-keyboard-shortcuts-modal"
            onClick={onClose}
            aria-label="إغلاق دليل الاختصارات"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4">
          {SECTIONS.map((section) => {
            const items = KEYBOARD_SHORTCUTS_CATALOG.filter(
              (item) => item.category === section.id,
            );
            return (
              <section key={section.id} aria-label={section.titleAr}>
                <h3 className="mb-2 text-[11px] font-extrabold tracking-wide text-teal-700 dark:text-teal-400">
                  {section.titleAr}
                </h3>
                <ul className="divide-y divide-stone-100 rounded-2xl border border-stone-200/80 bg-stone-50/70 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/60">
                  {items.map((item) => (
                    <li
                      key={item.action}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-stone-900 dark:text-slate-100">
                          {item.titleAr}
                        </p>
                        <p className="text-[11px] text-stone-500 dark:text-slate-400">
                          {item.descriptionAr}
                        </p>
                      </div>
                      <kbd
                        dir="ltr"
                        className="inline-flex min-w-[34px] shrink-0 items-center justify-center rounded-lg border border-stone-300 bg-white px-2 py-1 font-mono text-xs font-extrabold text-stone-800 shadow-[0_1px_0_0_rgba(0,0,0,0.08)] dark:border-slate-600 dark:bg-slate-800 dark:text-teal-300"
                      >
                        {item.keyLabel}
                      </kbd>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>

        <p className="mt-4 rounded-xl bg-stone-100/80 px-3 py-2 text-[11px] font-medium text-stone-600 dark:bg-slate-800/70 dark:text-slate-300">
          تتوقف الاختصارات تلقائياً عند الكتابة داخل حقول النص، بينما يعمل مفتاح{' '}
          <kbd dir="ltr" className="mx-0.5 rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-stone-800 dark:bg-slate-900 dark:text-teal-300">
            Esc
          </kbd>{' '}
          دائماً للإغلاق أو العودة خطوة للوراء.
        </p>
      </div>
    </div>
  );
}
