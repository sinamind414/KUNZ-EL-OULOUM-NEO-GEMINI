// src/components/MicroGameModal.tsx
// Zero-scroll 100dvh focused tactile Micro-Game & Weekly Boss Player.
// Enforces GPS / Rayons X / BAC fading modes, intruder ejection in Connector Lego,
// 2-Color Auto-Diagnostic Scanner in Weekly Bosses, and 1-sentence Darija coach feedback + XP Radar bump.

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  HelpCircle,
  RotateCcw,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import {
  CHECKLIST_MAP,
  FADING_MODES,
  formatClock,
  type ChecklistId,
  type ConnectorLegoDrill,
  type ContextHunterDrill,
  type CopyDoctorDrill,
  type DecisionSprintDrill,
  type DrillPayload,
  type FadingMode,
  type SubjectPickerDrill,
  type TaskDecomposerDrill,
  type WeeklyBossDrill,
} from '../lib/methodoEngine';
import { FAMILY_STYLES, MODE_META } from './familyStyles';
import { CapitaineKunz } from './CapitaineKunz';
import { getBossScannerCoach } from '../lib/captainCoachLogic';
import { DrillVisualCard } from './DrillVisualCard';
import { unlockCaptainAudioGesture } from '../lib/arabicTts';

export interface ActiveSession {
  drill: DrillPayload;
  titleAr: string;
  mode: FadingMode;
  dayNumber?: number;
}

interface MicroGameModalProps {
  session: ActiveSession;
  currentRadarScore: number;
  onComplete: (result: {
    accuracy: number;
    dayNumber?: number;
    checklistId: ChecklistId;
    trapCode?: string;
    durationSec?: number;
  }) => void;
  onClose: () => void;
}

export function MicroGameModal({
  session,
  currentRadarScore,
  onComplete,
  onClose,
}: MicroGameModalProps) {
  const { drill, titleAr, mode } = session;
  const checklist = CHECKLIST_MAP[drill.target_checklist];
  const famStyle = FAMILY_STYLES[checklist.family];
  const modeCfg = FADING_MODES[mode];
  const modeMeta = MODE_META[mode];

  // Shared modal UI state
  const [showGpsDrawer, setShowGpsDrawer] = useState(false);
  const [finished, setFinished] = useState<{
    accuracy: number;
    coachMsg: string;
    trapCode?: string;
    beforeScore: number;
    afterScore: number;
  } | null>(null);

  // Track real session duration in seconds for Methodology Performance Dashboard pacing
  const sessionStartedAtRef = useRef<number>(Date.now());
  useEffect(() => {
    sessionStartedAtRef.current = Date.now();
  }, [session]);

  // Close on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const finishDrill = (accuracy: number, coachMsg: string, trapCode?: string) => {
    const clamped = Math.max(0, Math.min(1, accuracy));
    const gain = Math.round(14 + clamped * 20);
    const afterScore = Math.min(100, currentRadarScore + gain);
    const elapsedSec = Math.max(
      1,
      Math.round((Date.now() - sessionStartedAtRef.current) / 1000),
    );
    onComplete({
      accuracy: clamped,
      dayNumber: session.dayNumber,
      checklistId: drill.target_checklist,
      trapCode,
      durationSec: elapsedSec,
    });
    setFinished({
      accuracy: clamped,
      coachMsg,
      trapCode,
      beforeScore: currentRadarScore,
      afterScore,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={titleAr}
      onClickCapture={unlockCaptainAudioGesture}
      className="fixed inset-0 z-50 flex h-[100dvh] flex-col bg-[#FAFAF9] dark:bg-slate-950"
    >
      {/* Top Focused Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-stone-200 bg-white px-3 sm:px-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق التحدّي"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:hover:bg-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <span className="block truncate text-sm font-extrabold text-stone-950 dark:text-white">
              {titleAr}
            </span>
            <span className="block truncate text-[11px] font-bold text-stone-500 dark:text-slate-400">
              {drill.unit}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span
            className={`inline-flex items-center rounded-lg border px-2 py-1 text-[11px] font-extrabold ${modeMeta.badgeClass}`}
          >
            {modeMeta.short}
          </span>
          {modeCfg.show_checklist_during && !finished && (
            <button
              type="button"
              onClick={() => setShowGpsDrawer((v) => !v)}
              aria-expanded={showGpsDrawer}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-teal-300 bg-teal-50 px-2.5 py-1 text-xs font-extrabold text-teal-900 hover:bg-teal-100 dark:hover:bg-teal-500/20 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-200"
            >
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>بطاقة GPS</span>
            </button>
          )}
        </div>
      </header>

      {/* Collapsible GPS Cheat-Sheet Strip (Days 1-7 ONLY) */}
      {showGpsDrawer && modeCfg.show_checklist_during && !finished && (
        <div className="shrink-0 border-b border-teal-200 bg-teal-50/90 px-4 py-2.5 dark:border-teal-500/30 dark:bg-teal-950/60">
          <div className="mx-auto max-w-2xl space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-teal-900 dark:text-teal-200">
              <span>{checklist.title_ar}</span>
              <span className="text-rose-700 dark:text-rose-300">
                تجنّب: {checklist.fatal_trap_ar}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {checklist.steps.map((s, idx) => (
                <span
                  key={s.step_id}
                  className="rounded-md bg-white px-2 py-0.5 text-xs font-bold text-stone-800 shadow-2xs dark:bg-slate-900 dark:text-slate-100"
                >
                  {idx + 1}. {s.label_ar}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Focused Play Area (Compact with embedded Scientific Graph/Plate above question) */}
      <div className="flex-1 overflow-y-auto px-3 py-3 sm:px-5 sm:py-4">
        <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-start sm:justify-center">
          {finished ? (
            /* SCREEN 3: Capitaine Kunz onComplete Darija Bubble + Animated Radar XP Bump + Rayons X Mirror */
            <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <CapitaineKunz
                testId="capitaine-complete-bubble"
                event="complete"
                fullBody
                checklistId={drill.target_checklist}
                trapCode={finished.trapCode}
                accuracy={finished.accuracy}
                message={finished.coachMsg}
              />

              {/* Pure-Text Mastery Score Progression (Zero Bar Graphs) */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-3 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="flex items-center gap-2 text-xs font-extrabold">
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-extrabold ${famStyle.chipClass}`}
                  >
                    {famStyle.labelAr}
                  </span>
                  <span className="text-stone-900 dark:text-slate-100">
                    مستوى {checklist.short_ar}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs font-extrabold tabular-nums">
                  <span className="text-stone-500 dark:text-slate-400">
                    {finished.beforeScore}%
                  </span>
                  <span className="text-stone-400">←</span>
                  <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200">
                    {finished.afterScore}% (+{finished.afterScore - finished.beforeScore}%)
                  </span>
                </div>
              </div>

              {/* Rayons X Mode Post-Play Mirror */}
              {modeCfg.show_checklist_after_as_mirror && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-500/30 dark:bg-amber-500/10">
                  <span className="block text-xs font-extrabold text-amber-900 dark:text-amber-300">
                    مرآة أشعة X — خطوات {checklist.short_ar}:
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {checklist.steps.map((s, idx) => (
                      <span
                        key={s.step_id}
                        className="rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-stone-800 dark:bg-slate-900 dark:text-slate-200"
                      >
                        {idx + 1}. {s.label_ar}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                className="min-h-[48px] w-full rounded-xl bg-teal-700 px-5 py-3 text-base font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                رجوع للمسار
              </button>
            </div>
          ) : (
            <>
              {drill.type === 'context_hunter' ? (
                <ContextHunterPlay drill={drill} onFinish={finishDrill} />
              ) : drill.type === 'connector_lego' ? (
                <ConnectorLegoPlay drill={drill} onFinish={finishDrill} />
              ) : drill.type === 'copy_doctor' ? (
                <CopyDoctorPlay drill={drill} onFinish={finishDrill} />
              ) : drill.type === 'decision_sprint' ? (
                <DecisionSprintPlay drill={drill} onFinish={finishDrill} />
              ) : drill.type === 'task_decomposer' ? (
                <TaskDecomposerPlay drill={drill} onFinish={finishDrill} />
              ) : drill.type === 'subject_picker' ? (
                <SubjectPickerPlay drill={drill} onFinish={finishDrill} />
              ) : (
                <WeeklyBossPlay drill={drill} onFinish={finishDrill} />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 1. CONTEXT HUNTER ("صيّاد السياق")
 * ========================================================================== */
function ContextHunterPlay({
  drill,
  onFinish,
}: {
  drill: ContextHunterDrill;
  onFinish: (acc: number, msg: string, trapCode?: string) => void;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [lastDecode, setLastDecode] = useState<string>('');
  const [lastKind, setLastKind] = useState<'trap' | 'success'>('success');
  const [mistakes, setMistakes] = useState(0);
  const [secLeft, setSecLeft] = useState(drill.timer_sec);

  useEffect(() => {
    const t = window.setInterval(() => {
      setSecLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  const requiredIds = drill.tokens
    .filter((t) => t.role === 'goal' || t.role === 'keyword')
    .map((t) => t.id);

  const handleTap = (token: ContextHunterDrill['tokens'][number]) => {
    if (token.role === 'neutral') {
      setMistakes((m) => m + 1);
      setLastKind('trap');
      setLastDecode(`ما تقلقش يا بطل! هادي جملة عادية برك — ${token.decode_ar}`);
      return;
    }
    setLastKind('success');
    setLastDecode(token.decode_ar);
    if (!selectedIds.includes(token.id)) {
      setSelectedIds((prev) => [...prev, token.id]);
    }
  };

  const allFound = requiredIds.every((id) => selectedIds.includes(id));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs font-extrabold tabular-nums">
        <span className="text-stone-600 dark:text-slate-400">
          الصيد: {selectedIds.length} / {requiredIds.length} (الهدف + الكلمة المشفّرة)
        </span>
        <span className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-2.5 py-1 text-white dark:bg-slate-800">
          <Clock className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
          {formatClock(secLeft)}
        </span>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <p className="mb-3 text-sm font-extrabold text-stone-900 dark:text-white">
          {drill.prompt_ar}
        </p>

        <div className="space-y-2">
          {drill.tokens.map((tok) => {
            const isFound = selectedIds.includes(tok.id);
            return (
              <button
                key={tok.id}
                type="button"
                onClick={() => handleTap(tok)}
                className={`block w-full rounded-xl border p-3.5 text-right text-base font-bold leading-relaxed transition-all ${
                  isFound
                    ? tok.role === 'goal'
                      ? 'border-amber-500 bg-amber-50 text-amber-950 dark:border-amber-400 dark:bg-amber-500/20 dark:text-amber-100'
                      : 'border-teal-600 bg-teal-50 text-teal-950 dark:border-teal-400 dark:bg-teal-500/20 dark:text-teal-100'
                    : 'border-stone-200 bg-stone-50 text-stone-900 hover:border-stone-400 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100'
                }`}
              >
                <span className="block">{tok.text}</span>
                {isFound && (
                  <span className="mt-1 inline-block text-xs font-extrabold text-teal-700 dark:text-teal-300">
                    ✓ {tok.role === 'goal' ? 'الهدف المصطاد' : 'الكلمة المشفّرة'}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-3">
          <DrillVisualCard drillId={drill.drill_id} />
        </div>

        {lastDecode && (
          <CapitaineKunz
            testId="context-captain-feedback"
            event={lastKind === 'trap' ? 'error' : 'tip'}
            checklistId={drill.target_checklist}
            trapCode={lastKind === 'trap' ? 'CONTEXT_NEUTRAL_TRAP' : undefined}
            label={
              lastKind === 'trap'
                ? 'كوتش سينا · ما تقلقش، جرّب غيرها!'
                : 'كوتش سينا · صيد رائع!'
            }
            message={lastDecode}
            className="mt-3"
          />
        )}
      </div>

      <button
        type="button"
        disabled={!allFound}
        onClick={() =>
          onFinish(
            Math.max(0.5, 1 - mistakes * 0.15),
            drill.win_darija,
            mistakes > 0 ? 'CONTEXT_NEUTRAL_TRAP' : undefined,
          )
        }
        className="min-h-[48px] w-full rounded-xl bg-teal-700 px-5 py-3 text-base font-extrabold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-teal-500 dark:text-slate-950"
      >
        {allFound
          ? 'كمّلت الاصطياد — احسب النقاط!'
          : `اضغط على الهدف + الكلمة المشفّرة (${selectedIds.length}/${requiredIds.length})`}
      </button>
    </div>
  );
}

/* ============================================================================
 * 2. CONNECTOR LEGO ("ليغو التحليل") + INTRUDER EJECTION
 * ========================================================================== */
function ConnectorLegoPlay({
  drill,
  onFinish,
}: {
  drill: ConnectorLegoDrill;
  onFinish: (acc: number, msg: string, trapCode?: string) => void;
}) {
  // Deterministic shuffle so order is never trivially 1-2-3-4
  const initialPool = useMemo(() => {
    const list = [...drill.blocks];
    if (list.length >= 4) {
      return [list[2], list[0], list[list.length - 1], list[1], ...list.slice(3, -1)];
    }
    return list.reverse();
  }, [drill.blocks]);

  const [assembled, setAssembled] = useState<string[]>([]);
  const [ejectedIds, setEjectedIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{
    text: string;
    isError: boolean;
    trapCode?: string;
  } | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [hitIntruder, setHitIntruder] = useState(false);

  const validBlocks = drill.blocks
    .filter((b) => !b.is_intruder)
    .sort((a, b) => a.order - b.order);
  const intruderBlock = drill.blocks.find((b) => b.is_intruder);

  const nextExpectedOrder = assembled.length + 1;

  const handleAssemble = (block: ConnectorLegoDrill['blocks'][number]) => {
    if (block.is_intruder) {
      setMistakes((m) => m + 1);
      setHitIntruder(true);
      setFeedback({
        isError: true,
        trapCode: 'INTRUDER_TRAP',
        text: 'اضغط على زر «طرد» باش تطيّر اللبنة الدخيلة قبل ما تطيّحلك النقطة!',
      });
      return;
    }
    if (block.order === nextExpectedOrder) {
      setAssembled((prev) => [...prev, block.id]);
      setFeedback({
        isError: false,
        text: `أحسنت! راك في الطريق الصح — الخطوة ${block.order} (${block.label_ar}) في بلاصتها بالضبط.`,
      });
    } else {
      setMistakes((m) => m + 1);
      const expected = validBlocks[assembled.length];
      setFeedback({
        isError: true,
        trapCode: 'LEGO_ORDER_SLIP',
        text: `ركّز شوية يا بطل! الترتيب يجي بالتدريب — درك رانا نبحثو على خطوة «${expected?.label_ar}».`,
      });
    }
  };

  const handleEject = (block: ConnectorLegoDrill['blocks'][number]) => {
    if (block.is_intruder) {
      setEjectedIds((prev) => [...prev, block.id]);
      setFeedback({
        isError: false,
        text: block.coach_tip_ar ?? 'يعطيك الصحة! طردت الدخيل في الوقت المناسب!',
      });
    } else {
      setMistakes((m) => m + 1);
      setFeedback({
        isError: true,
        trapCode: 'LEGO_ORDER_SLIP',
        text: `ما تخافش! «${block.label_ar}» خطوة أساسية — خلّيها في البناء واطرد غير الدخيل!`,
      });
    }
  };

  const remaining = initialPool.filter(
    (b) => !assembled.includes(b.id) && !ejectedIds.includes(b.id),
  );
  const isComplete =
    assembled.length === validBlocks.length &&
    (!intruderBlock || ejectedIds.includes(intruderBlock.id));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-extrabold text-stone-900 dark:text-white">
          {drill.instruction_ar}
        </p>
        <button
          type="button"
          onClick={() => {
            setAssembled([]);
            setEjectedIds([]);
            setFeedback(null);
          }}
          aria-label="إعادة الترتيب"
          className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-bold text-stone-600 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>إعادة</span>
        </button>
      </div>

      <DrillVisualCard drillId={drill.drill_id} />

      {/* Assembled Slots */}
      {assembled.length > 0 && (
        <div className="space-y-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 dark:border-emerald-500/30 dark:bg-emerald-500/10">
          {assembled.map((id, idx) => {
            const b = drill.blocks.find((x) => x.id === id)!;
            return (
              <div
                key={id}
                className="flex items-start gap-2 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 dark:bg-slate-900 dark:text-slate-100"
              >
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-emerald-600 text-[11px] font-extrabold text-white">
                  {idx + 1}
                </span>
                <span>{b.text}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Remaining Pool */}
      <div className="space-y-2">
        {remaining.map((block) => (
          <div
            key={block.id}
            className="flex items-stretch gap-2 rounded-xl border border-stone-200 bg-white p-2.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
          >
            <button
              type="button"
              onClick={() => handleAssemble(block)}
              className="flex-1 text-right text-sm font-semibold leading-relaxed text-stone-900 hover:text-teal-700 dark:text-slate-100 dark:hover:text-teal-300"
            >
              {block.text}
            </button>
            <button
              type="button"
              onClick={() => handleEject(block)}
              aria-label={`طرد الدخيل: ${block.text.slice(0, 24)}`}
              className="flex shrink-0 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-extrabold text-rose-700 hover:bg-rose-100 dark:hover:bg-rose-500/20 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">طرد</span>
            </button>
          </div>
        ))}
      </div>

      {feedback && (
        <CapitaineKunz
          testId="lego-captain-feedback"
          event={feedback.isError ? 'error' : 'tip'}
          checklistId={drill.target_checklist}
          trapCode={feedback.trapCode}
          message={feedback.text}
        />
      )}

      {isComplete && (
        <button
          type="button"
          onClick={() =>
            onFinish(
              Math.max(0.5, 1 - mistakes * 0.12),
              drill.win_darija,
              hitIntruder
                ? 'INTRUDER_TRAP'
                : mistakes > 0
                  ? 'LEGO_ORDER_SLIP'
                  : undefined,
            )
          }
          className="min-h-[48px] w-full rounded-xl bg-teal-700 px-5 py-3 text-base font-extrabold text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
        >
          تأكيد البناء — اجمع النقاط!
        </button>
      )}
    </div>
  );
}

/* ============================================================================
 * 3. COPY DOCTOR ("المصحّح 11 ◀ 18")
 * ========================================================================== */
function CopyDoctorPlay({
  drill,
  onFinish,
}: {
  drill: CopyDoctorDrill;
  onFinish: (acc: number, msg: string, trapCode?: string) => void;
}) {
  const [chosenId, setChosenId] = useState<string | null>(null);
  const chosen = drill.options.find((o) => o.id === chosenId);

  return (
    <div className="space-y-3.5">
      <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-2 flex items-center justify-between gap-2 text-xs font-extrabold">
          <span className="text-stone-600 dark:text-slate-400">
            السؤال: {drill.question_ar}
          </span>
          <span className="shrink-0 rounded-lg bg-rose-100 px-2 py-0.5 text-rose-800 tabular-nums dark:bg-rose-500/20 dark:text-rose-200">
            النقطة: {drill.score_before}
          </span>
        </div>
        <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-sm leading-relaxed text-stone-900 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100">
          «{drill.student_copy_ar}»
        </div>
      </div>

      <DrillVisualCard drillId={drill.drill_id} />

      <div className="space-y-2">
        <span className="block text-xs font-extrabold text-stone-700 dark:text-slate-300">
          وين ضيّع التلميذ النقاط باش يطلع لـ {drill.score_after}؟
        </span>
        {drill.options.map((opt) => {
          const selected = chosenId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setChosenId(opt.id)}
              className={`block min-h-[52px] w-full rounded-xl border p-3.5 text-right text-sm font-bold leading-relaxed transition-all ${
                selected
                  ? opt.is_correct
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-100'
                    : 'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-500/20 dark:text-rose-100'
                  : 'border-stone-200 bg-white text-stone-900 hover:border-stone-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100'
              }`}
            >
              {opt.text}
            </button>
          );
        })}
      </div>

      {chosen && (
        <div className="space-y-2.5 rounded-2xl border border-stone-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <CapitaineKunz
            testId="doctor-captain-feedback"
            event={chosen.is_correct ? 'tip' : 'error'}
            checklistId={drill.target_checklist}
            trapCode={chosen.is_correct ? undefined : 'COPY_DOCTOR_TRAP'}
            label={
              chosen.is_correct
                ? 'كوتش سينا · تشخيص 18/20!'
                : 'كوتش سينا · فخ قاتل! ما تقلقش'
            }
            message={
              chosen.is_correct
                ? `أحسنت! راك في الطريق الصح — ${chosen.coach_tip_ar}`
                : `ما تخافش! مليح اللي غلطت هنا وما تغلطش نهار الباك — ${chosen.coach_tip_ar}`
            }
          />
          <p className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-2.5 text-xs leading-relaxed text-stone-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-slate-200">
            <strong className="text-emerald-700 dark:text-emerald-300">
              النسخة تاع {drill.score_after}:{' '}
            </strong>
            {drill.improved_ar}
          </p>
          <button
            type="button"
            onClick={() =>
              onFinish(
                chosen.is_correct ? 1 : 0.55,
                chosen.coach_tip_ar,
                chosen.is_correct ? undefined : 'COPY_DOCTOR_TRAP',
              )
            }
            className="min-h-[46px] w-full rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
          >
            فهمتها — سجّل التقدّم!
          </button>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 4. DECISION SPRINT ("سبرنت القرار 30s")
 * ========================================================================== */
function DecisionSprintPlay({
  drill,
  onFinish,
}: {
  drill: DecisionSprintDrill;
  onFinish: (acc: number, msg: string, trapCode?: string) => void;
}) {
  const [idx, setIdx] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [hadTrap, setHadTrap] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [secLeft, setSecLeft] = useState(drill.timer_sec);

  useEffect(() => {
    const t = window.setInterval(() => {
      setSecLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  const item = drill.items[idx];
  const isLast = idx === drill.items.length - 1;

  const handlePick = (optIdx: number) => {
    if (picked !== null) return;
    setPicked(optIdx);
    if (optIdx === item.correct_index) {
      setCorrectCount((c) => c + 1);
    } else {
      setHadTrap(true);
    }
  };

  const handleNext = () => {
    if (isLast) {
      const acc = correctCount / drill.items.length;
      onFinish(
        acc,
        acc >= 0.75
          ? 'سرعة ودقّة! وليت تفرّق بين التعليمات في ثواني!'
          : 'مليح كبداية — زيد عاود السبرنت باش تولّي تلقائية 100%.',
        hadTrap ? 'SPRINT_TRAP' : undefined,
      );
    } else {
      setPicked(null);
      setIdx((i) => i + 1);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs font-extrabold tabular-nums">
        <span className="text-stone-600 dark:text-slate-400">
          بطاقة {idx + 1} / {drill.items.length}
        </span>
        <span className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-2.5 py-1 text-white dark:bg-slate-800">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          {formatClock(secLeft)}
        </span>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <p className="text-lg font-extrabold leading-relaxed text-stone-950 dark:text-white">
          {item.prompt_ar}
        </p>

        <div className="mt-3">
          <DrillVisualCard drillId={drill.drill_id} />
        </div>

        <div className="mt-4 space-y-2">
          {item.options.map((opt, oIdx) => {
            const isPicked = picked === oIdx;
            const isRight = oIdx === item.correct_index;
            let cls =
              'border-stone-200 bg-stone-50 text-stone-900 hover:border-stone-400 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100';
            if (picked !== null) {
              if (isRight) {
                cls =
                  'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-100';
              } else if (isPicked) {
                cls =
                  'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-500/20 dark:text-rose-100';
              }
            }
            return (
              <button
                key={opt}
                type="button"
                onClick={() => handlePick(oIdx)}
                className={`block min-h-[48px] w-full rounded-xl border px-4 py-3 text-right text-sm font-extrabold transition-all ${cls}`}
              >
                {opt}
              </button>
            );
          })}
        </div>

        {picked !== null && (
          <div className="mt-4 space-y-3">
            <CapitaineKunz
              testId="sprint-captain-feedback"
              event={picked === item.correct_index ? 'tip' : 'error'}
              checklistId={drill.target_checklist}
              trapCode={picked === item.correct_index ? undefined : 'SPRINT_TRAP'}
              label={
                picked === item.correct_index
                  ? 'كوتش سينا · ردة فعل بطل!'
                  : 'كوتش سينا · ركّز شوية يا بطل!'
              }
              message={
                picked === item.correct_index
                  ? `أحسنت! راك في الطريق الصح — ${item.coach_tip_ar}`
                  : `عادي مع السرعة، هنا تتعلّم! ${item.coach_tip_ar}`
              }
            />
            <button
              type="button"
              onClick={handleNext}
              className="min-h-[46px] w-full rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
            >
              {isLast ? 'عرض النتيجة' : 'البطاقة التالية ←'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. TASK DECOMPOSER DRILL
 * ========================================================================== */
function TaskDecomposerPlay({
  drill,
  onFinish,
}: {
  drill: TaskDecomposerDrill;
  onFinish: (acc: number, msg: string, trapCode?: string) => void;
}) {
  const [checked, setChecked] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);

  const toggle = (id: string) => {
    if (submitted) return;
    setChecked((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const evaluate = () => {
    setSubmitted(true);
  };

  const correctTotal = drill.steps.reduce((acc, st) => {
    const isSel = checked.includes(st.id);
    return acc + (isSel === st.required ? 1 : 0);
  }, 0);

  return (
    <div className="space-y-3.5">
      <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <span className="text-xs font-extrabold text-violet-700 dark:text-violet-300">
          فكّك المهمة المركّبة — اختر الخطوات المطلوبة فقط:
        </span>
        <p className="mt-1 text-base font-extrabold text-stone-950 dark:text-white">
          {drill.open_instruction_ar}
        </p>
        <p className="mt-1.5 text-xs font-semibold text-stone-500 dark:text-slate-400">
          {drill.context_ar}
        </p>
      </div>

      <DrillVisualCard drillId={drill.drill_id} />

      <div className="space-y-2">
        {drill.steps.map((st) => {
          const isSel = checked.includes(st.id);
          let cls =
            'border-stone-200 bg-white text-stone-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100';
          if (submitted) {
            cls = st.required
              ? 'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-100'
              : 'border-rose-300 bg-rose-50/70 text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200';
          } else if (isSel) {
            cls =
              'border-teal-600 bg-teal-50 text-teal-950 dark:border-teal-400 dark:bg-teal-500/15 dark:text-teal-100';
          }

          return (
            <button
              key={st.id}
              type="button"
              role="checkbox"
              aria-checked={isSel}
              onClick={() => toggle(st.id)}
              className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl border p-3 text-right text-sm font-bold transition-all ${cls}`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                  isSel
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-stone-300 bg-white dark:border-slate-600 dark:bg-slate-800'
                }`}
              >
                {isSel && <Check className="h-4 w-4" aria-hidden="true" />}
              </span>
              <span className="flex-1">{st.text}</span>
              {submitted && !st.required && (
                <span className="text-[11px] font-extrabold text-rose-700 dark:text-rose-300">
                  خارج الموضوع ❌
                </span>
              )}
            </button>
          );
        })}
      </div>

      {!submitted ? (
        <button
          type="button"
          disabled={checked.length === 0}
          onClick={evaluate}
          className="min-h-[48px] w-full rounded-xl bg-teal-700 px-5 py-3 text-base font-extrabold text-white hover:bg-teal-800 disabled:opacity-45 dark:bg-teal-500 dark:text-slate-950"
        >
          تحقّق من التفكيك
        </button>
      ) : (
        <div className="space-y-3">
          <CapitaineKunz
            testId="decomposer-captain-feedback"
            event={correctTotal === drill.steps.length ? 'tip' : 'error'}
            checklistId={drill.target_checklist}
            trapCode={correctTotal === drill.steps.length ? undefined : 'DECOMPOSER_TRAP'}
            label={
              correctTotal === drill.steps.length
                ? 'كوتش سينا · تفكيك نموذجي!'
                : 'كوتش سينا · فخ خارج الموضوع! ما تقلقش'
            }
            message={
              correctTotal === drill.steps.length
                ? `أحسنت! راك في الطريق الصح — ${drill.win_darija}`
                : 'ما تقلقش يا بطل! في المهمة المركّبة، التلميذ الذكي يبعد على «خارج الموضوع ❌» ويستغل غير الوثائق اللي تخدم الهدف.'
            }
          />
          <button
            type="button"
            onClick={() =>
              onFinish(
                correctTotal / drill.steps.length,
                drill.win_darija,
                correctTotal < drill.steps.length ? 'DECOMPOSER_TRAP' : undefined,
              )
            }
            className="min-h-[48px] w-full rounded-xl bg-teal-700 px-5 py-3 text-base font-extrabold text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
          >
            متابعة وحفظ النتيجة
          </button>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 6. SUBJECT PICKER DUEL (Day 19)
 * ========================================================================== */
function SubjectPickerPlay({
  drill,
  onFinish,
}: {
  drill: SubjectPickerDrill;
  onFinish: (acc: number, msg: string, trapCode?: string) => void;
}) {
  const [picked, setPicked] = useState<1 | 2 | null>(null);

  return (
    <div className="space-y-4">
      <p className="text-base font-extrabold text-stone-950 dark:text-white">
        {drill.prompt_ar}
      </p>

      <DrillVisualCard drillId={drill.drill_id} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {([1, 2] as const).map((num) => {
          const subj = num === 1 ? drill.subject_1 : drill.subject_2;
          const isChosen = picked === num;
          const isBest = num === drill.recommended_subject;
          return (
            <button
              key={num}
              type="button"
              onClick={() => setPicked(num)}
              className={`rounded-2xl border p-4 text-right transition-all ${
                picked !== null
                  ? isBest
                    ? 'border-emerald-500 bg-emerald-50 dark:border-emerald-400 dark:bg-emerald-500/15'
                    : isChosen
                      ? 'border-rose-500 bg-rose-50 dark:border-rose-400 dark:bg-rose-500/15'
                      : 'border-stone-200 bg-white opacity-70 dark:border-slate-800 dark:bg-slate-900'
                  : 'border-stone-200 bg-white hover:border-teal-500 dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <span className="block text-base font-extrabold text-stone-950 dark:text-white">
                {subj.title}
              </span>
              <ul className="mt-2 space-y-1.5 text-xs font-semibold leading-relaxed text-stone-700 dark:text-slate-300">
                <li>• {subj.ex1}</li>
                <li>• {subj.ex2}</li>
                <li className="font-extrabold text-stone-950 dark:text-white">
                  • {subj.ex3}
                </li>
              </ul>
            </button>
          );
        })}
      </div>

      {picked !== null && (
        <div className="space-y-3">
          <CapitaineKunz
            testId="subject-captain-feedback"
            event={picked === drill.recommended_subject ? 'tip' : 'error'}
            checklistId={drill.target_checklist}
            trapCode={picked === drill.recommended_subject ? undefined : 'SUBJECT_TRAP'}
            label={
              picked === drill.recommended_subject
                ? 'كوتش سينا · اختيار ذكي!'
                : 'كوتش سينا · فخ اختيار الموضوع! ما تقلقش'
            }
            message={
              picked === drill.recommended_subject
                ? `أحسنت! راك في الطريق الصح — ${drill.coach_tip_ar}`
                : `مليح اللي طحت فيه اليوم قبل نهار الباك! ${drill.coach_tip_ar}`
            }
          />
          <button
            type="button"
            onClick={() =>
              onFinish(
                picked === drill.recommended_subject ? 1 : 0.6,
                drill.coach_tip_ar,
                picked === drill.recommended_subject ? undefined : 'SUBJECT_TRAP',
              )
            }
            className="min-h-[46px] w-full rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
          >
            فهمت القاعدة — سجّل اليوم!
          </button>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 7. WEEKLY BOSS (J7 / J14 / J21) + 2-COLOR AUTO-DIAGNOSTIC SCANNER
 * ========================================================================== */
function WeeklyBossPlay({
  drill,
  onFinish,
}: {
  drill: WeeklyBossDrill;
  onFinish: (acc: number, msg: string, trapCode?: string) => void;
}) {
  const [secLeft, setSecLeft] = useState(drill.duration_min * 60);
  const [running, setRunning] = useState(true);
  const [showLifeline, setShowLifeline] = useState(false);
  const [phase, setPhase] = useState<'paper' | 'scanner'>('paper');
  const [proofChecks, setProofChecks] = useState<string[]>([]);

  useEffect(() => {
    if (!running || phase !== 'paper') return;
    const t = window.setInterval(() => {
      setSecLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [running, phase]);

  const toggleProof = (id: string) => {
    setProofChecks((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  if (phase === 'scanner') {
    const ratio = proofChecks.length / drill.self_proof.length;
    return (
      <div className="space-y-4">
        {/* 2-Color Model Answer Scanner */}
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-stone-950 dark:text-white">
              ماسح التصحيح ثنائي الألوان
            </h3>
            <div className="flex items-center gap-2 text-[11px] font-extrabold">
              <span className="rounded-md bg-teal-100 px-2 py-0.5 text-teal-900 dark:bg-teal-500/20 dark:text-teal-200">
                أخضر: مصطلح علمي
              </span>
              <span className="rounded-md bg-violet-100 px-2 py-0.5 text-violet-900 dark:bg-violet-500/20 dark:text-violet-200">
                بنفسجي: رابط منهجي
              </span>
            </div>
          </div>
          <p className="rounded-xl bg-stone-50 p-3.5 text-sm leading-loose text-stone-900 dark:bg-slate-800/70 dark:text-slate-100">
            {drill.model_segments.map((seg, i) => (
              <span
                key={i}
                className={
                  seg.kind === 'keyword'
                    ? 'rounded bg-teal-100 px-1 font-extrabold text-teal-950 dark:bg-teal-500/25 dark:text-teal-100'
                    : seg.kind === 'connector'
                      ? 'rounded bg-violet-100 px-1 font-extrabold text-violet-950 dark:bg-violet-500/25 dark:text-violet-100'
                      : ''
                }
              >
                {seg.text}
              </span>
            ))}
          </p>
        </div>

        {/* Binary Self-Proof Checkboxes */}
        <div className="space-y-2 rounded-2xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <span className="block text-xs font-extrabold text-stone-700 dark:text-slate-300">
            قارن ورقتك مع الحل وأشّر بصدق على واش كتبت:
          </span>
          {drill.self_proof.map((item) => {
            const ticked = proofChecks.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                role="checkbox"
                aria-checked={ticked}
                onClick={() => toggleProof(item.id)}
                className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border p-2.5 text-right text-xs font-bold transition-colors ${
                  ticked
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-500/15 dark:text-emerald-100'
                    : 'border-stone-200 bg-stone-50 text-stone-800 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-200'
                }`}
              >
                <CheckCircle2
                  className={`h-4.5 w-4.5 shrink-0 ${
                    ticked ? 'text-emerald-600 dark:text-emerald-400' : 'text-stone-400'
                  }`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Live Compassionate Capitaine Kunz Boss Scanner Coach */}
        {(() => {
          const scannerCoach = getBossScannerCoach(
            proofChecks.length,
            drill.self_proof.length,
          );
          return (
            <CapitaineKunz
              testId="boss-scanner-captain"
              event={scannerCoach.tone === 'trap' ? 'error' : 'tip'}
              checklistId={drill.target_checklist}
              trapCode={scannerCoach.tone === 'trap' ? 'BOSS_INCOMPLETE' : undefined}
              label={scannerCoach.label}
              message={scannerCoach.message}
            />
          );
        })()}

        <button
          type="button"
          onClick={() =>
            onFinish(
              Math.max(0.4, ratio),
              ratio >= 0.75
                ? 'بوس حقيقي! ورقتك قريبة بزّاف من 18/20 في الباك!'
                : 'عمل ممتاز! عرفت بالضبط واش لازم تزيد في المرة الجاية.',
              ratio < 0.75 ? 'BOSS_INCOMPLETE' : undefined,
            )
          }
          className="min-h-[48px] w-full rounded-xl bg-teal-700 px-5 py-3 text-base font-extrabold text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
        >
          تثبيت تقييم البوس ({proofChecks.length}/{drill.self_proof.length})
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* Isolated Context Banner + Official Timer */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 dark:border-amber-500/35 dark:bg-amber-500/10">
        <div>
          <span className="text-xs font-extrabold text-amber-900 dark:text-amber-300">
            وضع الورقة والقلم · {drill.points} نقاط · {drill.duration_min} دقيقة
          </span>
          <p className="mt-1 text-sm font-bold leading-relaxed text-stone-900 dark:text-white">
            السياق: {drill.context_ar}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3 py-2 text-sm font-extrabold text-white tabular-nums dark:bg-slate-800"
        >
          <Clock className="h-4 w-4 text-amber-400" aria-hidden="true" />
          <span>{formatClock(secLeft)}</span>
        </button>
      </div>

      {/* Supports + Instructions */}
      <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <span className="text-xs font-extrabold text-stone-500 dark:text-slate-400">
            السندات:
          </span>
          <ul className="mt-1 space-y-1 text-sm text-stone-800 dark:text-slate-200">
            {drill.supports_ar.map((sup, i) => (
              <li key={i}>• {sup}</li>
            ))}
          </ul>
        </div>
        <div className="border-t border-stone-200 pt-2.5 dark:border-slate-800">
          <span className="text-xs font-extrabold text-teal-800 dark:text-teal-300">
            التعليمات (حلّ على ورقتك):
          </span>
          <ul className="mt-1 space-y-1.5 text-sm font-extrabold text-stone-950 dark:text-white">
            {drill.instructions_ar.map((ins, i) => (
              <li key={i}>{ins}</li>
            ))}
          </ul>
        </div>
      </div>

      <DrillVisualCard drillId={drill.drill_id} />

      {/* 1 Rescue Lifeline: فكّكلي التعليمة */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setShowLifeline((v) => !v)}
          className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-extrabold text-stone-800 hover:bg-stone-100 dark:hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <ShieldAlert className="h-4 w-4 text-amber-600" aria-hidden="true" />
          <span>{showLifeline ? 'إخفاء النجدة' : 'نجدة: فكّكلي التعليمة'}</span>
        </button>

        <button
          type="button"
          onClick={() => setPhase('scanner')}
          className="min-h-[46px] flex-1 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
        >
          كمّلت على الورقة ← افتح الماسح ثنائي الألوان
        </button>
      </div>

      {showLifeline && (
        <CapitaineKunz
          event="tip"
          label="نجدة كوتش سينا"
          message={drill.lifeline_ar}
        />
      )}
    </div>
  );
}
