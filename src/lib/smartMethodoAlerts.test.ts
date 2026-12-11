// src/lib/smartMethodoAlerts.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SMART_ALERT_ERROR_THRESHOLD,
  clearVerbErrorsForChecklist,
  detectSmartMethodoAlert,
  dismissSmartAlertForChecklist,
  recordVerbErrorInStore,
  resolveChecklistIdFromTrapOrVerb,
} from './smartMethodoAlerts';

test('single action-verb mistake does not trigger Smart Alert; second repeated mistake triggers card recommendation', () => {
  let store = {};

  store = recordVerbErrorInStore(store, {
    checklistId: 'chk_interpret',
    verbAr: 'فسّر',
    nowIso: '2026-11-30T08:00:00.000Z',
  });
  assert.equal(detectSmartMethodoAlert(store), null);

  store = recordVerbErrorInStore(store, {
    checklistId: 'chk_interpret',
    verbAr: 'فسّر',
    nowIso: '2026-11-30T08:05:00.000Z',
  });

  const alert = detectSmartMethodoAlert(store);
  assert.ok(alert);
  assert.equal(alert.checklistId, 'chk_interpret');
  assert.equal(alert.verbAr, 'فسّر');
  assert.equal(alert.errorCount, SMART_ALERT_ERROR_THRESHOLD);
  assert.ok(alert.cardTitleAr.includes('التفسير'));
  assert.ok(alert.messageAr.includes('فسّر'));
});

test('dismissing a Smart Alert suppresses duplicate alerts until a new mistake occurs on that verb', () => {
  let store = {};
  store = recordVerbErrorInStore(store, {
    checklistId: 'chk_analyse',
    verbAr: 'حلّل',
    nowIso: '2026-11-30T08:00:00.000Z',
  });
  store = recordVerbErrorInStore(store, {
    checklistId: 'chk_analyse',
    verbAr: 'حلّل',
    nowIso: '2026-11-30T08:05:00.000Z',
  });

  assert.ok(detectSmartMethodoAlert(store));

  store = dismissSmartAlertForChecklist(store, 'chk_analyse');
  assert.equal(detectSmartMethodoAlert(store), null);

  // A 3rd mistake re-activates the smart alert
  store = recordVerbErrorInStore(store, {
    checklistId: 'chk_analyse',
    verbAr: 'حلّل',
    nowIso: '2026-11-30T08:15:00.000Z',
  });
  const reactivated = detectSmartMethodoAlert(store);
  assert.ok(reactivated);
  assert.equal(reactivated.errorCount, 3);
  assert.equal(reactivated.verbAr, 'حلّل');

  // Clearing errors after mastery removes the alert
  store = clearVerbErrorsForChecklist(store, 'chk_analyse');
  assert.equal(detectSmartMethodoAlert(store), null);
});

test('detectSmartMethodoAlert also integrates repeated traps from methodoState.frequent_traps_hit', () => {
  assert.equal(
    resolveChecklistIdFromTrapOrVerb('INTERPRET_IN_ANALYSE'),
    'chk_analyse',
  );
  assert.equal(resolveChecklistIdFromTrapOrVerb('فسّر'), 'chk_interpret');

  const alert = detectSmartMethodoAlert({}, [
    { trap_code: 'INTERPRET_IN_ANALYSE', count: 3 },
  ]);
  assert.ok(alert);
  assert.equal(alert.checklistId, 'chk_analyse');
  assert.equal(alert.verbAr, 'حلّل');
  assert.equal(alert.errorCount, 3);
});
