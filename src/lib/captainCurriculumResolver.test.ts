// src/lib/captainCurriculumResolver.test.ts
// Verifies that Capitaine Kunz El Ouloum produces distinct, textbook-accurate explanations
// (ZERO generic boilerplate / ZERO wrong cross-chapter collisions / ZERO KEO-103 blocks)
// across all 23 scientific experiments, 11 units, 54 activities, 47 exercises, and 74 Gold Summaries.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { processStudentInput } from '../smartTutorEngine';
import { getDefaultSession } from '../utils/sessionManager';
import { TEXTBOOK_EXPERIMENTS } from '../data/visualAideTextbookMap';
import {
  ALL_TEXTBOOK_EXERCISES,
  OFFICIAL_TEXTBOOK_UNITS,
} from '../data/officialTextbookData';
import { GOLD_SUMMARY_CATALOG } from './goldSummariesBridge';

const FORBIDDEN_GENERIC_PHRASES = [
  'سؤال قبل الشرح',
  'لن أعطيك الشرح قبل محاولتك',
  'التجارب الأساسية التي يجب ربطها بالدروس',
  'لا يوجد نصّ مطابق',
  'لن أكتب الخلاصة مكانك',
];

function assertNotGeneric(reply: string, label: string) {
  assert.ok(reply.trim().length >= 80, `Reply too short for ${label}`);
  for (const phrase of FORBIDDEN_GENERIC_PHRASES) {
    assert.equal(
      reply.includes(phrase),
      false,
      `Generic boilerplate "${phrase}" leaked for ${label}`,
    );
  }
}

describe('Capitaine Curriculum Resolver — Zero Generic Standard Answers Across All Lessons & Experiments', () => {
  it('returns 23 unique, exact, non-generic explanations for ALL 23 scientific experiments via button click (origine) AND free text', () => {
    const uniqueRepliesByOrigine = new Set<string>();
    const uniqueRepliesByFreeText = new Set<string>();

    for (const exp of TEXTBOOK_EXPERIMENTS) {
      const q = `اشرح لي بالتفصيل ${exp.titleAr} (${exp.pageRef}) وكيف تُوظّف في البكالوريا`;

      // 1) Contextual button click with exact origine
      const byOrigine = processStudentInput(getDefaultSession(), q, {
        origine: `exp-${exp.id}`,
      }).action.text;
      assertNotGeneric(byOrigine, `origine exp-${exp.id}`);
      assert.ok(
        byOrigine.includes(exp.titleAr),
        `Expected experiment title "${exp.titleAr}" in origine reply`,
      );
      assert.ok(
        byOrigine.includes(exp.conclusionAr),
        `Expected experiment conclusion in origine reply for ${exp.id}`,
      );
      uniqueRepliesByOrigine.add(byOrigine);

      // 2) Free-text query (no origine)
      const byFreeText = processStudentInput(getDefaultSession(), q).action.text;
      assertNotGeneric(byFreeText, `free-text ${exp.id}`);
      assert.ok(
        byFreeText.includes(exp.titleAr),
        `Expected experiment title "${exp.titleAr}" in free-text reply`,
      );
      uniqueRepliesByFreeText.add(byFreeText);
    }

    assert.equal(
      uniqueRepliesByOrigine.size,
      TEXTBOOK_EXPERIMENTS.length,
      'Every experiment must produce a distinct answer via origine',
    );
    assert.equal(
      uniqueRepliesByFreeText.size,
      TEXTBOOK_EXPERIMENTS.length,
      'Every experiment must produce a distinct answer via free text',
    );
  });

  it('returns 11 unique, exact explanations for ALL 11 official 3AS SVT units (both origine and free text)', () => {
    const replies = new Set<string>();
    for (const unit of OFFICIAL_TEXTBOOK_UNITS) {
      const q = `اشرح لي وحدة ${unit.officialTitleAr}`;
      const resOrigine = processStudentInput(getDefaultSession(), q, {
        origine: `lesson-${unit.chapterId}`,
      }).action.text;
      assertNotGeneric(resOrigine, `unit origine ${unit.chapterId}`);
      assert.ok(resOrigine.includes(unit.officialTitleAr));

      const resFree = processStudentInput(getDefaultSession(), q).action.text;
      assertNotGeneric(resFree, `unit free-text ${unit.chapterId}`);
      assert.ok(resFree.includes(unit.officialTitleAr));

      replies.add(resFree);
    }
    assert.equal(replies.size, OFFICIAL_TEXTBOOK_UNITS.length);
  });

  it('returns unique, exact explanations for ALL 54 official textbook activities and ALL 47 textbook exercises', () => {
    const actReplies = new Set<string>();
    for (const unit of OFFICIAL_TEXTBOOK_UNITS) {
      for (const act of unit.activities) {
        const q = `اشرح لي النشاط ${act.num} (${act.titleAr}) من الكتاب المدرسي ${act.pageRef}`;
        const reply = processStudentInput(getDefaultSession(), q, {
          origine: `textbook-act-${act.id}`,
        }).action.text;
        assertNotGeneric(reply, `activity ${act.id}`);
        assert.ok(reply.includes(act.titleAr));
        assert.ok(reply.includes(act.takeawayAr));
        actReplies.add(reply);
      }
    }
    const totalActivities = OFFICIAL_TEXTBOOK_UNITS.reduce(
      (sum, u) => sum + u.activities.length,
      0,
    );
    assert.equal(actReplies.size, totalActivities);

    const exReplies = new Set<string>();
    for (const ex of ALL_TEXTBOOK_EXERCISES) {
      const q = `اشرح لي خطوات حل ${ex.numLabelAr} (${ex.titleAr}) من الكتاب المدرسي ${ex.pageRef}`;
      const reply = processStudentInput(getDefaultSession(), q, {
        origine: `textbook-ex-${ex.id}`,
      }).action.text;
      assertNotGeneric(reply, `exercise ${ex.id}`);
      assert.ok(reply.includes(ex.titleAr));
      assert.ok(reply.includes(ex.modelAnswerAr));
      exReplies.add(reply);
    }
    assert.equal(exReplies.size, ALL_TEXTBOOK_EXERCISES.length);
  });

  it('returns unique, exact explanations for ALL 74 Gold Summaries', () => {
    const replies = new Set<string>();
    for (const entry of GOLD_SUMMARY_CATALOG) {
      const q = `اشرح لي أكثر هذا الملخص الذهبي: ${entry.titleAr}`;
      const reply = processStudentInput(getDefaultSession(), q, {
        origine: `gold-summary-${entry.lessonId}`,
      }).action.text;
      assertNotGeneric(reply, `gold-summary ${entry.lessonId}`);
      assert.ok(reply.includes(entry.summary.missionAr));
      replies.add(reply);
    }
    assert.equal(replies.size, GOLD_SUMMARY_CATALOG.length);
  });

  it('answers real free-text student questions accurately across units without cross-chapter collisions', () => {
    const hillReply = processStudentInput(
      getDefaultSession(),
      'اشرح لي تجربة هيل ومضخة البروتونات جاغندورف',
    ).action.text;
    assertNotGeneric(hillReply, 'Hill & Jagendorf');
    assert.ok(hillReply.includes('هيل') || hillReply.includes('جاغندورف'));
    assert.equal(hillReply.includes('كمون العمل'), false, 'Must never collide with nerve action potential');

    const anfinsenReply = processStudentInput(
      getDefaultSession(),
      'اشرح لي تجربة أنفينسن على الريبونوكلياز',
    ).action.text;
    assertNotGeneric(anfinsenReply, 'Anfinsen');
    assert.ok(anfinsenReply.includes('أنفينسن') || anfinsenReply.includes('الريبونوكلياز'));

    const tertiaryQuaternaryReply = processStudentInput(
      getDefaultSession(),
      'ما الفرق الجوهري بين البنية الثالثية والبنية الرابعية؟',
    ).action.text;
    assertNotGeneric(tertiaryQuaternaryReply, 'Tertiary vs Quaternary');
    assert.ok(
      tertiaryQuaternaryReply.includes('الثالثية') &&
        tertiaryQuaternaryReply.includes('الرابعية'),
    );
  });

  it('preserves pure methodology Q&A, Darija empathy, and out-of-scope refusal', () => {
    const methodo = processStudentInput(getDefaultSession(), 'كيف أحلل وثيقة؟').action.text;
    assert.ok(methodo.includes('منهج') || methodo.includes('وثيقة'));

    const anxiety = processStudentInput(getDefaultSession(), 'راني خايف من الباك').action.text;
    assert.ok(anxiety.trim().length > 20);
    assert.equal(anxiety.includes('راني'), false);

    const football = processStudentInput(
      getDefaultSession(),
      'من فاز بكأس العالم لكرة القدم؟',
    ).action;
    assert.ok((football.confidence ?? 0) < 0.85);
  });

  it('serves the 74 Gold Summaries inside Capitaine Kunz when the student asks to revise lessons (Arabic, Darija, French)', () => {
    const prompts = [
      'أريد أن أراجع الدروس',
      'نحب نراجع',
      'je veux réviser les leçons',
    ];
    for (const q of prompts) {
      const res = processStudentInput(getDefaultSession(), q).action;
      assert.ok(res.text.includes('الملخصات الذهبية'), `Expected Gold Summaries reply for: ${q}`);
      assert.ok(
        res.quickActions?.includes('افتح الملخصات الذهبية (74)'),
        `Expected 1-click Gold Summaries tab quick action for: ${q}`,
      );
    }
  });
});
