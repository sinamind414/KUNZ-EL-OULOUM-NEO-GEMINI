// src/components/InstructionsGuide.tsx
// Interactive Arabic methodology guide inside MethodologyDraftPanel explaining how to
// distinguish between Action Verbs (الأفعال الأدائية) and Scientific Resources (الموارد العلمية:
// المعطيات، السندات، القيود) with a live BAC SVT worked example and WCAG AAA high-contrast support.

import { useState } from 'react';
import { BookOpen, CheckCircle2, Compass, Layers, ShieldAlert, X, Zap } from 'lucide-react';

export type GuideSpotlightFilter = 'all' | 'verbs' | 'resources';

interface ActionVerbExample {
  verb: string;
  meaningAr: string;
}

const ACTION_VERB_EXAMPLES: readonly ActionVerbExample[] = [
  { verb: 'حلّل', meaningAr: 'قراءة منهجية للوثيقة (تعريف + تفكيك للمتغيرات + استنتاج جزئي).' },
  { verb: 'فسّر', meaningAr: 'الإجابة عن «لماذا؟» و«كيف؟» بربط النتائج بالأسباب والآليات العلمية.' },
  { verb: 'قارن', meaningAr: 'استخراج أوجه التشابه والاختلاف بين شرطين أو تجربتين ثم الخروج باستنتاج.' },
  { verb: 'استنتج', meaningAr: 'استخلاص معلومة علمية جديدة غير مذكورة صراحةً انطلاقاً من المعطيات.' },
  { verb: 'صادق / تحقّق', meaningAr: 'إثبات صحة الفرضية أو نفيها بدليل مادي مباشر من الوثيقة.' },
  { verb: 'لخّص / استدلّ', meaningAr: 'بناء مسعى علمي مترابط يجمع معطيات عدة أشكال لحل المشكل العلمي.' },
];

interface ResourceTypeExample {
  id: 'data' | 'subject' | 'constraint';
  titleAr: string;
  roleAr: string;
  cueAr: string;
}

const SCIENTIFIC_RESOURCES: readonly ResourceTypeExample[] = [
  {
    id: 'data',
    titleAr: 'المعطيات التجريبية والأرقام',
    roleAr: 'النتائج القابلة للقياس، النسب المئوية، التراكيز، وتغيّرات المنحنيات والجداول.',
    cueAr: 'مثال: انخفاض دمج اليوريدين المشع من 100% إلى 5% عند 8 µg/mL.',
  },
  {
    id: 'subject',
    titleAr: 'السندات والموضوع العلمي',
    roleAr: 'الوثائق (شكل 1، جدول 2)، الجزيئات المدروسة، والظاهرة البيولوجية المستهدفة.',
    cueAr: 'مثال: خلايا بكتيرية، المضاد الحيوي ريفاميسين، عملية الاستنساخ.',
  },
  {
    id: 'constraint',
    titleAr: 'القيود والشروط الحاسمة',
    roleAr: 'حدود الإجابة التي يفرضها المصحّح لتفادي الخروج عن المطلوب أو الحشو.',
    cueAr: 'مثال: «باستغلالك للشكل 1 فقط»، «دون ذكر مراحل الترجمة»، «مع التعليل».',
  },
];

export interface InstructionsGuideProps {
  onClose?: () => void;
  highContrast?: boolean;
}

export function InstructionsGuide({
  onClose,
  highContrast = false,
}: InstructionsGuideProps) {
  const [spotlight, setSpotlight] = useState<GuideSpotlightFilter>('all');

  const containerCls = highContrast
    ? 'border-2 border-black bg-white text-black dark:border-white dark:bg-black dark:text-white'
    : 'border border-teal-200/90 bg-teal-50/40 text-stone-900 dark:border-teal-500/35 dark:bg-slate-950/80 dark:text-slate-100';

  const cardCls = highContrast
    ? 'border-2 border-black bg-white text-black dark:border-white dark:bg-black dark:text-white'
    : 'border border-stone-200/90 bg-white text-stone-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100';

  const mutedTextCls = highContrast
    ? 'text-black dark:text-white'
    : 'text-stone-600 dark:text-slate-300';

  const isVerbHighlighted = spotlight === 'all' || spotlight === 'verbs';
  const isResourceHighlighted = spotlight === 'all' || spotlight === 'resources';

  const verbSpanCls = isVerbHighlighted
    ? highContrast
      ? 'rounded px-1.5 py-0.5 font-black underline decoration-2 underline-offset-4 bg-black text-white dark:bg-white dark:text-black'
      : 'rounded px-1.5 py-0.5 font-extrabold bg-rose-100 text-rose-950 underline decoration-rose-500 decoration-2 underline-offset-4 dark:bg-rose-500/25 dark:text-rose-100'
    : 'opacity-40';

  const dataSpanCls = isResourceHighlighted
    ? highContrast
      ? 'rounded px-1.5 py-0.5 font-extrabold border-2 border-black bg-white text-black dark:border-white dark:bg-black dark:text-white'
      : 'rounded px-1.5 py-0.5 font-bold bg-sky-100 text-sky-950 dark:bg-sky-500/25 dark:text-sky-100'
    : 'opacity-40';

  const subjectSpanCls = isResourceHighlighted
    ? highContrast
      ? 'rounded px-1.5 py-0.5 font-extrabold border border-dashed border-black bg-white text-black dark:border-white dark:bg-black dark:text-white'
      : 'rounded px-1.5 py-0.5 font-bold bg-amber-100 text-amber-950 dark:bg-amber-500/25 dark:text-amber-100'
    : 'opacity-40';

  const constraintSpanCls = isResourceHighlighted
    ? highContrast
      ? 'rounded px-1.5 py-0.5 font-extrabold underline decoration-dashed decoration-2 underline-offset-4'
      : 'rounded px-1.5 py-0.5 font-bold bg-emerald-100 text-emerald-950 dark:bg-emerald-500/25 dark:text-emerald-100'
    : 'opacity-40';

  return (
    <section
      data-testid="instructions-guide-panel"
      aria-label="دليل التعليمات للتمييز بين الأفعال الأدائية والموارد العلمية"
      className={`mt-3 rounded-xl p-3.5 transition-colors sm:p-4 ${containerCls}`}
    >
      {/* Header */}
      <div
        className={`flex flex-wrap items-start justify-between gap-2 pb-3 ${
          highContrast
            ? 'border-b-2 border-black dark:border-white'
            : 'border-b border-teal-200/75 dark:border-slate-800'
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <BookOpen
              className={`h-4 w-4 shrink-0 ${
                highContrast
                  ? 'text-black dark:text-white'
                  : 'text-teal-700 dark:text-teal-400'
              }`}
              aria-hidden="true"
            />
            <h3
              className={`font-extrabold ${
                highContrast ? 'text-base' : 'text-sm'
              }`}
            >
              دليل التعليمات: كيف تميّز بين الأفعال الأدائية والموارد العلمية؟
            </h3>
          </div>
          <p
            className={`mt-1 font-medium ${
              highContrast
                ? 'text-sm leading-[1.85] text-black dark:text-white'
                : 'text-xs leading-relaxed text-stone-600 dark:text-slate-300'
            }`}
          >
            الفعل الأدائي يحدّد <strong>نوع العمل المطلوب منك</strong>، بينما الموارد العلمية هي{' '}
            <strong>الأدلة والمعلومات التي تستغلّها لبناء إجابتك</strong>.
          </p>
        </div>

        {onClose && (
          <button
            type="button"
            data-testid="instructions-guide-close-btn"
            onClick={onClose}
            aria-label="إغلاق دليل التعليمات"
            className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
              highContrast
                ? 'border-2 border-black bg-white text-black hover:bg-black hover:text-white dark:border-white dark:bg-black dark:text-white dark:hover:bg-white dark:hover:text-black'
                : 'border border-stone-200 bg-white text-stone-600 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* 2-Column Core Distinction: الأفعال الأدائية vs الموارد العلمية */}
      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
        {/* Column 1: Action Verbs */}
        <div className={`rounded-xl p-3 ${cardCls}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Zap
                className={`h-4 w-4 shrink-0 ${
                  highContrast
                    ? 'text-black dark:text-white'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
                aria-hidden="true"
              />
              <h4
                className={`font-extrabold ${
                  highContrast
                    ? 'text-sm text-black dark:text-white'
                    : 'text-xs text-rose-950 dark:text-rose-200'
                }`}
              >
                1. الأفعال الأدائية (ماذا أفعل؟)
              </h4>
            </div>
            <span
              className={`text-[11px] font-bold ${mutedTextCls}`}
            >
              تُوضع في خانة «أفعال»
            </span>
          </div>

          <p
            className={`mt-1.5 font-medium ${
              highContrast
                ? 'text-sm leading-[1.85]'
                : 'text-xs leading-relaxed text-stone-600 dark:text-slate-300'
            }`}
          >
            تأتي غالباً في صيغة الأمر بداية التعليمة وتحدّد المنهجية التي يُنقّط عليها في البكالوريا:
          </p>

          <ul className="mt-2.5 space-y-2">
            {ACTION_VERB_EXAMPLES.map((item) => (
              <li
                key={item.verb}
                className={`flex items-start gap-2 ${
                  highContrast ? 'text-sm leading-[1.8]' : 'text-xs leading-relaxed'
                }`}
              >
                <CheckCircle2
                  className={`mt-1 h-3.5 w-3.5 shrink-0 ${
                    highContrast
                      ? 'text-black dark:text-white'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                  aria-hidden="true"
                />
                <span>
                  <strong className="font-extrabold">{item.verb}:</strong>{' '}
                  <span className={mutedTextCls}>{item.meaningAr}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Column 2: Scientific Resources */}
        <div className={`rounded-xl p-3 ${cardCls}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Layers
                className={`h-4 w-4 shrink-0 ${
                  highContrast
                    ? 'text-black dark:text-white'
                    : 'text-sky-700 dark:text-sky-400'
                }`}
                aria-hidden="true"
              />
              <h4
                className={`font-extrabold ${
                  highContrast
                    ? 'text-sm text-black dark:text-white'
                    : 'text-xs text-sky-950 dark:text-sky-200'
                }`}
              >
                2. الموارد العلمية (بماذا أستدلّ؟)
              </h4>
            </div>
            <span
              className={`text-[11px] font-bold ${mutedTextCls}`}
            >
              معطيات · سندات · قيود
            </span>
          </div>

          <p
            className={`mt-1.5 font-medium ${
              highContrast
                ? 'text-sm leading-[1.85]'
                : 'text-xs leading-relaxed text-stone-600 dark:text-slate-300'
            }`}
          >
            هي المادة العلمية الخام المستخرجة من نص التمرين والوثائق، وتنقسم إلى ثلاثة أنواع متكاملة:
          </p>

          <div className="mt-2.5 space-y-2.5">
            {SCIENTIFIC_RESOURCES.map((res) => {
              const Icon =
                res.id === 'data'
                  ? Layers
                  : res.id === 'subject'
                    ? Compass
                    : ShieldAlert;
              const iconColor = highContrast
                ? 'text-black dark:text-white'
                : res.id === 'data'
                  ? 'text-sky-600 dark:text-sky-400'
                  : res.id === 'subject'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400';

              return (
                <div
                  key={res.id}
                  className={`rounded-lg p-2.5 ${
                    highContrast
                      ? 'border border-black bg-white dark:border-white dark:bg-black'
                      : 'border border-stone-200/80 bg-stone-50/75 dark:border-slate-800 dark:bg-slate-950/60'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${iconColor}`} aria-hidden="true" />
                    <span
                      className={`font-extrabold ${
                        highContrast ? 'text-sm' : 'text-xs'
                      }`}
                    >
                      {res.titleAr}
                    </span>
                  </div>
                  <p
                    className={`mt-1 font-medium ${
                      highContrast
                        ? 'text-sm leading-[1.8]'
                        : 'text-[11px] leading-relaxed text-stone-600 dark:text-slate-300'
                    }`}
                  >
                    {res.roleAr}
                  </p>
                  <p
                    className={`mt-1 font-bold ${
                      highContrast
                        ? 'text-xs underline decoration-dotted underline-offset-4'
                        : 'text-[11px] text-stone-800 dark:text-slate-200'
                    }`}
                  >
                    {res.cueAr}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Interactive BAC SVT Worked Example */}
      <div className={`mt-3 rounded-xl p-3 ${cardCls}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h4 className={`font-extrabold ${highContrast ? 'text-sm' : 'text-xs'}`}>
              مثال تطبيقي من تعليمة بكالوريا علوم تجريبية
            </h4>
            <p className={`text-[11px] font-medium ${mutedTextCls}`}>
              جرّب التبديل بين التمييزين لملاحظة الفرق مباشرة داخل نفس الفقرة:
            </p>
          </div>

          <div
            role="group"
            aria-label="تصفية التمييز في المثال التطبيقي"
            className={`flex items-center gap-1 rounded-lg p-1 ${
              highContrast
                ? 'border-2 border-black bg-white dark:border-white dark:bg-black'
                : 'bg-stone-100 dark:bg-slate-800'
            }`}
          >
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: 'verbs', label: 'الأفعال الأدائية' },
                { id: 'resources', label: 'الموارد العلمية' },
              ] as const
            ).map((tab) => {
              const active = spotlight === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`instructions-guide-filter-${tab.id}`}
                  aria-pressed={active}
                  onClick={() => setSpotlight(tab.id)}
                  className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-extrabold transition-colors ${
                    active
                      ? highContrast
                        ? 'bg-black text-white dark:bg-white dark:text-black'
                        : 'bg-white text-teal-950 shadow-2xs dark:bg-slate-950 dark:text-teal-300'
                      : highContrast
                        ? 'text-black hover:underline dark:text-white'
                        : 'text-stone-600 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <p
          data-testid="instructions-guide-example"
          data-spotlight={spotlight}
          className={`mt-3 font-medium ${
            highContrast
              ? 'text-base leading-[2.15] text-black dark:text-white'
              : 'text-sm leading-[2] text-stone-800 dark:text-slate-100'
          }`}
        >
          «<span className={constraintSpanCls}>باستغلالك لمعطيات الشكل 1 فقط</span>،{' '}
          <span className={verbSpanCls}>حلّل</span>{' '}
          <span className={dataSpanCls}>
            تغيّر نسبة دمج اليوريدين المشع (من 100% إلى 5% عند 8 µg/mL)
          </span>{' '}
          في <span className={subjectSpanCls}>خلايا بكتيرية معالجة بالريفاميسين</span>، ثم{' '}
          <span className={verbSpanCls}>استنتج</span>{' '}
          <span className={subjectSpanCls}>المرحلة المستهدفة من تركيب البروتين</span>{' '}
          <span className={constraintSpanCls}>دون التطرّق لمراحل الترجمة</span>.»
        </p>

        {/* Clean Unboxed Legend */}
        <div
          className={`mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 text-[11px] font-bold ${
            highContrast
              ? 'border-t border-black text-black dark:border-white dark:text-white'
              : 'border-t border-stone-200/80 text-stone-600 dark:border-slate-800 dark:text-slate-400'
          }`}
        >
          <span>قاعدة ذهبية:</span>
          <span>الفعل الأدائي يضبط بنية الإجابة</span>
          <span aria-hidden="true">·</span>
          <span>المعطيات + السندات تبني الحجّة</span>
          <span aria-hidden="true">·</span>
          <span>القيود تمنع فقدان النقاط</span>
        </div>
      </div>
    </section>
  );
}
