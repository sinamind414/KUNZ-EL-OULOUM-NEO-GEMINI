// src/components/ParentsWhatsappPitchCard.tsx
// High-conversion Algerian Parents WhatsApp card (890 DA / Pack Trio) inside the paywall.
// Uses native <a href="https://wa.me/?text=..."> (never window.open) + 1-click copy + live preview.

import { useMemo, useState } from 'react';
import { Check, ChevronDown, Copy, MessageCircle } from 'lucide-react';
import {
  ANNUAL_PLAN_PRICE_DZD,
  TRIO_PLAN_PRICE_DZD,
  formatDzd,
  type SubscriptionOfferId,
} from '../lib/subscriptionEngine';
import {
  buildParentsWhatsappMessageAr,
  buildParentsWhatsappUrl,
} from '../lib/parentsWhatsappShare';

interface ParentsWhatsappPitchCardProps {
  offerId: SubscriptionOfferId;
  requestedUnitTitleAr?: string | null;
}

export function ParentsWhatsappPitchCard({
  offerId,
  requestedUnitTitleAr,
}: ParentsWhatsappPitchCardProps) {
  const [copied, setCopied] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const messageAr = useMemo(
    () =>
      buildParentsWhatsappMessageAr({
        offerId,
        requestedUnitTitleAr,
      }),
    [offerId, requestedUnitTitleAr],
  );

  const whatsappUrl = useMemo(
    () => buildParentsWhatsappUrl(messageAr),
    [messageAr],
  );

  const priceLabel =
    offerId === 'trio'
      ? formatDzd(TRIO_PLAN_PRICE_DZD)
      : formatDzd(ANNUAL_PLAN_PRICE_DZD);

  const handleCopyMessage = async () => {
    try {
      if (
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === 'function'
      ) {
        await navigator.clipboard.writeText(messageAr);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = messageAr;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
    } catch {
      // Graceful fallback inside restricted preview iframes
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2800);
  };

  return (
    <div
      data-testid="parents-whatsapp-pitch-card"
      className="mt-3.5 space-y-2.5 rounded-2xl border border-emerald-300/80 bg-emerald-50/70 p-3.5 text-right dark:border-emerald-500/35 dark:bg-emerald-950/25"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <p className="text-xs font-extrabold text-emerald-950 dark:text-emerald-200">
            ما عندكش بطاقة ذهبية أو بريدي موب؟ اطلب التفعيل من ولي أمرك بضغطة واحدة
          </p>
          <p className="mt-0.5 text-[11px] leading-relaxed font-medium text-emerald-900/85 dark:text-emerald-300/90">
            رسالة جاهزة ومقنعة تشرح للأب أو الأم أن {priceLabel} تغطي الموسم كامل حتى الباك (أقل من حصة دروس خصوصية).
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="parents-whatsapp-send-link"
          className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-emerald-700 sm:flex-none dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
        >
          <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>أرسل للأولياء عبر WhatsApp ({priceLabel})</span>
        </a>

        <button
          type="button"
          data-testid="parents-whatsapp-copy-btn"
          onClick={() => void handleCopyMessage()}
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-extrabold text-emerald-900 transition-colors hover:bg-emerald-50 dark:border-emerald-500/40 dark:bg-slate-900 dark:text-emerald-200 dark:hover:bg-slate-800"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span data-testid="parents-whatsapp-copied-msg">تم نسخ رسالة الولي</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>نسخ الرسالة</span>
            </>
          )}
        </button>

        <button
          type="button"
          aria-expanded={previewOpen}
          data-testid="parents-whatsapp-preview-toggle"
          onClick={() => setPreviewOpen((v) => !v)}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-extrabold text-emerald-800 hover:underline dark:text-emerald-300"
        >
          <span>معاينة النص</span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${previewOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {previewOpen && (
        <div
          data-testid="parents-whatsapp-preview-box"
          className="whitespace-pre-line rounded-xl border border-emerald-200/90 bg-white/95 p-3 text-[11px] leading-relaxed font-medium text-stone-700 dark:border-emerald-500/30 dark:bg-slate-900 dark:text-slate-200"
        >
          {messageAr}
        </div>
      )}
    </div>
  );
}
