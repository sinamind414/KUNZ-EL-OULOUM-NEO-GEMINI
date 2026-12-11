// src/data/capitaineVoices.ts
// 4 Youthful 17-year-old Arabic Pirate Captain voice personas for Capitaine Kunz El Ouloum.
// Shared cleanly between server (/api/tts) and client voice audition picker.

export type CapitaineVoiceId =
  | 'pirate_cool'
  | 'pirate_aventure'
  | 'pirate_frere'
  | 'pirate_vif';

export interface CapitaineVoicePersona {
  id: CapitaineVoiceId;
  nameAr: string;
  taglineAr: string;
  prebuiltVoiceName: 'Puck' | 'Fenrir' | 'Charon' | 'Zephyr';
  ttsStylePrompt: string;
  sampleLineAr: string;
}

export const DEFAULT_CAPITAINE_VOICE_ID: CapitaineVoiceId = 'pirate_cool';

export const CAPITAINE_VOICES: CapitaineVoicePersona[] = [
  {
    id: 'pirate_cool',
    nameAr: 'كوتش سينا الحماسي (ودود ومشجّع)',
    taglineAr: 'نبرة كوتش سينا المتفائل، قريب من التلاميذ وبأسلوب عملي واضح',
    prebuiltVoiceName: 'Puck',
    ttsStylePrompt:
      'Energetic, charismatic young Algerian mentor Coach Sina, warm friendly peer tone, enthusiastic and crisp Modern Standard Arabic with clear pedagogical energy',
    sampleLineAr:
      'أهلاً يا بطل البكالوريا! أنا كوتش سينا، جاهز اليوم لنضبط المنهجية ونصطاد العلامة الكاملة معاً!',
  },
  {
    id: 'pirate_aventure',
    nameAr: 'كوتش سينا المحفّز (روح التحدّي والتميّز)',
    taglineAr: 'صوت شبابي مليء بالتحدّي والحماس لرفع التركيز في المراجعة',
    prebuiltVoiceName: 'Fenrir',
    ttsStylePrompt:
      'Bold, spirited young mentor Coach Sina motivating BAC students, charismatic male youth energy, expressive yet crystal-clear Arabic pronunciation',
    sampleLineAr:
      'هيا يا بطل! هذا التمرين مهم جداً في البكالوريا، تعال نكشف فخه المنهجي خطوة بخطوة مع كوتش سينا!',
  },
  {
    id: 'pirate_frere',
    nameAr: 'كوتش سينا الرفيق (واثق وهادئ)',
    taglineAr: 'نبرة أخ كبير قريب من سنّك، مطمئن ويشرح بهدوء وثقة عالية',
    prebuiltVoiceName: 'Charon',
    ttsStylePrompt:
      'Cool, reassuring, confident young male mentor Coach Sina, calm steady pacing, friendly brotherhood tone, super clear Arabic',
    sampleLineAr:
      'خذ نفساً عميقاً يا بطل، الفكرة أسهل مما تظن! اسمع كوتش سينا جيداً وسنفهمها معاً في ثوانٍ.',
  },
  {
    id: 'pirate_vif',
    nameAr: 'كوتش سينا السريع (سريع البديهة وخفيف الظل)',
    taglineAr: 'صوت شبابي مشرق، إيقاع خفيف ومرح يناسب المراجعة السريعة',
    prebuiltVoiceName: 'Zephyr',
    ttsStylePrompt:
      'Bright, witty, cheerful young mentor Coach Sina, lively upbeat male youth tone with a smile in the voice, crisp and encouraging Arabic for high school students',
    sampleLineAr:
      'يا سلام عليك! راقب الدليل في الوثيقة جيداً، فكوتش سينا لا يترك أي نقطة تضيع يوم الامتحان!',
  },
];

export function getCapitaineVoicePersona(
  voiceId?: string | null,
): CapitaineVoicePersona {
  return (
    CAPITAINE_VOICES.find((v) => v.id === voiceId) ?? CAPITAINE_VOICES[0]
  );
}
