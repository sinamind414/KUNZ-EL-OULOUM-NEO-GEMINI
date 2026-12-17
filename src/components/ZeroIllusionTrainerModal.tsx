// src/components/ZeroIllusionTrainerModal.tsx
// Interactive trainer modal for:
// - Palier 1: ONEC Verb Duels (حلل ≠ فسر, استنتج ≠ استخرج, قارن ≠ بيّن, استدل ≠ اشرح)
//             with side-by-side 0.25/2 vs 2/2 ONEC comparison!
// - Palier 3: Chameleon Unseen BAC Situations (الوضعية المشكل غير المألوفة)
// - Pont YouTube: 3-Minute Post-Video Quick Check (incl. free المناعة & الطاقة samples!)

import { useRef, useState } from 'react';
import { useModalEscape } from '../hooks/useModalEscape';
import {
  ArrowLeft,
  CheckCircle2,
  FlaskConical,
  Play,
  Swords,
  X,
  XCircle,
} from 'lucide-react';
import { CaptainAvatar, CaptainSpeech } from './CaptainCoach';
import {
  CHAMELEON_SITUATIONS,
  VERB_DUEL_CHALLENGES,
  YOUTUBE_BRIDGE_CHECKS,
  loadZeroIllusionProgress,
  saveZeroIllusionProgress,
} from '../lib/zeroIllusionEngine';
import { ManhadjiyaVisualDocumentCard } from './ManhadjiyaVisualDocumentCard';
import { getZeroIllusionVisual } from '../lib/manhadjiyaP0Visuals';

export type ZeroIllusionModalMode = 'verb_duels' | 'chameleon' | 'youtube_bridge';

interface ZeroIllusionTrainerModalProps {
  mode: ZeroIllusionModalMode | null;
  initialItemId?: string;
  onClose: () => void;
  onProgressChanged?: () => void;
}

export function ZeroIllusionTrainerModal({
  mode,
  initialItemId,
  onClose,
  onProgressChanged,
}: ZeroIllusionTrainerModalProps) {
  const [idx, setIdx] = useState(() => {
    if (mode === 'youtube_bridge' && initialItemId) {
      const found = YOUTUBE_BRIDGE_CHECKS.findIndex((c) => c.id === initialItemId);
      return found >= 0 ? found : 0;
    }
    return 0;
  });
  const [pickedId, setPickedId] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  useModalEscape(mode !== null, onClose, dialogRef);

  if (!mode) return null;

  const isDuels = mode === 'verb_duels';
  const isChameleon = mode === 'chameleon';
  const isYoutube = mode === 'youtube_bridge';

  const total = isDuels
    ? VERB_DUEL_CHALLENGES.length
    : isChameleon
      ? CHAMELEON_SITUATIONS.length
      : YOUTUBE_BRIDGE_CHECKS.length;

  const safeIdx = Math.min(Math.max(0, idx), total - 1);

  const duel = isDuels ? VERB_DUEL_CHALLENGES[safeIdx] : null;
  const chameleon = isChameleon ? CHAMELEON_SITUATIONS[safeIdx] : null;
  const yt = isYoutube ? YOUTUBE_BRIDGE_CHECKS[safeIdx] : null;

  const handlePick = (optionId: string, isCorrect: boolean) => {
    if (pickedId !== null) return;
    setPickedId(optionId);
    if (isCorrect) {
      const z = loadZeroIllusionProgress();
      if (duel && !z.verbDuelsPassedIds.includes(duel.id)) {
        saveZeroIllusionProgress({
          ...z,
          verbDuelsPassedIds: [...z.verbDuelsPassedIds, duel.id],
        });
        onProgressChanged?.();
      } else if (chameleon && !z.chameleonPassedIds.includes(chameleon.id)) {
        saveZeroIllusionProgress({
          ...z,
          chameleonPassedIds: [...z.chameleonPassedIds, chameleon.id],
        });
        onProgressChanged?.();
      } else if (yt && !z.youtubeChecksPassedIds.includes(yt.id)) {
        saveZeroIllusionProgress({
          ...z,
          youtubeChecksPassedIds: [...z.youtubeChecksPassedIds, yt.id],
        });
        onProgressChanged?.();
      }
    }
  };

  const handleNext = () => {
    setPickedId(null);
    if (safeIdx + 1 < total) {
      setIdx(safeIdx + 1);
    } else {
      onClose();
    }
  };

  const titleAr = isDuels
    ? 'المستوى 1 · مبارزات الأفعال الأدائية (ONEC)'
    : isChameleon
      ? 'المستوى 3 · تحدّي «كاميليون» (وضعيات مشكل جديدة)'
      : 'جسر اليوتيوب · اختبر روحك بعد الفيديو (3 دقائق)';

  const HeaderIcon = isDuels ? Swords : isChameleon ? FlaskConical : Play;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={titleAr}
      data-testid={`zero-illusion-modal-${mode}`}
      dir="rtl"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="flex max-h-[94dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-stone-200 bg-[#FAFAF9] shadow-2xl sm:rounded-3xl dark:border-slate-700 dark:bg-slate-950">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-stone-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex min-w-0 items-center gap-2.5">
            <CaptainAvatar size="sm" portrait className="rounded-full" />
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1 text-[11px] font-black text-teal-700 dark:text-teal-400">
                <HeaderIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {safeIdx + 1} / {total}
                </span>
              </p>
              <h2 className="truncate text-xs font-black text-stone-950 sm:text-sm dark:text-white">
                {titleAr}
              </h2>
            </div>
          </div>

          <button
            type="button"
            data-testid="zero-illusion-modal-close"
            onClick={onClose}
            aria-label="إغلاق"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-4 py-4">
          {/* MODE 1: VERB DUELS */}
          {duel && (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-black text-amber-950 dark:bg-amber-500/20 dark:text-amber-200">
                  ⚔️ {duel.pairLabelAr}
                </span>
                <span className="text-[11px] font-bold text-stone-500 dark:text-slate-400">
                  الفعل المطلوب: {duel.askedVerbAr}
                </span>
              </div>

              <div className="rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs leading-[1.9] font-bold text-stone-800 dark:text-slate-200">
                  {duel.scenarioAr}
                </p>
              </div>

              <ManhadjiyaVisualDocumentCard
                bundle={getZeroIllusionVisual(duel.id)}
                compact
                testId="zero-duel-visual-doc"
              />

              <div className="space-y-2">
                {duel.options.map((opt) => {
                  const revealed = pickedId !== null;
                  const isSelected = pickedId === opt.id;
                  const style = !revealed
                    ? 'border-stone-200 bg-white text-stone-900 hover:border-teal-400 dark:border-slate-700 dark:bg-slate-900 dark:text-white'
                    : opt.isCorrect
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-100'
                      : isSelected
                        ? 'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-950/40 dark:text-rose-100'
                        : 'border-stone-200 bg-stone-50 opacity-70 dark:border-slate-800 dark:bg-slate-900/50';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`verb-duel-opt-${opt.id}`}
                      disabled={revealed}
                      onClick={() => handlePick(opt.id, opt.isCorrect)}
                      className={`flex w-full cursor-pointer items-start gap-2 rounded-2xl border p-3 text-right text-xs leading-relaxed font-bold transition-all ${style}`}
                    >
                      {revealed && opt.isCorrect ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      ) : revealed && isSelected ? (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                      ) : null}
                      <span>{opt.labelAr}</span>
                    </button>
                  );
                })}
              </div>

              {pickedId && (
                <div className="space-y-3">
                  <CaptainSpeech
                    tone={
                      duel.options.find((o) => o.id === pickedId)?.isCorrect
                        ? 'success'
                        : 'trap'
                    }
                    label="حكم كوتش سينا · باريم ONEC"
                    message={
                      duel.options.find((o) => o.id === pickedId)?.explanationAr ?? ''
                    }
                  />

                  {/* Side-by-side 0.25/2 vs 2/2 ONEC comparison */}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-3 text-xs dark:border-rose-500/35 dark:bg-rose-950/30">
                      <p className="font-black text-rose-800 dark:text-rose-300">
                        ✗ إجابة بـ 0.25 / 2 (فخّ شائع)
                      </p>
                      <p className="mt-1 leading-relaxed font-medium text-rose-950 dark:text-rose-100">
                        {duel.weakAnswer025Ar}
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 text-xs dark:border-emerald-500/35 dark:bg-emerald-950/30">
                      <p className="font-black text-emerald-800 dark:text-emerald-300">
                        ✓ إجابة بـ 2 / 2 (باريم ONEC)
                      </p>
                      <p className="mt-1 leading-relaxed font-medium text-emerald-950 dark:text-emerald-100">
                        {duel.strongAnswer2Ar}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid="zero-illusion-next-btn"
                    onClick={handleNext}
                    className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-black text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
                  >
                    <span>{safeIdx + 1 < total ? 'المبارزة التالية' : 'إنهاء المبارزات'}</span>
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                </div>
              )}
            </>
          )}

          {/* MODE 2: CHAMELEON UNSEEN BAC SITUATION */}
          {chameleon && (
            <>
              <div className="space-y-1">
                <span className="inline-block rounded-lg bg-violet-100 px-2.5 py-1 text-[11px] font-black text-violet-900 dark:bg-violet-500/20 dark:text-violet-200">
                  🦎 {chameleon.unitBadgeAr}
                </span>
                <p className="text-xs font-black text-stone-900 dark:text-white">
                  {chameleon.unseenAgentAr}
                </p>
              </div>

              <div className="space-y-2 rounded-2xl border border-stone-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900">
                <p className="leading-relaxed font-medium text-stone-700 dark:text-slate-300">
                  {chameleon.contextAr}
                </p>
                <div className="whitespace-pre-line rounded-xl bg-stone-100 p-2.5 leading-relaxed font-bold text-stone-900 dark:bg-slate-800 dark:text-slate-100">
                  {chameleon.dataAr}
                </div>
                <p className="font-black text-teal-800 dark:text-teal-300">
                  {chameleon.questionAr}
                </p>
              </div>

              <ManhadjiyaVisualDocumentCard
                bundle={getZeroIllusionVisual(chameleon.id)}
                compact
                testId="zero-chameleon-visual-doc"
              />

              <div className="space-y-2">
                {chameleon.options.map((opt) => {
                  const revealed = pickedId !== null;
                  const isSelected = pickedId === opt.id;
                  const style = !revealed
                    ? 'border-stone-200 bg-white text-stone-900 hover:border-violet-400 dark:border-slate-700 dark:bg-slate-900 dark:text-white'
                    : opt.isCorrect
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-100'
                      : isSelected
                        ? 'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-950/40 dark:text-rose-100'
                        : 'border-stone-200 bg-stone-50 opacity-70 dark:border-slate-800 dark:bg-slate-900/50';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`chameleon-opt-${opt.id}`}
                      disabled={revealed}
                      onClick={() => handlePick(opt.id, opt.isCorrect)}
                      className={`flex w-full cursor-pointer items-start gap-2 rounded-2xl border p-3 text-right text-xs leading-relaxed font-bold transition-all ${style}`}
                    >
                      <span>{opt.textAr}</span>
                    </button>
                  );
                })}
              </div>

              {pickedId && (
                <div className="space-y-3">
                  <CaptainSpeech
                    tone={
                      chameleon.options.find((o) => o.id === pickedId)?.isCorrect
                        ? 'success'
                        : 'trap'
                    }
                    label="كوتش سينا · اختبار الوضعية غير المألوفة"
                    message={
                      chameleon.options.find((o) => o.id === pickedId)?.reasonAr ?? ''
                    }
                  />
                  <button
                    type="button"
                    data-testid="zero-illusion-next-btn"
                    onClick={handleNext}
                    className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-xs font-black text-white hover:bg-violet-800 dark:bg-violet-500 dark:text-slate-950"
                  >
                    <span>{safeIdx + 1 < total ? 'الوضعية الجديدة التالية' : 'إنهاء تحدّي كاميليون'}</span>
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                </div>
              )}
            </>
          )}

          {/* MODE 3: YOUTUBE POST-VIDEO QUICK CHECK */}
          {yt && (
            <>
              <div className="flex flex-wrap items-center gap-1.5">
                {YOUTUBE_BRIDGE_CHECKS.map((item, i) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setIdx(i);
                      setPickedId(null);
                    }}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                      i === safeIdx
                        ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-500 dark:text-slate-950'
                        : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    {item.unitTitleAr}
                  </button>
                ))}
              </div>

              <div className="rounded-2xl border border-stone-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900">
                <p className="font-extrabold text-teal-700 dark:text-teal-400">
                  {yt.promptAr}
                </p>
                <p className="mt-2 text-sm leading-relaxed font-black text-stone-950 dark:text-white">
                  {yt.questionAr}
                </p>
              </div>

              <div className="space-y-2">
                {yt.options.map((opt) => {
                  const revealed = pickedId !== null;
                  const isSelected = pickedId === opt.id;
                  const style = !revealed
                    ? 'border-stone-200 bg-white text-stone-900 hover:border-teal-400 dark:border-slate-700 dark:bg-slate-900 dark:text-white'
                    : opt.isCorrect
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-100'
                      : isSelected
                        ? 'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-400 dark:bg-rose-950/40 dark:text-rose-100'
                        : 'border-stone-200 bg-stone-50 opacity-70 dark:border-slate-800 dark:bg-slate-900/50';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`yt-check-opt-${opt.id}`}
                      disabled={revealed}
                      onClick={() => handlePick(opt.id, opt.isCorrect)}
                      className={`flex w-full cursor-pointer items-start gap-2 rounded-2xl border p-3 text-right text-xs leading-relaxed font-bold transition-all ${style}`}
                    >
                      <span>{opt.textAr}</span>
                    </button>
                  );
                })}
              </div>

              {pickedId && (
                <div className="space-y-3">
                  <CaptainSpeech
                    tone={
                      yt.options.find((o) => o.id === pickedId)?.isCorrect
                        ? 'success'
                        : 'trap'
                    }
                    label="كوتش سينا · نتيجة الاختبار بعد الفيديو"
                    message={yt.options.find((o) => o.id === pickedId)?.feedbackAr ?? ''}
                  />
                  <button
                    type="button"
                    data-testid="zero-illusion-next-btn"
                    onClick={handleNext}
                    className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-black text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
                  >
                    <span>{safeIdx + 1 < total ? 'اختبر الوحدة التالية' : 'إغلاق'}</span>
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
