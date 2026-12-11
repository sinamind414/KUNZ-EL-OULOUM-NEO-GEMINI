// src/components/CapitaineChatDrawer.tsx
// Lazy-loaded deterministic Capitaine Kunz El Ouloum Chatbot Drawer & Quick Glossary Bubble.
// Strictly preserves CAPITAINE_KUNZ_EXPORT non-negotiable rules:
// - Lazy imports only (AITutorView + GlossaireCapitaine never enter the initial bundle)
// - 100% local & deterministic (zero AI API calls, zero network required to answer)
// - Full-height zero-scroll modal sheet on desktop & mobile

import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  Compass,
  MessageCircle,
  Sparkles,
  X,
} from 'lucide-react';
import { CaptainAvatar } from './CaptainCoach';
import {
  CaptainMethodoActionBar,
  type CaptainMethodoActionPayload,
} from './CaptainMethodoActionBar';
import { DnaSpinner } from './DnaSpinner';
import type { CurriculumProgress, UnitId } from '../lib/curriculumEngine';
import type { ChecklistId, UserMethodoState } from '../lib/methodoEngine';
import type { DomainId, ProgramChapterId } from '../data/nationalProgramData';
import {
  buildCapitaineLiveDiagnosticAr,
  buildProactiveOpeningGuidance,
} from '../lib/captainCoachLogic';
import {
  resolveGoldSummaryTarget,
  type LessonGoldTarget,
} from '../lib/goldSummariesBridge';
import { stopGlobalArabicVoiceOver } from '../lib/arabicTts';
import { loadAITutorView } from '../lib/lazyScreenLoaders';

const AITutorView = lazy(loadAITutorView);
const CapitaineGoldSummariesPanel = lazy(
  () => import('./CapitaineGoldSummariesPanel'),
);

type DrawerTab = 'chat' | 'gold_summaries';

interface CapitaineChatDrawerProps {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  questionInitiale: string | null;
  questionOrigine?: string | null;
  onQuestionInitialeConsumed: () => void;
  /** Live student progress across all 4 rubriques so Capitaine Chat supervises accurately */
  methodoState?: UserMethodoState;
  curriculumProgress?: CurriculumProgress;
  onStartTargetedChecklist?: (checklistId: ChecklistId) => void;
  onOpenLessonChapter?: (domainId: DomainId, chapterId: ProgramChapterId) => void;
  onOpenPracticeUnit?: (unitId: UnitId) => void;
  onOpenStats?: () => void;
  /** Opens a specific Résumé d'or directly inside Rubrique 1 (الدروس) */
  onOpenGoldSummaryInLesson?: (target: LessonGoldTarget) => void;
  /** Hide floating bubble when a methodology drill modal is active */
  suppressed?: boolean;
  /** Open the compact glossary bubble immediately when lazy-mounted via FAB */
  initialGlossaryOpen?: boolean;
  onCloseGlossary?: () => void;
  /** Activates «وضع المنهجية» (Manhadjiya Mode) and displays the quick Action Bar inside chat */
  isManhadjiyaMode?: boolean;
}

export function CapitaineChatDrawer({
  isOpen,
  onClose,
  questionInitiale,
  questionOrigine = null,
  onQuestionInitialeConsumed,
  methodoState,
  curriculumProgress,
  onStartTargetedChecklist,
  onOpenLessonChapter,
  onOpenPracticeUnit,
  onOpenStats,
  onOpenGoldSummaryInLesson,
  isManhadjiyaMode = false,
}: CapitaineChatDrawerProps) {
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('chat');
  const [manhadjiyaModeOn, setManhadjiyaModeOn] = useState<boolean>(isManhadjiyaMode);
  const [activeMethodoActionId, setActiveMethodoActionId] = useState<
    CaptainMethodoActionPayload['id'] | null
  >(null);
  const [actionAskPayload, setActionAskPayload] = useState<{
    question: string;
    origine: CaptainMethodoActionPayload['origine'];
  } | null>(null);
  const [summaryAskQuestion, setSummaryAskQuestion] = useState<string | null>(
    null,
  );

  const liveDiagnosticAr = useMemo(
    () =>
      methodoState && curriculumProgress
        ? buildCapitaineLiveDiagnosticAr(methodoState, curriculumProgress)
        : undefined,
    [methodoState, curriculumProgress],
  );

  // Immediately analyzes live curriculumProgress & radar_scores upon opening chat
  // to generate an automatic guidance message targeting the 3 weakest skills.
  const proactiveGuidance = useMemo(
    () =>
      isOpen && methodoState && curriculumProgress
        ? buildProactiveOpeningGuidance(methodoState, curriculumProgress)
        : null,
    [isOpen, methodoState, curriculumProgress],
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      if (isManhadjiyaMode || questionOrigine?.startsWith('manhadjiya')) {
        setManhadjiyaModeOn(true);
      }
      if (questionInitiale) {
        setDrawerTab('chat');
      }
    } else {
      stopGlobalArabicVoiceOver();
    }
  }, [isOpen, isManhadjiyaMode, questionInitiale, questionOrigine]);

  useEffect(() => {
    stopGlobalArabicVoiceOver();
  }, [drawerTab]);

  const effectiveQuestionInitiale =
    actionAskPayload?.question ?? questionInitiale ?? summaryAskQuestion;
  const effectiveQuestionOrigine = actionAskPayload
    ? actionAskPayload.origine
    : questionInitiale
      ? questionOrigine
      : null;

  const handleQuestionConsumed = () => {
    if (actionAskPayload) setActionAskPayload(null);
    if (questionInitiale) onQuestionInitialeConsumed();
    if (summaryAskQuestion) setSummaryAskQuestion(null);
  };

  const handleTriggerMethodoAction = (payload: CaptainMethodoActionPayload) => {
    setActiveMethodoActionId(payload.id);
    setDrawerTab('chat');
    setActionAskPayload({
      question: payload.questionAr,
      origine: payload.origine,
    });
  };

  const handleOpenGoldTarget = (target: LessonGoldTarget) => {
    onClose();
    onOpenGoldSummaryInLesson?.(target);
  };

  const handleOpenLessonFromChat = (
    lessonKey: string,
    _kind: 'html' | 'active',
    unitId: number,
  ) => {
    const target = resolveGoldSummaryTarget(lessonKey, unitId);
    handleOpenGoldTarget(target);
  };

  return (
    <>
      {/* Full-Height Zero-Scroll Tutor Modal Sheet */}
      {isOpen && (
        <div
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-label="كوتش سينا"
          data-testid="capitaine-chat-modal"
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/70 p-0 sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-[96dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl border border-stone-200 bg-white shadow-2xl sm:h-[88vh] sm:rounded-3xl dark:border-slate-700 dark:bg-slate-950"
          >
            {/* Clean Modal Top Bar with Chat / 74 Gold Summaries Switcher */}
            <div className="flex shrink-0 items-center justify-between gap-1.5 border-b border-stone-200 bg-stone-50/90 px-2.5 py-2 sm:gap-2 sm:px-4 sm:py-2.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex min-w-0 shrink-0 items-center gap-2">
                <CaptainAvatar size="sm" portrait className="h-8 w-8 shrink-0" />
                <div className="hidden min-w-0 sm:block">
                  <h2 className="truncate text-base font-extrabold text-stone-950 dark:text-white">
                    كوتش سينا
                  </h2>
                  <p className="truncate text-[11px] font-semibold text-stone-500 dark:text-slate-400">
                    مرشدك في علوم الطبيعة والحياة · 3 ثانوي
                  </p>
                </div>
              </div>

              <div className="flex min-w-0 shrink-0 items-center gap-1 sm:gap-1.5">
                <div
                  role="tablist"
                  aria-label="أقسام نافذة كوتش سينا"
                  className="inline-flex rounded-xl border border-stone-200 bg-stone-100 p-0.5 dark:border-slate-700 dark:bg-slate-800"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={drawerTab === 'chat'}
                    data-testid="capitaine-tab-chat"
                    onClick={() => setDrawerTab('chat')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-extrabold transition-colors sm:gap-1.5 sm:px-2.5 sm:text-xs cursor-pointer ${
                      drawerTab === 'chat'
                        ? 'bg-white text-teal-800 shadow-2xs dark:bg-slate-950 dark:text-teal-300'
                        : 'text-stone-600 hover:text-stone-900 dark:hover:text-white dark:text-slate-300'
                    }`}
                  >
                    <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>المحادثة</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={drawerTab === 'gold_summaries'}
                    data-testid="capitaine-tab-gold-summaries"
                    onClick={() => setDrawerTab('gold_summaries')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-extrabold transition-colors sm:gap-1.5 sm:px-2.5 sm:text-xs cursor-pointer ${
                      drawerTab === 'gold_summaries'
                        ? 'bg-amber-400 text-stone-950 shadow-2xs dark:bg-amber-400 dark:text-slate-950'
                        : 'text-stone-700 hover:text-stone-950 dark:hover:text-white dark:text-slate-200'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="sm:hidden">الملخصات</span>
                    <span className="hidden sm:inline">الملخصات الذهبية (74)</span>
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="capitaine-toggle-manhadjiya-mode"
                  aria-pressed={manhadjiyaModeOn}
                  onClick={() => {
                    setManhadjiyaModeOn((prev) => !prev);
                    setDrawerTab('chat');
                  }}
                  title="تفعيل أو إيقاف وضع المنهجية"
                  className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-xl border px-2 text-[11px] font-extrabold transition-colors sm:h-9 sm:px-2.5 sm:text-xs ${
                    manhadjiyaModeOn
                      ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950'
                      : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="sm:hidden">المنهجية</span>
                  <span className="hidden sm:inline">وضع المنهجية</span>
                </button>

                <button
                  type="button"
                  data-testid="capitaine-chat-close"
                  onClick={onClose}
                  aria-label="إغلاق نافذة كوتش سينا"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-stone-300 bg-white text-stone-700 transition-colors hover:bg-stone-100 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Compact Action Bar inside Capitaine Chat when «وضع المنهجية» is enabled */}
            <CaptainMethodoActionBar
              visible={drawerTab === 'chat' && manhadjiyaModeOn}
              activeActionId={activeMethodoActionId}
              onTriggerAction={handleTriggerMethodoAction}
            />

            {/* Main Lazy-Loaded Tab Content */}
            <div
              className={`min-h-0 flex-1 overflow-hidden bg-[#FAFAF9] dark:bg-slate-950 ${
                drawerTab === 'chat' ? 'p-0 sm:p-3' : 'p-2 sm:p-3'
              }`}
            >
              <Suspense
                fallback={
                  <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-3 text-center">
                    <DnaSpinner size="lg" />
                    <p className="text-sm font-extrabold text-stone-800 dark:text-slate-200">
                      {drawerTab === 'gold_summaries'
                        ? 'جارٍ فتح الملخصات الذهبية لكوتش سينا...'
                        : 'جارٍ فتح مرشد كوتش سينا...'}
                    </p>
                  </div>
                }
              >
                {drawerTab === 'gold_summaries' ? (
                  <CapitaineGoldSummariesPanel
                    onOpenInLesson={handleOpenGoldTarget}
                    onAskAboutSummary={(q) => {
                      setSummaryAskQuestion(q);
                      setDrawerTab('chat');
                    }}
                  />
                ) : (
                  <AITutorView
                    questionInitiale={effectiveQuestionInitiale}
                    questionOrigine={effectiveQuestionOrigine}
                    onQuestionInitialeConsumed={handleQuestionConsumed}
                    onBackToDashboard={onClose}
                    liveDiagnosticAr={liveDiagnosticAr}
                    proactiveGuidance={proactiveGuidance}
                    onStartTargetedChecklist={
                      onStartTargetedChecklist
                        ? (id) => {
                            onClose();
                            onStartTargetedChecklist(id);
                          }
                        : undefined
                    }
                    onOpenLessonChapter={
                      onOpenLessonChapter
                        ? (domainId, chapterId) => {
                            onClose();
                            onOpenLessonChapter(domainId, chapterId);
                          }
                        : undefined
                    }
                    onOpenPracticeUnit={
                      onOpenPracticeUnit
                        ? (unitId) => {
                            onClose();
                            onOpenPracticeUnit(unitId);
                          }
                        : undefined
                    }
                    onOpenStats={
                      onOpenStats
                        ? () => {
                            onClose();
                            onOpenStats();
                          }
                        : undefined
                    }
                    onOpenGoldSummariesTab={() => setDrawerTab('gold_summaries')}
                    onOuvrirLeconDuCoach={
                      onOpenGoldSummaryInLesson
                        ? handleOpenLessonFromChat
                        : undefined
                    }
                  />
                )}
              </Suspense>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

