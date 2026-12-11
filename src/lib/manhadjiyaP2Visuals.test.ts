// src/lib/manhadjiyaP2Visuals.test.ts
// Unit tests guaranteeing 100% visual coverage across all 36 Manhadjiya Lot P2 items
// (3 Schema Craft Guides + 14 BAC Lab Techniques + 5 Document Protocols + 5 Ex1 Crafts + 9 Vault Techniques)
// and verifying every referenced Arabic plate resolves and exists on disk.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  BAC_LAB_TECHNIQUES_CATALOG,
  SCHEMA_CRAFT_GUIDES,
} from '../data/booksTreasureEnrichment';
import {
  DOCUMENT_PROTOCOLS,
  EX1_POINT_SAVING_CRAFTS,
  EXPERIMENTAL_TECHNIQUES,
} from '../data/methodoMasteryVault';
import {
  getDocProtocolVisual,
  getEx1CraftVisual,
  getLabTechniqueVisual,
  getSchemaCraftVisual,
  getVaultTechniqueVisual,
} from './manhadjiyaP2Visuals';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

function assertValidBundle(
  bundle: ReturnType<typeof getSchemaCraftVisual>,
  label: string,
) {
  assert.ok(bundle, `Missing P2 visual bundle for ${label}`);
  assert.ok(
    bundle.spec.drillGraphId || bundle.spec.customGraphId || bundle.plates.length > 0,
    `P2 bundle for ${label} has neither SVG graph nor plate`,
  );
  assert.equal(
    bundle.plates.length,
    bundle.spec.plateIds.length,
    `Some plateIds failed to resolve in SCIENTIFIC_PLATES for ${label}: ${bundle.spec.plateIds.join(', ')}`,
  );
  for (const plate of bundle.plates) {
    const filePath = path.join(PUBLIC_DIR, plate.url.replace(/^\/+/, ''));
    assert.ok(
      fs.existsSync(filePath),
      `Plate asset missing on disk for ${label}: ${plate.url} (${filePath})`,
    );
  }
}

test('All 3 Schema / Diagram Craft Guides resolve to valid visuals and disk assets', () => {
  assert.equal(SCHEMA_CRAFT_GUIDES.length, 3);
  for (const guide of SCHEMA_CRAFT_GUIDES) {
    assertValidBundle(getSchemaCraftVisual(guide.id), `SchemaGuide:${guide.id}`);
  }
});

test('All 14 BAC Lab Techniques resolve to valid visuals and disk assets', () => {
  assert.equal(BAC_LAB_TECHNIQUES_CATALOG.length, 14);
  for (const tech of BAC_LAB_TECHNIQUES_CATALOG) {
    assertValidBundle(getLabTechniqueVisual(tech.id), `LabTech:${tech.id}`);
  }
});

test('All 5 Document Analysis Protocols resolve to valid visuals and disk assets', () => {
  assert.equal(DOCUMENT_PROTOCOLS.length, 5);
  for (const doc of DOCUMENT_PROTOCOLS) {
    assertValidBundle(getDocProtocolVisual(doc.id), `DocProtocol:${doc.id}`);
  }
});

test('All 5 Exercise 1 Point-Saving Crafts resolve to valid visuals and disk assets', () => {
  assert.equal(EX1_POINT_SAVING_CRAFTS.length, 5);
  for (const craft of EX1_POINT_SAVING_CRAFTS) {
    assertValidBundle(getEx1CraftVisual(craft.id), `Ex1Craft:${craft.id}`);
  }
});

test('All 9 Experimental Techniques Atlas items resolve to valid visuals and disk assets', () => {
  assert.equal(EXPERIMENTAL_TECHNIQUES.length, 9);
  for (const tech of EXPERIMENTAL_TECHNIQUES) {
    assertValidBundle(getVaultTechniqueVisual(tech.id), `VaultTech:${tech.id}`);
  }
});
