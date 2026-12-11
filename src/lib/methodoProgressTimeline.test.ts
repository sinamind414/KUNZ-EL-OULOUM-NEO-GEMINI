// src/lib/methodoProgressTimeline.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeMethodoProgressTimeline } from './methodoProgressTimeline';

describe('Methodological Progress Timeline (مخطط التقدّم المنهجي)', () => {
  it('starts at 0/4 with decompose as the active first step', () => {
    const snap = computeMethodoProgressTimeline({ answerText: '', hasDecomposed: false });
    assert.equal(snap.completedCount, 0);
    assert.equal(snap.progressPct, 0);
    assert.equal(snap.hasSequenceWarning, false);
    assert.equal(snap.stages[0].id, 'decompose');
    assert.equal(snap.stages[0].status, 'active');
    assert.equal(snap.stages[1].status, 'pending');
    assert.equal(snap.stages[2].status, 'pending');
    assert.equal(snap.stages[3].status, 'pending');
  });

  it('lights up decompose -> analyze -> interpret -> conclude progressively in valid ONEC order', () => {
    const step1 = computeMethodoProgressTimeline({ hasDecomposed: true, answerText: '' });
    assert.equal(step1.completedCount, 1);
    assert.equal(step1.stages[0].status, 'completed');
    assert.equal(step1.stages[1].status, 'active');

    const step2 = computeMethodoProgressTimeline({
      hasDecomposed: true,
      answerText: 'تمثل الوثيقة منحنى تغيرات سرعة التفاعل حيث نلاحظ تزايداً من 10 إلى 45 عند pH=7.',
    });
    assert.equal(step2.completedCount, 2);
    assert.equal(step2.stages[0].status, 'completed');
    assert.equal(step2.stages[1].status, 'completed');
    assert.equal(step2.stages[2].status, 'active');

    const step3 = computeMethodoProgressTimeline({
      hasDecomposed: true,
      answerText:
        'تمثل الوثيقة منحنى تغيرات سرعة التفاعل حيث نلاحظ تزايداً من 10 إلى 45، ويعود ذلك إلى تكامل الموقع الفعال مع الركيزة لأن درجة الحموضة مثلى.',
    });
    assert.equal(step3.completedCount, 3);
    assert.equal(step3.stages[2].status, 'completed');
    assert.equal(step3.stages[3].status, 'active');

    const step4 = computeMethodoProgressTimeline({
      hasDecomposed: true,
      answerText:
        'تمثل الوثيقة منحنى تغيرات سرعة التفاعل حيث نلاحظ تزايداً من 10 إلى 45، ويعود ذلك إلى تكامل الموقع الفعال مع الركيزة لأن درجة الحموضة مثلى، ومنه نستنتج أن النشاط الإنزيمي يتطلب pH أمثل.',
    });
    assert.equal(step4.completedCount, 4);
    assert.equal(step4.progressPct, 100);
    assert.equal(step4.railFillPct, 100);
    assert.equal(step4.nextRecommendedStageId, null);
    assert.ok(step4.stages.every((s) => s.status === 'completed'));
  });

  it('flags interpret as warning when student jumps to interpretation before analysis or decomposition', () => {
    const jumped = computeMethodoProgressTimeline({
      hasDecomposed: false,
      answerText: 'يعود ذلك إلى تخريب الموقع الفعال بسبب ارتفاع الحرارة لأن الروابط تتكسر.',
    });
    assert.equal(jumped.hasSequenceWarning, true);
    assert.equal(jumped.stages[0].status, 'active');
    assert.equal(jumped.stages[2].status, 'warning');
    assert.equal(jumped.completedCount, 0);
  });

  it('supports Hub-level explicit completion flags from radar mastery', () => {
    const hubSnap = computeMethodoProgressTimeline({
      hasDecomposed: true,
      hasAnalyzedExplicitly: true,
      hasInterpretedExplicitly: false,
      hasConcludedExplicitly: false,
    });
    assert.equal(hubSnap.completedCount, 2);
    assert.equal(hubSnap.progressPct, 50);
    assert.equal(hubSnap.nextRecommendedStageId, 'interpret');
  });
});
