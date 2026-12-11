// src/utils/chatMarkdown.ts
// Pure deterministic block parser for Capitaine chatbot responses so long
// diagnostic, lesson, and methodology messages render cleanly without raw
// separators (`---`), empty paragraph gaps, or horizontal overflow.

export type ChatMarkdownBlock =
  | { type: 'hr' }
  | { type: 'heading'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: { num: string; text: string }[] }
  | { type: 'p'; text: string };

const HR_PATTERN = /^[-─═_]{3,}$/;
const BULLET_PATTERN = /^(?:[-*•·])\s+(.+)$/;
const ORDERED_PATTERN = /^(\d+)[.)]\s+(.+)$/;
const HASH_HEADING_PATTERN = /^#{1,3}\s+(.+)$/;
const STANDALONE_BOLD_PATTERN = /^\*\*([^*]+)\*\*:?$/;

export function parseChatMarkdownBlocks(text: string): ChatMarkdownBlock[] {
  const blocks: ChatMarkdownBlock[] = [];

  for (const rawLine of text.split('\n')) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    if (HR_PATTERN.test(trimmed)) {
      const prev = blocks[blocks.length - 1];
      if (!prev || prev.type !== 'hr') {
        blocks.push({ type: 'hr' });
      }
      continue;
    }

    const hashMatch = trimmed.match(HASH_HEADING_PATTERN);
    if (hashMatch) {
      blocks.push({ type: 'heading', text: hashMatch[1].trim() });
      continue;
    }

    const standaloneBoldMatch = trimmed.match(STANDALONE_BOLD_PATTERN);
    if (standaloneBoldMatch) {
      blocks.push({ type: 'heading', text: standaloneBoldMatch[1].trim() });
      continue;
    }

    const bulletMatch = trimmed.match(BULLET_PATTERN);
    if (bulletMatch) {
      const item = bulletMatch[1].trim();
      const prev = blocks[blocks.length - 1];
      if (prev && prev.type === 'ul') {
        prev.items.push(item);
      } else {
        blocks.push({ type: 'ul', items: [item] });
      }
      continue;
    }

    const orderedMatch = trimmed.match(ORDERED_PATTERN);
    if (orderedMatch) {
      const entry = { num: orderedMatch[1], text: orderedMatch[2].trim() };
      const prev = blocks[blocks.length - 1];
      if (prev && prev.type === 'ol') {
        prev.items.push(entry);
      } else {
        blocks.push({ type: 'ol', items: [entry] });
      }
      continue;
    }

    blocks.push({ type: 'p', text: trimmed });
  }

  return blocks;
}

function measureBlockChars(block: ChatMarkdownBlock): number {
  if (block.type === 'hr') return 0;
  if (block.type === 'heading') return block.text.length;
  if (block.type === 'p') return block.text.length;
  if (block.type === 'ul') return block.items.reduce((acc, s) => acc + s.length, 0);
  return block.items.reduce((acc, item) => acc + item.text.length, 0);
}

/**
 * Computes how many leading markdown blocks to display in a collapsed preview
 * so the student ALWAYS sees real explanation content (never just 2 header/source lines).
 * Returns `blocks.length` when the reply should NOT be collapsed.
 */
export function computeSmartPreviewBlockCount(
  blocks: readonly ChatMarkdownBlock[],
  minSubstantiveChars = 200,
): number {
  if (blocks.length <= 2) return blocks.length;

  let substantiveChars = 0;
  let count = 0;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    count = i + 1;
    const chars = measureBlockChars(b);
    const isMetaLine =
      b.type === 'heading' ||
      b.type === 'hr' ||
      (b.type === 'p' &&
        chars < 95 &&
        /^[📘📚📖🧬🎯🗂️🐛🧠🧭💎📝🔑📋🏆🔬📈🧪🔍🩺]/.test(b.text));
    if (!isMetaLine) {
      substantiveChars += chars;
    }
    if (count >= 2 && substantiveChars >= minSubstantiveChars) {
      break;
    }
  }

  // Only collapse if at least 1 meaningful block remains hidden
  return count < blocks.length ? count : blocks.length;
}

