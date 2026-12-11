// src/data/captainVoiceReactions.ts
// 24 concise, expressive 100% offline Arabic Captain reaction clips triggered
// automatically whenever a Capitaine Kunz reaction bubble appears (good answer,
// trap/wrong answer, specialized methodology trap, or challenge completion).

export type CaptainReactionCategory =
  | 'success'
  | 'trap'
  | 'trap_specific'
  | 'complete_win'
  | 'complete_retry';

export interface CaptainReactionClip {
  id: string;
  slug: string;
  url: string;
  category: CaptainReactionCategory;
  trapCode?: string;
  textAr: string;
}

export const CAPTAIN_REACTION_CLIPS: CaptainReactionClip[] = [
  // 6 Rotating Good-Answer / Success Reactions
  {
    id: 'bravo_01',
    slug: 'react_bravo_01',
    url: '/audio/capitaine/react_bravo_01.mp3',
    category: 'success',
    textAr: 'برافو يا بطل! إجابة صحيحة مئة بالمئة، واصل هكذا نحو العشرين!',
  },
  {
    id: 'bravo_02',
    slug: 'react_bravo_02',
    url: '/audio/capitaine/react_bravo_02.mp3',
    category: 'success',
    textAr: 'يا سلام عليك! هذا هو تفكير تلميذ البكالوريا الممتاز!',
  },
  {
    id: 'bravo_03',
    slug: 'react_bravo_03',
    url: '/audio/capitaine/react_bravo_03.mp3',
    category: 'success',
    textAr: 'أحسنت يا صديقي! صيد رائع، العلامة الكاملة تقترب منك!',
  },
  {
    id: 'bravo_04',
    slug: 'react_bravo_04',
    url: '/audio/capitaine/react_bravo_04.mp3',
    category: 'success',
    textAr: 'ممتاز جداً! ضبطت الفكرة بدقة، كوتش سينا فخور بك!',
  },
  {
    id: 'bravo_05',
    slug: 'react_bravo_05',
    url: '/audio/capitaine/react_bravo_05.mp3',
    category: 'success',
    textAr: 'رائع يا بطل! خطوة ذهبية جديدة في رصيدك يوم الباك!',
  },
  {
    id: 'bravo_06',
    slug: 'react_bravo_06',
    url: '/audio/capitaine/react_bravo_06.mp3',
    category: 'success',
    textAr: 'إصابة مباشرة في الهدف! إجابة علمية متقنة، كفو عليك!',
  },

  // 6 Rotating Wrong-Answer / Trap Reactions
  {
    id: 'trap_01',
    slug: 'react_trap_01',
    url: '/audio/capitaine/react_trap_01.mp3',
    category: 'trap',
    textAr: 'انتبه يا بطل! هذا فخ كلاسيكي في البكالوريا، اقرأ التصحيح جيداً الآن!',
  },
  {
    id: 'trap_02',
    slug: 'react_trap_02',
    url: '/audio/capitaine/react_trap_02.mp3',
    category: 'trap',
    textAr: 'قريب جداً يا صديقي! لا تقلق، نكتشف الفخ اليوم حتى لا يضيع منا يوم الامتحان!',
  },
  {
    id: 'trap_03',
    slug: 'react_trap_03',
    url: '/audio/capitaine/react_trap_03.mp3',
    category: 'trap',
    textAr: 'مهلاً! وقعت في فخ المصحّح، دوّن هذه الملاحظة الذهبية في ذهنك!',
  },
  {
    id: 'trap_04',
    slug: 'react_trap_04',
    url: '/audio/capitaine/react_trap_04.mp3',
    category: 'trap',
    textAr: 'عادي جداً يا بطل، هنا نتعلم من الخطأ! ركّز في الدليل العلمي الصحيح.',
  },
  {
    id: 'trap_05',
    slug: 'react_trap_05',
    url: '/audio/capitaine/react_trap_05.mp3',
    category: 'trap',
    textAr: 'حذارِ من هذا الفخ القاتل! ألقِ نظرة سريعة على الشرح وستتقنه فوراً!',
  },
  {
    id: 'trap_06',
    slug: 'react_trap_06',
    url: '/audio/capitaine/react_trap_06.mp3',
    category: 'trap',
    textAr: 'ليس هذه المرة يا صديقي، لكنك اقتربت! افهم السبب العلمي ولن تخطئ فيه مجدداً!',
  },

  // 10 Bubble-Specific Methodology & Exam Trap Reactions
  {
    id: 'trap_intruder',
    slug: 'react_trap_intruder',
    url: '/audio/capitaine/react_trap_intruder.mp3',
    category: 'trap_specific',
    trapCode: 'INTRUDER_TRAP',
    textAr: 'انتبه! هذه العبارة دخيلة، افصل دائماً بين المعطيات والتفسير!',
  },
  {
    id: 'trap_lego',
    slug: 'react_trap_lego',
    url: '/audio/capitaine/react_trap_lego.mp3',
    category: 'trap_specific',
    trapCode: 'LEGO_ORDER_SLIP',
    textAr: 'ركّز في الترتيب المنطقي! في المنهجية نبدأ بالتعريف ثم التحليل ثم الاستنتاج!',
  },
  {
    id: 'trap_copy_doctor',
    slug: 'react_trap_copy_doctor',
    url: '/audio/capitaine/react_trap_copy_doctor.mp3',
    category: 'trap_specific',
    trapCode: 'COPY_DOCTOR_TRAP',
    textAr: 'حذارِ من فخ النسخ! المصحّح يبحث عن الربط العلمي الدقيق لا إعادة كتابة السند!',
  },
  {
    id: 'trap_sprint',
    slug: 'react_trap_sprint',
    url: '/audio/capitaine/react_trap_sprint.mp3',
    category: 'trap_specific',
    trapCode: 'SPRINT_TRAP',
    textAr: 'لا تتسرّع يا بطل! اقرأ فعل التعليمة جيداً قبل أن تختار!',
  },
  {
    id: 'trap_decomposer',
    slug: 'react_trap_decomposer',
    url: '/audio/capitaine/react_trap_decomposer.mp3',
    category: 'trap_specific',
    trapCode: 'DECOMPOSER_TRAP',
    textAr: 'فكّك التعليمة خطوة بخطوة! لكل فعل أدائي منهجية خاصة في البكالوريا!',
  },
  {
    id: 'trap_boss',
    slug: 'react_trap_boss',
    url: '/audio/capitaine/react_trap_boss.mp3',
    category: 'trap_specific',
    trapCode: 'BOSS_INCOMPLETE',
    textAr: 'ينقصك عنصر مهم في الإجابة! راجع الملاحظة وأضف الدليل العلمي الناقص!',
  },
  {
    id: 'trap_context',
    slug: 'react_trap_context',
    url: '/audio/capitaine/react_trap_context.mp3',
    category: 'trap_specific',
    trapCode: 'CONTEXT_NEUTRAL_TRAP',
    textAr: 'انتبه لسياق التمرين! استخرج المعلومة من الوثيقة بدقة دون افتراض!',
  },
  {
    id: 'trap_subject',
    slug: 'react_trap_subject',
    url: '/audio/capitaine/react_trap_subject.mp3',
    category: 'trap_specific',
    trapCode: 'SUBJECT_TRAP',
    textAr: 'فكّر بذكاء قبل اختيار الموضوع! قارن بين الوثائق والوحدات التي تتقنها أكثر!',
  },
  {
    id: 'trap_analyse',
    slug: 'react_trap_analyse',
    url: '/audio/capitaine/react_trap_analyse.mp3',
    category: 'trap_specific',
    trapCode: 'INTERPRET_IN_ANALYSE',
    textAr: 'فخ شائع جداً! في التحليل نصف ما نراه فقط دون تفسير سابق لأوانه!',
  },
  {
    id: 'trap_numbers',
    slug: 'react_trap_numbers',
    url: '/audio/capitaine/react_trap_numbers.mp3',
    category: 'trap_specific',
    trapCode: 'NUMBERS_IN_CONCLUSION',
    textAr: 'تنبيه ذهبي! الاستنتاج يكون فكرة علمية مختصرة بدون أرقام أو تفاصيل تجريبية!',
  },

  // 2 Challenge Completion Reactions
  {
    id: 'complete_win',
    slug: 'react_complete_win',
    url: '/audio/capitaine/react_complete_win.mp3',
    category: 'complete_win',
    textAr: 'ألف مبروك يا بطل! أنهيت التحدي بدقة رائعة، كوتش سينا يرفع لك القبعة!',
  },
  {
    id: 'complete_retry',
    slug: 'react_complete_retry',
    url: '/audio/capitaine/react_complete_retry.mp3',
    category: 'complete_retry',
    textAr: 'محاولة ممتازة للتدريب يا بطل! راجع الفخاخ التي ظهرت وأعد الجولة لتصل إلى مئة بالمئة!',
  },
];

const SUCCESS_CLIPS = CAPTAIN_REACTION_CLIPS.filter((c) => c.category === 'success');
const TRAP_CLIPS = CAPTAIN_REACTION_CLIPS.filter((c) => c.category === 'trap');
const TRAP_BY_CODE = new Map<string, CaptainReactionClip>(
  CAPTAIN_REACTION_CLIPS.filter((c) => c.trapCode).map((c) => [c.trapCode!, c]),
);
const COMPLETE_WIN_CLIP = CAPTAIN_REACTION_CLIPS.find((c) => c.id === 'complete_win')!;
const COMPLETE_RETRY_CLIP = CAPTAIN_REACTION_CLIPS.find((c) => c.id === 'complete_retry')!;

let successCursor = 0;
let trapCursor = 0;

export interface CaptainReactionInput {
  outcome: 'success' | 'trap' | 'complete';
  trapCode?: string;
  accuracy?: number;
}

export function resolveCaptainReactionClip(
  input: CaptainReactionInput,
): CaptainReactionClip {
  if (input.outcome === 'complete') {
    const acc = input.accuracy ?? 1;
    return acc >= 0.75 ? COMPLETE_WIN_CLIP : COMPLETE_RETRY_CLIP;
  }

  if (input.outcome === 'trap') {
    if (input.trapCode) {
      const specific = TRAP_BY_CODE.get(input.trapCode);
      if (specific) return specific;
    }
    const clip = TRAP_CLIPS[trapCursor % TRAP_CLIPS.length];
    trapCursor++;
    return clip;
  }

  const clip = SUCCESS_CLIPS[successCursor % SUCCESS_CLIPS.length];
  successCursor++;
  return clip;
}
