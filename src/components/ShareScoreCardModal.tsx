// src/components/ShareScoreCardModal.tsx
// "شارك إنجازك" — Generates a crisp 1080x1920 Story PNG card for Instagram, TikTok & WhatsApp
// with student's streak, estimated BAC grade (/20), BAC rank, wilaya rank & countdown,
// featuring a celebratory radial particle burst & card shimmer on successful export.

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Check, CheckCircle2, Copy, Download, Share2, Sparkles, X } from 'lucide-react';
import {
  buildShareCaptionAr,
  renderShareScoreCardToBlob,
  renderShareScoreCardToDataUrl,
  type ShareCardPayload,
} from '../lib/shareScoreCard';
import {
  SHARE_BURST_TOTAL_DURATION_MS,
  generateCelebrationBurstParticles,
} from '../lib/shareCardBurstPhysics';

interface ShareScoreCardModalProps {
  isOpen: boolean;
  payload: ShareCardPayload;
  onClose: () => void;
}

export function ShareScoreCardModal({
  isOpen,
  payload,
  onClose,
}: ShareScoreCardModalProps) {
  const [imageUrl, setImageUrl] = useState<string>('');
  const [feedbackAr, setFeedbackAr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [burstNonce, setBurstNonce] = useState(0);
  const [isCelebrating, setIsCelebrating] = useState(false);
  const [exportCount, setExportCount] = useState(0);
  const celebrationTimerRef = useRef<number | null>(null);

  const captionAr = useMemo(() => buildShareCaptionAr(payload), [payload]);

  const burstParticles = useMemo(
    () => (burstNonce > 0 ? generateCelebrationBurstParticles(burstNonce, 32) : []),
    [burstNonce],
  );

  const triggerExportCelebration = useCallback(() => {
    if (celebrationTimerRef.current !== null) {
      window.clearTimeout(celebrationTimerRef.current);
    }
    setBurstNonce((prev) => prev + 1);
    setExportCount((prev) => prev + 1);
    setIsCelebrating(true);
    celebrationTimerRef.current = window.setTimeout(() => {
      setIsCelebrating(false);
      celebrationTimerRef.current = null;
    }, SHARE_BURST_TOTAL_DURATION_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (celebrationTimerRef.current !== null) {
        window.clearTimeout(celebrationTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setFeedbackAr(null);
    setCopied(false);
    setIsCelebrating(false);

    // Paint immediately so the preview appears with zero latency
    const initialUrl = renderShareScoreCardToDataUrl(payload);
    if (initialUrl) {
      setImageUrl(initialUrl);
    }

    const refreshWithFonts = async () => {
      if (typeof document !== 'undefined' && 'fonts' in document) {
        try {
          await Promise.race([
            document.fonts.ready,
            new Promise((resolve) => window.setTimeout(resolve, 1200)),
          ]);
        } catch {
          // Proceed with fallback fonts
        }
      }
      if (!active) return;
      const url = renderShareScoreCardToDataUrl(payload);
      if (url) setImageUrl(url);
    };
    void refreshWithFonts();
    return () => {
      active = false;
    };
  }, [isOpen, payload]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleDownloadPng = () => {
    if (!imageUrl) return;
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `kunz-bac-story-${payload.wilayaCode}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    triggerExportCelebration();
    setFeedbackAr(
      'تم تصدير وتحميل صورة الستوري بجودة عالية (9:16) — جاهزة للنشر على إنستغرام وتيك توك وواتساب!',
    );
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(captionAr);
      setCopied(true);
      triggerExportCelebration();
      setFeedbackAr('تم نسخ نص الإنجاز — الصقه مباشرة في ستوري أو رسالة واتساب.');
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setFeedbackAr('تعذّر النسخ التلقائي — يمكنك تحميل صورة الستوري مباشرة.');
    }
  };

  const handleNativeShare = async () => {
    try {
      if (navigator.share) {
        const blob = await renderShareScoreCardToBlob(payload);
        if (blob) {
          const file = new File([blob], `kunz-bac-story-${payload.wilayaCode}.png`, {
            type: 'image/png',
          });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: 'إنجازي في كوتش سينا — BAC SVT',
              text: captionAr,
              files: [file],
            });
            triggerExportCelebration();
            setFeedbackAr('تمت مشاركة بطاقة إنجازك بنجاح!');
            return;
          }
        }
        await navigator.share({
          title: 'إنجازي في كوتش سينا — BAC SVT',
          text: captionAr,
        });
        triggerExportCelebration();
        setFeedbackAr('تمت مشاركة إنجازك بنجاح!');
        return;
      }
    } catch {
      // User canceled or Web Share unsupported — fall back gracefully to PNG download
    }
    handleDownloadPng();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="مشاركة بطاقة إنجازك"
      data-testid="share-score-card-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-stone-200 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4.5 w-4.5 text-amber-500" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-extrabold text-stone-950 dark:text-white">
                شارك إنجازك · بطاقة ستوري جاهزة للنشر
              </h2>
              <p className="text-[11px] font-medium text-stone-500 dark:text-slate-400">
                صورة 9:16 لـ Instagram وTikTok وWhatsApp تعرض سلسلتك ومعدّلك ورتبتك
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="close-share-modal-btn"
            onClick={onClose}
            aria-label="إغلاق نافذة المشاركة"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Live 9:16 Card Preview + Celebratory Particle Burst Stage */}
        <div className="flex-1 overflow-y-auto px-5 py-6">
          <div className="relative mx-auto flex w-full max-w-[340px] items-center justify-center py-2">
            {/* Radial Particle Burst Overlay (GPU compositor-only, hidden on prefers-reduced-motion) */}
            <div
              data-testid="share-card-particle-burst"
              data-burst-active={isCelebrating ? 'true' : 'false'}
              data-burst-nonce={burstNonce}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 overflow-visible motion-reduce:hidden"
            >
              {isCelebrating &&
                burstParticles.map((p) => {
                  const particleStyle = {
                    left: `${p.originX}%`,
                    top: `${p.originY}%`,
                    width: `${p.widthPx}px`,
                    height: `${p.heightPx}px`,
                    backgroundColor: p.color,
                    animationDelay: `${p.delayMs}ms`,
                    animationDuration: `${p.durationMs}ms`,
                    '--burst-tx': `${p.tx}px`,
                    '--burst-ty': `${p.ty}px`,
                    '--burst-rot': `${p.rotationDeg}deg`,
                  } as CSSProperties;

                  const shapeClass =
                    p.shape === 'circle'
                      ? 'rounded-full'
                      : p.shape === 'diamond'
                        ? 'rounded-[2px] rotate-45'
                        : p.shape === 'spark'
                          ? 'rounded-full'
                          : 'rounded-[2px]';

                  return (
                    <span
                      key={p.id}
                      style={particleStyle}
                      className={`share-burst-particle absolute block ${shapeClass}`}
                    />
                  );
                })}
            </div>

            {/* Score Card Preview Frame with Pop + Ring + Shimmer on Successful Export */}
            <div
              key={isCelebrating ? `celebrating-${burstNonce}` : 'idle'}
              data-testid="share-card-preview-frame"
              data-export-celebrating={isCelebrating ? 'true' : 'false'}
              data-export-count={exportCount}
              className={`relative z-10 w-full max-w-[260px] rounded-2xl transition-shadow duration-300 ${
                isCelebrating
                  ? 'share-card-celebrate-pop shadow-xl ring-2 ring-emerald-500/70 dark:ring-teal-400/75'
                  : 'shadow-lg'
              }`}
            >
              {/* Expanding Celebratory Halo Ring */}
              {isCelebrating && (
                <span
                  aria-hidden="true"
                  className="share-card-ring-expand pointer-events-none absolute -inset-1.5 rounded-[20px] border-2 border-amber-400/80 motion-reduce:hidden dark:border-teal-300/80"
                />
              )}

              <div className="relative overflow-hidden rounded-2xl border border-stone-200 dark:border-slate-700">
                {imageUrl ? (
                  <img
                    data-testid="share-card-preview-img"
                    src={imageUrl}
                    alt="معاينة بطاقة إنجاز كوتش سينا للستوري"
                    className="block h-auto w-full"
                  />
                ) : (
                  <div className="flex aspect-[9/16] items-center justify-center bg-slate-900 text-xs font-bold text-slate-300">
                    جارٍ تجهيز بطاقة الإنجاز...
                  </div>
                )}

                {/* Diagonal Celebratory Light Sheen Sweep */}
                {isCelebrating && (
                  <span
                    aria-hidden="true"
                    className="share-card-shimmer-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/50 to-transparent motion-reduce:hidden"
                  />
                )}
              </div>
            </div>
          </div>

          {feedbackAr && (
            <div
              role="status"
              data-testid="share-card-feedback"
              className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-center text-xs font-bold text-emerald-900 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>{feedbackAr}</span>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 border-t border-stone-200 bg-stone-50/70 px-4 py-3 sm:flex-nowrap dark:border-slate-800 dark:bg-slate-950/60">
          <button
            type="button"
            data-testid="share-download-png-btn"
            onClick={handleDownloadPng}
            className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-extrabold text-white transition-colors hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>تحميل الستوري (PNG)</span>
          </button>

          <button
            type="button"
            data-testid="share-native-btn"
            onClick={handleNativeShare}
            className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-400/60 bg-amber-50 px-3.5 py-2 text-xs font-extrabold text-amber-950 transition-colors hover:bg-amber-100 dark:border-amber-400/40 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25"
          >
            <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>مشاركة مباشرة</span>
          </button>

          <button
            type="button"
            data-testid="share-copy-caption-btn"
            onClick={handleCopyCaption}
            className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-extrabold text-stone-700 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {copied ? (
              <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{copied ? 'نُسخ!' : 'نسخ النص'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
