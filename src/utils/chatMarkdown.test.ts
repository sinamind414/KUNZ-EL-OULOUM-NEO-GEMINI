import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseChatMarkdownBlocks } from './chatMarkdown';

describe('parseChatMarkdownBlocks', () => {
  it('converts --- dividers into hr blocks and skips blank lines', () => {
    const input = 'ملخص الرادار\n\n---\n\nتفاصيل الوحدات';
    const blocks = parseChatMarkdownBlocks(input);
    assert.deepEqual(blocks, [
      { type: 'p', text: 'ملخص الرادار' },
      { type: 'hr' },
      { type: 'p', text: 'تفاصيل الوحدات' },
    ]);
  });

  it('groups bullet items and ordered items into structured lists', () => {
    const input = [
      '**خطة اليوم**',
      '- راجع الاستنساخ',
      '• حلّ تمرين التركيب',
      '1. اقرأ الوثيقة',
      '2. استخرج الدليل',
    ].join('\n');

    const blocks = parseChatMarkdownBlocks(input);
    assert.deepEqual(blocks, [
      { type: 'heading', text: 'خطة اليوم' },
      { type: 'ul', items: ['راجع الاستنساخ', 'حلّ تمرين التركيب'] },
      {
        type: 'ol',
        items: [
          { num: '1', text: 'اقرأ الوثيقة' },
          { num: '2', text: 'استخرج الدليل' },
        ],
      },
    ]);
  });

  it('collapses duplicate consecutive horizontal dividers', () => {
    const blocks = parseChatMarkdownBlocks('---\n___\nنص');
    assert.deepEqual(blocks, [{ type: 'hr' }, { type: 'p', text: 'نص' }]);
  });
});
