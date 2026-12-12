// src/lib/parentsWhatsappShare.ts
// Pure Algerian Parents WhatsApp Pitch Generator for "كنز العلوم" (890 DA Season Pass / 2,250 DA Pack Trio).
// In Algeria, 17-18yo BAC students usually ask a parent to pay via BaridiMob / Edahabia / CCP.

import {
  ANNUAL_PLAN_PRICE_DZD,
  TRIO_PLAN_PRICE_DZD,
  TRIO_PRICE_PER_STUDENT_DZD,
  formatDzd,
  type SubscriptionOfferId,
} from './subscriptionEngine';

export interface ParentsWhatsappPitchInput {
  offerId: SubscriptionOfferId;
  requestedUnitTitleAr?: string | null;
  streamLabelAr?: string;
}

/**
 * Generates a respectful, reassuring Arabic message ready for a BAC student
 * to send to their parent on WhatsApp explaining the 890 DA all-inclusive offer.
 */
export function buildParentsWhatsappMessageAr(
  input: ParentsWhatsappPitchInput,
): string {
  const isTrio = input.offerId === 'trio';
  const streamLine = input.streamLabelAr
    ? ` (${input.streamLabelAr})`
    : ' (بكالوريا علوم تجريبية 3AS)';
  const unitNote = input.requestedUnitTitleAr
    ? `\nحالياً أحتاج فتح وحدة «${input.requestedUnitTitleAr}» وبقية وحدات المنهاج.`
    : '';

  if (isTrio) {
    return [
      'السلام عليكم 🌿',
      `أستعمل تطبيق «كوتش سينا» لتحضير بكالوريا علوم الطبيعة${streamLine} — موافق للمنهاج الرسمي الجزائري، فيه المنهجية التفاعلية الكاملة، مختبر التقنيات، والباكالوريات التجريبية ويعمل بدون إنترنت.`,
      unitNote.trim(),
      `فيه باقة ثلاثي بـ ${formatDzd(TRIO_PLAN_PRICE_DZD)} لـ 3 تلاميذ (يعني ${formatDzd(TRIO_PRICE_PER_STUDENT_DZD)} فقط لكل تلميذ لموسم البكالوريا كامل حتى نهاية جوان — بدل دروس خصوصية بأكثر من 2000 دج شهرياً).`,
      'الدفع متوفر عبر بريدي موب (BaridiMob) أو البطاقة الذهبية أو CCP.',
      'ممكن نفعّلو الاشتراك باش نكمّل المراجعة بكل الوحدات؟ جزاكم الله خيراً 🙏',
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  return [
    'السلام عليكم 🌿',
    `أستعمل تطبيق «كوتش سينا» لتحضير بكالوريا علوم الطبيعة${streamLine} — موافق للمنهاج الرسمي الجزائري، فيه شرح الوحدات الـ 11، المنهجية الرسمية (ONEC)، ومختبر التقنيات ويعمل بدون إنترنت.`,
    unitNote.trim(),
    `الاشتراك الشامل للموسم كامل (حتى نهاية جوان بعد الباك) سعره ${formatDzd(ANNUAL_PLAN_PRICE_DZD)} فقط — دفعة واحدة تُغطي كل موسم البكالوريا (أقل بكثير من حصة واحدة في الدروس الخصوصية).`,
    'الدفع سهل وآمن عبر بريدي موب (BaridiMob) أو البطاقة الذهبية أو CCP.',
    'ممكن تساعدوني نفعّل الاشتراك باش نفتح كل الوحدات ونحضّر مليح للباك؟ جزاكم الله خيراً 🙏',
  ]
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Builds a clean, URL-encoded WhatsApp share link (`https://wa.me/?text=...`)
 * safe for `<a href target="_blank" rel="noopener noreferrer">`.
 */
export function buildParentsWhatsappUrl(messageAr: string): string {
  const trimmed = messageAr.trim();
  return `https://wa.me/?text=${encodeURIComponent(trimmed)}`;
}
