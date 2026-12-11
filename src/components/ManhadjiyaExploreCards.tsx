// src/components/ManhadjiyaExploreCards.tsx
// Interactive Explore Cards for Step 1 ("فهم") of ManhadjiyaView:
// Visualizes the 3 core BAC SVT methodology principles (اصطد · استغل · اربط)
// with simple icons, live Consigne Decomposer preview, and an interactive
// click-triggered Tooltip showing how to apply each principle in a BAC exam.

import { useEffect, useRef, useState } from 'react';
import { FileSearch, GitMerge, Info, Scissors, X } from 'lucide-react';

export type ExplorePrincipleId = 'hunt' | 'exploit' | 'link';

export interface ExplorePrincipleCardData {
  id: ExplorePrincipleId;
  num: 1 | 2 | 3;
  titleAr: string;
  summaryAr: string;
  sampleConsigneAr: string;
  bacTooltipTitleAr: string;
  bacTooltipStepsAr: readonly string[];
  bacTooltipTipAr: string;
  icon: typeof Scissors;
  accentIconClass: string;
  activeCardClass: string;
  tooltipBorderClass: string;
  tooltipPositionClass: string;
}

export const EXPLORE_PRINCIPLES: readonly ExplorePrincipleCardData[] = [
  {
    id: 'hunt',
    num: 1,
    titleAr: 'اصطد',
    summaryAr: 'حدّد الفعل الأدائي والمشكل العلمي قبل بدء التحرير',
    sampleConsigneAr:
      'لخّص في نص علمي آلية تركيب البروتين مبيّناً مستوى تأثير المضاد الحيوي.',
    bacTooltipTitleAr: 'كيف تطبّق «اصطد» في تمرين البكالوريا؟',
    bacTooltipStepsAr: [
      'سطّر على الفعل الأدائي في التعليمة (حلّل، اشرح، صادق) لتعرف بدقة ما ينتظره المصحّح.',
      'استخرج المشكل العلمي من السياق واربطه بالوحدة قبل الشروع في قراءة الوثائق.',
    ],
    bacTooltipTipAr: 'قاعدة الباك: لا تبدأ التحرير قبل تحديد المطلوب الفعلي في 20 ثانية.',
    icon: Scissors,
    accentIconClass:
      'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
    activeCardClass:
      'border-amber-500/80 bg-amber-50/60 dark:border-amber-400/70 dark:bg-amber-950/25',
    tooltipBorderClass:
      'border-amber-300 dark:border-amber-500/50',
    tooltipPositionClass: 'right-0',
  },
  {
    id: 'exploit',
    num: 2,
    titleAr: 'استغل',
    summaryAr: 'حلّل كل وثيقة أو منحنى منفرداً واستخرج الدليل العلمي',
    sampleConsigneAr:
      'حلّل معطيات الوثيقة (1) التي تمثل تغيّر نسبة تركيب البروتين بدلالة تركيز الريفاميسين.',
    bacTooltipTitleAr: 'كيف تطبّق «استغل» في تمرين البكالوريا؟',
    bacTooltipStepsAr: [
      'خصّص فقرة مستقلة لكل شكل (الشكل أ، الشكل ب) مع ذكر المتغير والقيم والوحدات بدقة.',
      'اختم كل شكل باستنتاج جزئي واضح دون خلط الوصف بالتفسير قبل أوانه.',
    ],
    bacTooltipTipAr: 'قاعدة الباك: لكل شكل في الوثيقة نقطة مستقلة في شبكة التنقيط الرسمية.',
    icon: FileSearch,
    accentIconClass:
      'bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-300',
    activeCardClass:
      'border-teal-600/80 bg-teal-50/60 dark:border-teal-400/70 dark:bg-teal-950/25',
    tooltipBorderClass:
      'border-teal-300 dark:border-teal-500/50',
    tooltipPositionClass: 'right-0 sm:left-1/2 sm:right-auto sm:-translate-x-1/2',
  },
  {
    id: 'link',
    num: 3,
    titleAr: 'اربط',
    summaryAr: 'اجمع الاستنتاجات بالإسمنت المنطقي وصادق على الفرضيات',
    sampleConsigneAr:
      'باستغلالك للوثيقة (2)، اشرح سبب التشنّج العضلي بوجود السارين وصادق على الفرضيات.',
    bacTooltipTitleAr: 'كيف تطبّق «اربط» في تمرين البكالوريا؟',
    bacTooltipStepsAr: [
      'اربط الاستنتاجات الجزئية بمكتسبات الدرس باستخدام روابط منطقية (بالربط، ومنه، إذن).',
      'انطق بحكم صريح على كل فرضية مقترحة (مؤكّدة أو منفية) لإغلاق المهمة المركّبة.',
    ],
    bacTooltipTipAr: 'قاعدة الباك: الربط هو «الإسمنت المنطقي» الذي يرفع نقطتك نحو 18/20.',
    icon: GitMerge,
    accentIconClass:
      'bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-300',
    activeCardClass:
      'border-violet-500/80 bg-violet-50/60 dark:border-violet-400/70 dark:bg-violet-950/25',
    tooltipBorderClass:
      'border-violet-300 dark:border-violet-500/50',
    tooltipPositionClass: 'left-0',
  },
] as const;

interface ManhadjiyaExploreCardsProps {
  activePrinciple: ExplorePrincipleId;
  onSelectPrinciple: (principle: ExplorePrincipleCardData) => void;
}

export function ManhadjiyaExploreCards({
  activePrinciple,
  onSelectPrinciple,
}: ManhadjiyaExploreCardsProps) {
  const [openTooltipId, setOpenTooltipId] = useState<ExplorePrincipleId | null>(
    null,
  );
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openTooltipId) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpenTooltipId(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenTooltipId(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openTooltipId]);

  return (
    <div
      ref={containerRef}
      data-testid="manhadjiya-explore-cards"
      aria-label="المبادئ الثلاثة الأساسية للمنهجية: اصطد، استغل، اربط"
      className="grid grid-cols-1 gap-2 sm:grid-cols-3"
    >
      {EXPLORE_PRINCIPLES.map((card) => {
        const Icon = card.icon;
        const isActive = activePrinciple === card.id;
        const isTooltipOpen = openTooltipId === card.id;
        return (
          <div key={card.id} className="relative">
            <button
              type="button"
              aria-pressed={isActive}
              aria-expanded={isTooltipOpen}
              aria-describedby={
                isTooltipOpen ? `explore-tooltip-${card.id}` : undefined
              }
              data-testid={`explore-card-${card.id}`}
              onClick={() => {
                onSelectPrinciple(card);
                setOpenTooltipId((prev) => (prev === card.id ? null : card.id));
              }}
              className={`group flex min-h-[76px] w-full cursor-pointer items-start gap-3 rounded-xl border p-3 text-right transition-all ${
                isActive
                  ? card.activeCardClass
                  : 'border-stone-200 bg-white hover:border-stone-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
              }`}
            >
              <span
                className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${card.accentIconClass}`}
              >
                <Icon className="h-4.5 w-4.5" aria-hidden="true" />
              </span>

              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-stone-950 dark:text-white">
                    {card.num}. {card.titleAr}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                      isTooltipOpen || isActive
                        ? 'text-teal-700 dark:text-teal-300'
                        : 'text-stone-400 group-hover:text-stone-600 dark:text-slate-500 dark:group-hover:text-slate-300'
                    }`}
                  >
                    <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{isTooltipOpen ? 'إخفاء التلميح' : 'تطبيق الباك'}</span>
                  </span>
                </span>
                <span className="mt-0.5 block text-xs leading-snug text-stone-600 dark:text-slate-300">
                  {card.summaryAr}
                </span>
              </span>
            </button>

            {isTooltipOpen && (
              <div
                id={`explore-tooltip-${card.id}`}
                role="tooltip"
                data-testid={`explore-tooltip-${card.id}`}
                data-no-swipe="true"
                className={`absolute top-full z-30 mt-2 w-full rounded-2xl border bg-white p-3.5 text-right shadow-xl sm:w-[320px] dark:bg-slate-900 ${card.tooltipBorderClass} ${card.tooltipPositionClass}`}
              >
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${card.accentIconClass}`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <p className="text-xs font-extrabold text-stone-950 dark:text-white">
                      {card.bacTooltipTitleAr}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="إغلاق التلميح"
                    data-testid={`explore-tooltip-close-${card.id}`}
                    onClick={() => setOpenTooltipId(null)}
                    className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <ul className="space-y-1.5 text-xs leading-relaxed text-stone-700 dark:text-slate-200">
                  {card.bacTooltipStepsAr.map((stepLine, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="mt-0.5 font-extrabold text-teal-700 tabular-nums dark:text-teal-400">
                        {idx + 1}.
                      </span>
                      <span>{stepLine}</span>
                    </li>
                  ))}
                </ul>

                <p className="mt-2.5 rounded-xl bg-stone-50 px-2.5 py-1.5 text-[11px] font-bold text-teal-800 dark:bg-slate-800/80 dark:text-teal-300">
                  {card.bacTooltipTipAr}
                </p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
