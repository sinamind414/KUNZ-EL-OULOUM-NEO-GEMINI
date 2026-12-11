import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addCapturedDocumentPhoto,
  createEmptyMethodologyDraft,
  getAllAvailableDocuments,
  getDocumentForEntry,
  removeCapturedDocumentPhoto,
  type MethodologyDraftState,
} from './methodologyDraftEngine';
import {
  compareAttemptWithIdealAnswer,
  getPresetByIdOrDefault,
} from './idealAnswerComparison';

test('addCapturedDocumentPhoto stores image, tags subject entry, registers custom label, and removes cleanly', () => {
  const empty = createEmptyMethodologyDraft();
  const fakeDataUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/';

  const withPhoto = addCapturedDocumentPhoto(empty, {
    labelAr: 'شكل 3 (كتاب مدرسي)',
    noteAr: 'منحنى تأثير غاز السارين ص 165',
    dataUrl: fakeDataUrl,
    source: 'camera',
    nowIso: '2026-11-30T10:00:00.000Z',
  });

  assert.equal(withPhoto.capturedDocuments?.length, 1);
  const photo = withPhoto.capturedDocuments![0];
  assert.equal(photo.labelAr, 'شكل 3 (كتاب مدرسي)');
  assert.equal(photo.source, 'camera');
  assert.ok(withPhoto.subject.includes('شكل 3 (كتاب مدرسي): منحنى تأثير غاز السارين ص 165'));
  assert.equal(
    getDocumentForEntry(
      withPhoto,
      'subject',
      'شكل 3 (كتاب مدرسي): منحنى تأثير غاز السارين ص 165',
    ),
    'شكل 3 (كتاب مدرسي)',
  );
  assert.ok(
    getAllAvailableDocuments(withPhoto).some((d) => d.labelAr === 'شكل 3 (كتاب مدرسي)'),
  );

  const afterRemove = removeCapturedDocumentPhoto(withPhoto, photo.id);
  assert.equal(afterRemove.capturedDocuments?.length, 0);
});

test('compareAttemptWithIdealAnswer detects empty attempt vs weak attempt vs strong BAC model attempt', () => {
  const preset = getPresetByIdOrDefault('eval_sarin');
  const emptyDraft = createEmptyMethodologyDraft();

  const emptyReport = compareAttemptWithIdealAnswer({
    preset,
    draft: emptyDraft,
    answerText: '',
  });
  assert.equal(emptyReport.hasAttempt, false);
  assert.equal(emptyReport.overallMatchPct, 0);
  assert.equal(emptyReport.missingEntitiesAr.length, preset.expected_entities.length);

  const partialDraft: MethodologyDraftState = {
    ...emptyDraft,
    verb: '• اشرح\n• صادق',
    data: '• بقاء الأستيل كولين ثابتاً في وجود GB',
    subject: '• الوثيقة (2)',
  };

  const partialReport = compareAttemptWithIdealAnswer({
    preset,
    draft: partialDraft,
    answerText: '',
  });
  assert.equal(partialReport.hasAttempt, true);
  assert.ok(partialReport.matchedEntitiesCount >= 1);
  assert.ok(partialReport.missingEntitiesAr.length >= 1);
  assert.equal(partialReport.sectionContrasts.length, 3);
  assert.ok(partialReport.modelSegments.some((s) => s.entityLabelAr !== undefined));

  const strongReport = compareAttemptWithIdealAnswer({
    preset,
    draft: partialDraft,
    answerText: preset.sample_strong_ar,
  });
  assert.equal(strongReport.hasAttempt, true);
  assert.ok(
    strongReport.overallMatchPct > partialReport.overallMatchPct,
    `Expected strong (${strongReport.overallMatchPct}) > partial (${partialReport.overallMatchPct})`,
  );
  assert.equal(strongReport.missingEntitiesAr.length, 0);
  assert.ok(strongReport.overallMatchPct >= 85);
});
