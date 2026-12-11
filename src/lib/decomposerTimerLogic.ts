// src/lib/decomposerTimerLogic.ts
// Pure countdown timer helpers for «وضع تفكيك التعليمات» in ManhadjiyaView.
// Encourages students to decompose BAC instructions within an ideal time window
// while allowing Capitaine Kunz to pause, resume, or reset the timer at any moment.

export const DECOMPOSER_IDEAL_SECONDS = 45;

export type CountdownUrgency = 'calm' | 'warning' | 'expired';

export function formatCountdownMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getCountdownUrgency(
  remainingSeconds: number,
  totalSeconds = DECOMPOSER_IDEAL_SECONDS,
): CountdownUrgency {
  if (remainingSeconds <= 0) return 'expired';
  const warningThreshold = Math.min(15, Math.max(5, Math.floor(totalSeconds * 0.35)));
  if (remainingSeconds <= warningThreshold) return 'warning';
  return 'calm';
}

export function tickCountdown(remainingSeconds: number, isRunning: boolean): number {
  if (!isRunning || remainingSeconds <= 0) {
    return Math.max(0, Math.floor(remainingSeconds));
  }
  return Math.max(0, Math.floor(remainingSeconds) - 1);
}

export function buildCaptainTimerStatusAr(params: {
  remainingSeconds: number;
  totalSeconds: number;
  isPaused: boolean;
  pauseReasonAr?: string | null;
}): string {
  const { remainingSeconds, totalSeconds, isPaused, pauseReasonAr } = params;

  if (remainingSeconds <= 0) {
    return 'انتهى الوقت المثالي (00:00)! أعد تشغيل المؤقت وتدرّب على رصد الفعل الإجرائي في أقل من 45 ثانية.';
  }

  if (isPaused) {
    return (
      pauseReasonAr ??
      'أوقف كوتش سينا المؤقت مؤقتاً لتفكّر بهدوء في الفعل الإجرائي — اضغط «استئناف» للمتابعة.'
    );
  }

  const urgency = getCountdownUrgency(remainingSeconds, totalSeconds);
  if (urgency === 'warning') {
    return `أسرع يا بطل! بقيت ${remainingSeconds} ثانية فقط لإتمام تفكيك التعليمة ضمن الوقت المثالي.`;
  }

  return `الوقت المثالي لتفكيك التعليمة: حدّد الفعل الإجرائي والسند بدقّة قبل انتهاء المؤقت!`;
}
