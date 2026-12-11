// src/lib/keyboardShortcuts.ts
// Pure, framework-free keyboard shortcut catalog & key-event resolver.
// Supports both Latin and Arabic keyboard layouts via KeyboardEvent.code
// matching while strictly ignoring editable fields and OS modifier combos.

export type KeyboardShortcutAction =
  | 'open_settings'
  | 'open_reminders'
  | 'open_capitaine'
  | 'go_lessons'
  | 'go_taalam'
  | 'go_manhadjiya'
  | 'go_takadoumi'
  | 'go_home'
  | 'toggle_focus'
  | 'toggle_night_owl'
  | 'toggle_help'
  | 'escape_back';

export interface KeyboardShortcutItem {
  action: KeyboardShortcutAction;
  keyLabel: string;
  titleAr: string;
  descriptionAr: string;
  category: 'navigation' | 'tools' | 'focus';
}

export const KEYBOARD_SHORTCUTS_CATALOG: readonly KeyboardShortcutItem[] = [
  {
    action: 'go_lessons',
    keyLabel: '1',
    titleAr: 'الدروس',
    descriptionAr: 'الانتقال السريع إلى قسم الدروس والملخصات',
    category: 'navigation',
  },
  {
    action: 'go_taalam',
    keyLabel: '2',
    titleAr: 'تدرّب',
    descriptionAr: 'فتح البطاقات التفاعلية وتمارين الفهم السريع',
    category: 'navigation',
  },
  {
    action: 'go_manhadjiya',
    keyLabel: '3',
    titleAr: 'المنهجية',
    descriptionAr: 'الانتقال إلى مسار المنهجية وتحدّي الـ 15 دقيقة',
    category: 'navigation',
  },
  {
    action: 'go_takadoumi',
    keyLabel: '4',
    titleAr: 'تقدّمي',
    descriptionAr: 'عرض رادار المهارات وإحصائيات الجاهزية للبكالوريا',
    category: 'navigation',
  },
  {
    action: 'go_home',
    keyLabel: 'H',
    titleAr: 'الصفحة الرئيسية',
    descriptionAr: 'العودة مباشرة إلى شاشة الأقسام الرئيسية',
    category: 'navigation',
  },
  {
    action: 'escape_back',
    keyLabel: 'Esc',
    titleAr: 'رجوع / إغلاق',
    descriptionAr: 'إغلاق النافذة المفتوحة أو العودة خطوة للوراء',
    category: 'navigation',
  },
  {
    action: 'open_settings',
    keyLabel: 'S',
    titleAr: 'الإعدادات والاشتراك',
    descriptionAr: 'فتح نافذة الإعدادات وإدارة الاشتراك السنوي',
    category: 'tools',
  },
  {
    action: 'open_reminders',
    keyLabel: 'R',
    titleAr: 'التذكير اليومي',
    descriptionAr: 'ضبط الوقت المفضل وتنبيهات تحدّي الـ 15 دقيقة',
    category: 'tools',
  },
  {
    action: 'open_capitaine',
    keyLabel: 'C',
    titleAr: 'كوتش سينا',
    descriptionAr: 'فتح المحادثة والقاموس العلمي الفوري',
    category: 'tools',
  },
  {
    action: 'toggle_help',
    keyLabel: '?',
    titleAr: 'دليل الاختصارات',
    descriptionAr: 'إظهار أو إخفاء قائمة اختصارات لوحة المفاتيح',
    category: 'tools',
  },
  {
    action: 'toggle_focus',
    keyLabel: 'F',
    titleAr: 'التركيز المطلق',
    descriptionAr: 'إخفاء شريط التنقل والعناصر المشتّتة أثناء الدراسة',
    category: 'focus',
  },
  {
    action: 'toggle_night_owl',
    keyLabel: 'N',
    titleAr: 'وضع Night Owl',
    descriptionAr: 'تفعيل أو إيقاف وضع المراجعة الليلية المريح للعين',
    category: 'focus',
  },
];

export interface KeyboardEventLike {
  key: string;
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  repeat?: boolean;
  isEditableTarget?: boolean;
}

/**
 * Checks whether a DOM EventTarget is an interactive text/form control where
 * single-key global shortcuts must NEVER hijack user typing.
 */
export function isEditableEventTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as {
    tagName?: string;
    isContentEditable?: boolean;
    getAttribute?: (name: string) => string | null;
  };
  if (el.isContentEditable) return true;
  const tag = (el.tagName ?? '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  const role = el.getAttribute?.('role');
  if (role === 'textbox' || role === 'searchbox' || role === 'combobox') {
    return true;
  }
  return false;
}

const CODE_TO_ACTION: Record<string, KeyboardShortcutAction> = {
  KeyS: 'open_settings',
  KeyR: 'open_reminders',
  KeyC: 'open_capitaine',
  KeyH: 'go_home',
  KeyF: 'toggle_focus',
  KeyN: 'toggle_night_owl',
  Digit1: 'go_lessons',
  Digit2: 'go_taalam',
  Digit3: 'go_manhadjiya',
  Digit4: 'go_takadoumi',
};

const KEY_TO_ACTION: Record<string, KeyboardShortcutAction> = {
  s: 'open_settings',
  س: 'open_settings',
  r: 'open_reminders',
  ق: 'open_reminders',
  c: 'open_capitaine',
  ؤ: 'open_capitaine',
  h: 'go_home',
  ا: 'go_home',
  f: 'toggle_focus',
  ب: 'toggle_focus',
  n: 'toggle_night_owl',
  ى: 'toggle_night_owl',
  '1': 'go_lessons',
  '2': 'go_taalam',
  '3': 'go_manhadjiya',
  '4': 'go_takadoumi',
};

/**
 * Resolves a keyboard event into a deterministic app shortcut action (or null).
 * - Always allows `Escape` (even when a modal or input is focused).
 * - Blocks single-key shortcuts when typing in inputs, holding Ctrl/Cmd/Alt, or when a modal is blocking.
 */
export function resolveKeyboardShortcut(
  event: KeyboardEventLike,
  options: { modalOpen: boolean; splashVisible?: boolean } = { modalOpen: false },
): KeyboardShortcutAction | null {
  if (options.splashVisible) return null;
  if (event.repeat) return null;

  if (event.key === 'Escape' || event.code === 'Escape') {
    return 'escape_back';
  }

  // Never intercept OS/browser combos (Ctrl+C, Ctrl+S, Cmd+R, Alt+Arrows, etc.)
  if (event.ctrlKey || event.metaKey || event.altKey) {
    return null;
  }

  // Never hijack typing inside text inputs, textareas, or selects
  if (event.isEditableTarget) {
    return null;
  }

  // Help guide shortcut (`?` or `؟` or `F1`)
  if (event.key === '?' || event.key === '؟' || event.key === 'F1') {
    return options.modalOpen ? null : 'toggle_help';
  }

  // While any modal/drill/chat is open, suppress background navigation shortcuts
  if (options.modalOpen) {
    return null;
  }

  // Ignore Shift+letter combos (except `?` handled above)
  if (event.shiftKey && event.code && !event.code.startsWith('Digit')) {
    return null;
  }

  if (event.code && CODE_TO_ACTION[event.code]) {
    return CODE_TO_ACTION[event.code];
  }

  const lowerKey = event.key.toLowerCase();
  return KEY_TO_ACTION[lowerKey] ?? null;
}
