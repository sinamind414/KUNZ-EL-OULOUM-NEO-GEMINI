import test from 'node:test';
import assert from 'node:assert/strict';
import {
  METHODOLOGY_LIBRARY_TABS,
  ZERO_IMPASSE_PEDAGOGICAL_ALERT,
} from './methodologyLibraryConfig';

test('methodology library exposes strictly 3 main tabs with exact required Arabic titles', () => {
  assert.equal(METHODOLOGY_LIBRARY_TABS.length, 3);
  assert.deepEqual(
    METHODOLOGY_LIBRARY_TABS.map((t) => t.titleAr),
    ['هيكلة البكالوريا', 'قاموس أفعال الأداء', 'تقنيات الممارسة'],
  );
  assert.deepEqual(
    METHODOLOGY_LIBRARY_TABS.map((t) => t.id),
    ['bac_structure', 'action_verbs', 'practice_techniques'],
  );
});

test('methodology library contains zero BAC prediction or forecast entries', () => {
  const forbiddenPatterns = [/توقّعات/, /توقعات/, /تنبؤات/, /prediction/i, /forecast/i];
  for (const tab of METHODOLOGY_LIBRARY_TABS) {
    const combined = `${tab.id} ${tab.titleAr} ${tab.subtitleAr} ${tab.mergedCardsAr.join(' ')}`;
    for (const pattern of forbiddenPatterns) {
      assert.equal(
        pattern.test(combined),
        false,
        `Tab ${tab.id} must not reference predictions/forecasts`,
      );
    }
  }
});

test('zero-impasse pedagogical alert covers all 3 official domains and mandates full unit mastery', () => {
  assert.equal(ZERO_IMPASSE_PEDAGOGICAL_ALERT.domains.length, 3);
  assert.match(ZERO_IMPASSE_PEDAGOGICAL_ALERT.titleAr, /جميع الوحدات دون استثناء/);
  assert.match(ZERO_IMPASSE_PEDAGOGICAL_ALERT.bodyAr, /كل الوحدات/);
  assert.deepEqual(
    ZERO_IMPASSE_PEDAGOGICAL_ALERT.domains.map((d) => d.domainCodeAr),
    ['المجال 1', 'المجال 2', 'المجال 3'],
  );
});
