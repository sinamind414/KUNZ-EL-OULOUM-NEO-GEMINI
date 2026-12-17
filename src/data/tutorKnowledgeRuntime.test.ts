// src/data/tutorKnowledgeRuntime.test.ts
// PATCH beta-rc2 Lot 2 — machine d'état explicite du chargement des opuscules :
// idle → loading → degraded (network/http/timeout/invalid_json/invalid_data)
// puis ready après retry réussi. Aucun faux « لم أجد » : l'échec est visible
// via getTutorKnowledgeState().

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  chargerTutorKnowledge,
  getTutorKnowledgeState,
  reessayerTutorKnowledge,
  tutorKnowledgeChargee,
  tutorKnowledgeSiChargee,
} from './tutorKnowledgeRuntime';
import type { TutorKnowledgeChunk } from '../tutorKnowledge';

const SAMPLE_CHUNK: TutorKnowledgeChunk = {
  id: 'chunk_test',
  unitId: 1,
  unitTitle: 'الدرس 1: اختبار',
  title: 'الدرس 1: اختبار - text',
  content: 'محتوى تجريبي للاختبار.',
  keywords: ['اختبار'],
};

function mockFetch(impl: (url: string, init?: RequestInit) => Promise<Response>): typeof fetch {
  return (async (url: string, init?: RequestInit) => impl(url, init)) as unknown as typeof fetch;
}

describe('PATCH beta-rc2 Lot 2 — état de chargement explicite (tutorKnowledgeRuntime)', () => {
  it('démarre en idle, passe en degraded sur chaque mode d’échec, puis ready après retry', async () => {
    assert.equal(getTutorKnowledgeState().status, 'idle');
    assert.equal(tutorKnowledgeChargee(), false);

    // 1) fetch rejeté (réseau coupé) → degraded/network
    await chargerTutorKnowledge(mockFetch(async () => {
      throw new TypeError('Failed to fetch');
    }));
    assert.equal(getTutorKnowledgeState().status, 'degraded');
    assert.equal(getTutorKnowledgeState().errorReason, 'network');
    assert.equal(tutorKnowledgeSiChargee(), null);

    // 2) HTTP 404 → degraded/http_404
    await reessayerTutorKnowledge(mockFetch(async () => new Response('not found', { status: 404 })));
    assert.equal(getTutorKnowledgeState().status, 'degraded');
    assert.equal(getTutorKnowledgeState().errorReason, 'http_404');

    // 3) JSON invalide → degraded/invalid_json
    await reessayerTutorKnowledge(mockFetch(async () => ({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('Unexpected token < in JSON');
      },
    }) as unknown as Response));
    assert.equal(getTutorKnowledgeState().status, 'degraded');
    assert.equal(getTutorKnowledgeState().errorReason, 'invalid_json');

    // 4) Timeout (AbortError du signal) → degraded/timeout
    await reessayerTutorKnowledge(mockFetch(async () => {
      const e = new Error('The operation was aborted');
      e.name = 'AbortError';
      throw e;
    }));
    assert.equal(getTutorKnowledgeState().status, 'degraded');
    assert.equal(getTutorKnowledgeState().errorReason, 'timeout');

    // 5) Payload vide → degraded/invalid_data
    await reessayerTutorKnowledge(mockFetch(async () => Response.json([])));
    assert.equal(getTutorKnowledgeState().status, 'degraded');
    assert.equal(getTutorKnowledgeState().errorReason, 'invalid_data');

    // 6) Retry réussi → ready, données disponibles, erreur effacée.
    await reessayerTutorKnowledge(mockFetch(async () => Response.json([SAMPLE_CHUNK])));
    assert.equal(getTutorKnowledgeState().status, 'ready');
    assert.equal(getTutorKnowledgeState().errorReason, undefined);
    assert.equal(tutorKnowledgeChargee(), true);
    assert.deepEqual(tutorKnowledgeSiChargee()?.map((c) => c.id), ['chunk_test']);
  });
});
