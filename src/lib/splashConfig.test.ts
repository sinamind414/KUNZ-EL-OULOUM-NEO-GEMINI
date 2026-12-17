// src/lib/splashConfig.test.ts
// Unit tests for the Kunz El Ouloum splash screen visibility, progress math, and theme palettes.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SPLASH_DURATION_MS,
  SPLASH_LOGO_SRC,
  SPLASH_SLOGANS_AR,
  computeSplashFrame,
  getSplashCanvasPalette,
  shouldShowSplashOnBoot,
} from './splashConfig';

describe('shouldShowSplashOnBoot', () => {
  it('shows splash on a fresh session without query overrides', () => {
    assert.equal(shouldShowSplashOnBoot({ search: '', sessionSeen: false }), true);
  });

  it('hides splash once already seen in the current session', () => {
    assert.equal(shouldShowSplashOnBoot({ search: '', sessionSeen: true }), false);
  });

  it('bypasses splash immediately when ?autostart=1 or ?nosplash=1 is present', () => {
    assert.equal(
      shouldShowSplashOnBoot({ search: '?autostart=1', sessionSeen: false }),
      false,
    );
    assert.equal(
      shouldShowSplashOnBoot({ search: '?nosplash=1', sessionSeen: false }),
      false,
    );
  });

  it('forces splash when ?splash=1 is explicitly requested even if already seen', () => {
    assert.equal(
      shouldShowSplashOnBoot({ search: '?splash=1', sessionSeen: true }),
      true,
    );
  });
});

describe('computeSplashFrame', () => {
  it('starts at 0% and completes cleanly at 100% with matching Arabic milestones', () => {
    const start = computeSplashFrame(0, SPLASH_DURATION_MS);
    assert.equal(start.percent, 0);
    assert.equal(start.isDone, false);
    assert.equal(start.sloganIndex, 0);
    assert.equal(start.slogan, SPLASH_SLOGANS_AR[0]);

    const mid = computeSplashFrame(SPLASH_DURATION_MS * 0.5, SPLASH_DURATION_MS);
    assert.equal(mid.percent, 50);
    assert.equal(mid.isDone, false);
    assert.equal(mid.sloganIndex, 1);

    const late = computeSplashFrame(SPLASH_DURATION_MS * 0.85, SPLASH_DURATION_MS);
    assert.ok(late.percent >= 70 && late.percent < 100);
    assert.equal(late.sloganIndex, 2);

    const end = computeSplashFrame(SPLASH_DURATION_MS + 500, SPLASH_DURATION_MS);
    assert.equal(end.percent, 100);
    assert.equal(end.isDone, true);
    assert.match(end.stepLabel, /جاهز/);
  });

  it('clamps negative elapsed times safely to 0%', () => {
    const neg = computeSplashFrame(-250, SPLASH_DURATION_MS);
    assert.equal(neg.percent, 0);
    assert.equal(neg.isDone, false);
  });
});

describe('getSplashCanvasPalette & asset path', () => {
  it('provides distinct Light and Dark palettes harmonized with app theme tokens', () => {
    const light = getSplashCanvasPalette('light');
    const dark = getSplashCanvasPalette('dark');

    assert.equal(light.bgTop, '#FAFAF9');
    assert.equal(dark.bgTop, '#020617');
    assert.notEqual(light.dnaStrandA, dark.dnaStrandA);
    // PATCH beta-rc2 Lot 5 : copie canonique unique de l'icône (l'ancien
    // /assets/coach-sina/app-icon.png était un doublon MD5 supprimé).
    assert.equal(SPLASH_LOGO_SRC, '/icons/icon-512.png');
  });
});
