// src/lib/scientificVizEngine.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VIZ_ZOOM_MAX,
  VIZ_ZOOM_MIN,
  clampVizZoom,
  formatZoomPercent,
  mapValueToSvgCoord,
  resolveVizPreset,
  stepVizZoom,
} from './scientificVizEngine';

test('zoom scale stepping clamps safely within [1.0, 1.75] and resets to 100%', () => {
  assert.equal(clampVizZoom(0.5), VIZ_ZOOM_MIN);
  assert.equal(clampVizZoom(3.0), VIZ_ZOOM_MAX);
  assert.equal(stepVizZoom(1, 'in'), 1.25);
  assert.equal(stepVizZoom(1.25, 'in'), 1.5);
  assert.equal(stepVizZoom(1.75, 'in'), 1.75);
  assert.equal(stepVizZoom(1, 'out'), 1);
  assert.equal(stepVizZoom(1.5, 'reset'), 1);
  assert.equal(formatZoomPercent(1.25), '125%');
});

test('resolveVizPreset maps protein synthesis and metabolic graph presets cleanly', () => {
  assert.deepEqual(resolveVizPreset('protein-synthesis'), {
    unitId: 'u1',
    mode: 'schema',
    subMode: 'default',
  });
  assert.deepEqual(resolveVizPreset('metabolic-graph'), {
    unitId: 'u6',
    mode: 'graph',
    subMode: 'fermentation',
  });
  assert.deepEqual(resolveVizPreset('metabolic-schema'), {
    unitId: 'u6',
    mode: 'schema',
    subMode: 'atp38',
  });
  assert.deepEqual(resolveVizPreset('enzyme-kinetics'), {
    unitId: 'u3',
    mode: 'graph',
    subMode: 'substrate',
  });
  assert.deepEqual(resolveVizPreset(undefined, 'u4', 'graph', 'default'), {
    unitId: 'u4',
    mode: 'graph',
    subMode: 'default',
  });
});

test('mapValueToSvgCoord maps scientific values accurately onto SVG pixel coordinates', () => {
  assert.equal(mapValueToSvgCoord(0, 0, 100, 286, 52), 286);
  assert.equal(mapValueToSvgCoord(100, 0, 100, 286, 52), 52);
  assert.equal(mapValueToSvgCoord(50, 0, 100, 286, 52), 169);
});
