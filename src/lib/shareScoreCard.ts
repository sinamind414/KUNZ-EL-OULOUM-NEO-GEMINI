// src/lib/shareScoreCard.ts
// Generates a crisp 1080x1920 (9:16 Story) shareable PNG achievement card
// for Instagram Stories, TikTok, and WhatsApp ("شارك إنجازك").

export interface ShareCardPayload {
  studentName: string;
  wilayaNameAr: string;
  wilayaCode: string;
  rankTitleAr: string;
  rankSubtitleAr: string;
  leagueNameAr: string;
  estimatedGrade: number;
  streakDays: number;
  radarAverage: number;
  totalXp: number;
  daysUntilBac: number;
  wilayaRank: number;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function safeNumber(value: number, fallback = 0, min = 0, max = Number.POSITIVE_INFINITY): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function formatGradeValue(rawGrade: number): string {
  const clamped = safeNumber(rawGrade, 0, 0, 20);
  return Number.isInteger(clamped) ? `${clamped}` : clamped.toFixed(1);
}

function renderShareScoreCardCanvas(payload: ShareCardPayload): HTMLCanvasElement | null {
  const width = 1080;
  const height = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Rich deep emerald-to-slate editorial gradient background
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#042f2e');
  bgGrad.addColorStop(0.52, '#0f172a');
  bgGrad.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle geometric decorative rings
  ctx.save();
  ctx.strokeStyle = 'rgba(45, 212, 191, 0.14)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(width * 0.85, 240, 260, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(width * 0.14, height - 220, 300, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Use self-hosted fonts bundled in public/fonts/
  const fontStack = '"Noto Kufi Arabic", "Work Sans", system-ui, -apple-system, sans-serif';
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';

  // Top Brand Badge
  drawRoundedRect(ctx, 240, 110, 600, 82, 41);
  ctx.fillStyle = 'rgba(20, 184, 166, 0.18)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(45, 212, 191, 0.5)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#5eead4';
  ctx.font = `800 32px ${fontStack}`;
  ctx.fillText('كوتش سينا · BAC SVT الجزائر', width / 2, 163, 560);

  // Student Name + Wilaya (bounded maxWidth prevents clipping/overflow)
  const safeName = (payload.studentName || 'بطل الباك').trim().slice(0, 42) || 'بطل الباك';
  const safeWilayaRank = Math.round(safeNumber(payload.wilayaRank, 1, 1, 999999));
  const safeStreak = Math.round(safeNumber(payload.streakDays, 0, 0, 9999));
  const safeRadar = Math.round(safeNumber(payload.radarAverage, 0, 0, 100));
  const safeXp = Math.round(safeNumber(payload.totalXp, 0, 0, 9999999));
  const safeDays = Math.round(safeNumber(payload.daysUntilBac, 0, 0, 9999));

  ctx.fillStyle = '#ffffff';
  ctx.font = `900 58px ${fontStack}`;
  ctx.fillText(safeName, width / 2, 295, 920);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = `700 32px ${fontStack}`;
  ctx.fillText(
    `ولاية ${payload.wilayaNameAr || 'الجزائر'} (${payload.wilayaCode || '16'}) · المرتبة #${safeWilayaRank} · ${payload.leagueNameAr || ''}`,
    width / 2,
    356,
    940,
  );

  // Hero Estimated BAC Grade Card
  drawRoundedRect(ctx, 110, 425, 860, 430, 44);
  const heroGrad = ctx.createLinearGradient(110, 425, 970, 855);
  heroGrad.addColorStop(0, 'rgba(13, 148, 136, 0.30)');
  heroGrad.addColorStop(1, 'rgba(15, 23, 42, 0.85)');
  ctx.fillStyle = heroGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(45, 212, 191, 0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#99f6e4';
  ctx.font = `800 32px ${fontStack}`;
  ctx.fillText('معدّل البكالوريا التقديري في العلوم', width / 2, 505, 800);

  ctx.fillStyle = '#ffffff';
  ctx.font = `900 162px ${fontStack}`;
  const formattedGrade = formatGradeValue(payload.estimatedGrade);
  ctx.direction = 'ltr';
  ctx.fillText(`${formattedGrade} / 20`, width / 2, 685, 800);
  ctx.direction = 'rtl';

  // BAC Rank Pill inside Hero Card
  drawRoundedRect(ctx, 220, 735, 640, 82, 24);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#fde68a';
  ctx.font = `900 36px ${fontStack}`;
  ctx.fillText(`الرتبة: ${payload.rankTitleAr || 'مجتهد'}`, width / 2, 789, 590);

  // 3-Stat Grid
  const cardW = 266;
  const cardH = 240;
  const cardY = 915;
  const stats = [
    {
      x: 704,
      label: 'السلسلة اليومية',
      value: `${safeStreak}`,
      sub: 'يوم متتالي 🔥',
      color: '#fb923c',
    },
    {
      x: 407,
      label: 'الرادار العلمي',
      value: `${safeRadar}%`,
      sub: 'متوسط 7 مهارات',
      color: '#2dd4bf',
    },
    {
      x: 110,
      label: 'مجموع النقاط',
      value: `${safeXp}`,
      sub: 'نقطة XP ⚡',
      color: '#fbbf24',
    },
  ];

  for (const st of stats) {
    drawRoundedRect(ctx, st.x, cardY, cardW, cardH, 32);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const cx = st.x + cardW / 2;
    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 24px ${fontStack}`;
    ctx.fillText(st.label, cx, cardY + 58, cardW - 24);

    ctx.fillStyle = st.color;
    ctx.font = `900 68px ${fontStack}`;
    ctx.fillText(st.value, cx, cardY + 148, cardW - 24);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = `700 22px ${fontStack}`;
    ctx.fillText(st.sub, cx, cardY + 202, cardW - 24);
  }

  // Countdown Banner
  drawRoundedRect(ctx, 110, 1215, 860, 150, 32);
  ctx.fillStyle = 'rgba(244, 63, 94, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 113, 133, 0.45)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#fecdd3';
  ctx.font = `800 38px ${fontStack}`;
  ctx.fillText(
    `العدّ التنازلي للبكالوريا: باقي ${safeDays} يوم (J-${safeDays})`,
    width / 2,
    1288,
    820,
  );
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `700 26px ${fontStack}`;
  ctx.fillText('اصطد ← استغل ← اربط · 3 دقائق منهجية كل يوم', width / 2, 1340, 820);

  // Motivational Stamp & Footer
  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 30px ${fontStack}`;
  ctx.fillText(payload.rankSubtitleAr || '', width / 2, 1510, 920);

  drawRoundedRect(ctx, 210, 1640, 660, 112, 28);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 32px ${fontStack}`;
  ctx.fillText('تحدّاني في منهجية العلوم 3 ثانوي!', width / 2, 1708, 620);

  return canvas;
}

/** Renders the shareable 1080x1920 achievement story card onto a Canvas and returns a data URL. */
export function renderShareScoreCardToDataUrl(payload: ShareCardPayload): string {
  const canvas = renderShareScoreCardCanvas(payload);
  return canvas ? canvas.toDataURL('image/png') : '';
}

/** CSP-safe direct Blob renderer using canvas.toBlob() without fetch(dataUrl). */
export async function renderShareScoreCardToBlob(payload: ShareCardPayload): Promise<Blob | null> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback fonts
    }
  }
  const canvas = renderShareScoreCardCanvas(payload);
  if (!canvas) return null;
  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export function buildShareCaptionAr(payload: ShareCardPayload): string {
  const gradeStr = formatGradeValue(payload.estimatedGrade);
  const safeXp = Math.round(safeNumber(payload.totalXp, 0, 0, 9999999));
  const safeStreak = Math.round(safeNumber(payload.streakDays, 0, 0, 9999));
  const safeRank = Math.round(safeNumber(payload.wilayaRank, 1, 1, 999999));
  const safeDays = Math.round(safeNumber(payload.daysUntilBac, 0, 0, 9999));
  return `🎯 إنجازي في «كوتش سينا» لتحضير BAC SVT الجزائر:\n• المعدّل التقديري: ${gradeStr}/20\n• الرتبة: ${payload.rankTitleAr} (${safeXp} XP)\n• السلسلة: ${safeStreak} يوم متتالي 🔥\n• المرتبة #${safeRank} في ولاية ${payload.wilayaNameAr} (${payload.leagueNameAr})\n⏳ باقي ${safeDays} يوم للباك — اصطد ← استغل ← اربط!`;
}
