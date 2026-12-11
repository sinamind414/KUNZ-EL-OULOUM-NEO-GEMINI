// src/lib/ttsKey.ts
// Deterministic pure-JS normalization & 64-bit FNV-1a hash shared between
// the pre-generated offline MP3 pack generator and the browser TTS player.

export const CAPITAINE_WELCOME_TEXT =
  'أنا **كوتش سينا**، مُرشدك في علوم الطبيعة والحياة — من أول سؤال إلى ليلة البكالوريا.\n\nلن أعطيك الجواب جاهزًا: سأسألك، وأشير إلى الوثيقة التي تنظر إليها، وأنتظر **دليلك**. وإذا لم تأتِ بدليل، لن أُغلق لك التمرين.\n\nلا نبدأ بالمنهج كله. ابدأ بأصغر خطوة: اختر مجالاً، أو اكتب مفهومًا واحدًا لم تفهمه.';

export function normalizeTtsText(raw: string): string {
  return raw
    .replace(/\r?\n+/g, '، ')
    .replace(/[←→⟶⟵]/g, '، ثم ')
    .replace(/[·•|]/g, '، ')
    .replace(/[*#_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 2200);
}

/**
 * Deterministic 64-bit (16 hex chars) FNV-1a dual-lane hash of normalized Arabic text.
 * Identical across Node.js build scripts and all browsers (no crypto polyfill needed).
 */
export function ttsTextHash(raw: string): string {
  const norm = normalizeTtsText(raw);
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5 ^ 0x9e3779b9;
  for (let i = 0; i < norm.length; i++) {
    const c = norm.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c ^ ((i + 1) & 0xff);
    h2 = Math.imul(h2, 0x01000193);
  }
  const p1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const p2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${p1}${p2}`;
}

export function buildGoldSummarySpeechText(input: {
  titleAr: string;
  summary: {
    missionAr: string;
    mechanismAr: string[];
    evidenceAr: string;
  };
}): string {
  return [
    input.titleAr,
    input.summary.missionAr,
    ...input.summary.mechanismAr,
    input.summary.evidenceAr,
  ]
    .filter(Boolean)
    .join('، ');
}

function formatSpeechPoints(val: number): string {
  const rounded = Math.round(val * 100) / 100;
  return Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(2).replace(/0$/, '');
}

export function buildMorafikExerciseSpeechText(exercise: {
  rubricItems: Array<{
    labelAr: string;
    points: number;
    modelTextAr: string;
  }>;
}): string {
  return exercise.rubricItems
    .map(
      (item, idx) =>
        `العنصر ${idx + 1}، ${item.labelAr}، العلامة ${formatSpeechPoints(item.points)} نقطة. ${item.modelTextAr}`,
    )
    .join(' ');
}
