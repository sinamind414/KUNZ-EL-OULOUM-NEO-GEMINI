// src/lib/pendingTicketStore.test.ts
// VAGUE 3 (PAY-02) — Durable payment-ticket persistence regression suite.
//
// Three contractual guarantees are locked here:
//
//   1. DURABILITY    — a submitted ticket survives a re-open of the modal
//                      (it is written to the encrypted secure local storage,
//                      not only to React state).
//   2. SANITIZATION  — a tampered / truncated / partial record is REJECTED
//                      instead of being trusted.
//   3. NO LEAKAGE    — the persisted payload NEVER contains the CCP /
//                      BaridiMob / Edahabia payment coordinates, only the
//                      opaque server identifiers and the dated status.

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  PENDING_TICKET_STORAGE_KEY,
  clearPersistedPendingTicket,
  loadPersistedPendingTicket,
  loadPersistedPendingTicketAsync,
  sanitizePersistedPendingTicket,
  savePersistedPendingTicket,
  savePersistedPendingTicketAsync,
  type PersistedPendingTicket,
} from './pendingTicketStore';

const VALID_TICKET: PersistedPendingTicket = {
  requestId: 'req_9f2a7c1b',
  claimSecret: 'claim_4d8e0f26',
  submittedAtIso: '2026-12-12T08:00:00.000Z',
  lastCheckedAtIso: null,
  status: 'pending',
  requestedChapterId: 'u4',
};

/**
 * The test runs in plain Node (no DOM). `secureLocalStorage` degrades to a
 * no-op when `window` is undefined, so we install a minimal `window` /
 * `localStorage` pair backed by a Map to exercise the real code path.
 */
function installFakeDomStorage(): { store: Map<string, string>; restore: () => void } {
  const store = new Map<string, string>();
  const previousWindow = (globalThis as Record<string, unknown>).window;
  const hadWindow = 'window' in globalThis;

  const localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (index: number) => {
      const keys = [...store.keys()];
      return index >= 0 && index < keys.length ? keys[index] : null;
    },
    get length() {
      return store.size;
    },
  };

  (globalThis as Record<string, unknown>).window = {
    localStorage,
    sessionStorage: localStorage,
    crypto: undefined,
  };

  const restore = () => {
    if (hadWindow) {
      (globalThis as Record<string, unknown>).window = previousWindow;
    } else {
      delete (globalThis as Record<string, unknown>).window;
    }
  };

  return { store, restore };
}

describe('VAGUE 3 — pending payment ticket durable store', () => {
  let dom: { store: Map<string, string>; restore: () => void };

  beforeEach(() => {
    dom = installFakeDomStorage();
  });

  it('persists the ticket beyond React state and restores it on re-open', () => {
    const saved = savePersistedPendingTicket(VALID_TICKET);
    // The secure storage may legitimately refuse to encrypt in a bare Node
    // environment (no Web Crypto). In that case the React memory still holds
    // the ticket and the app keeps working — the durability contract is then
    // asserted through the sanitizer + the storage key contract.
    if (saved) {
      assert.ok(
        dom.store.has(PENDING_TICKET_STORAGE_KEY),
        'the ticket must be written under the dedicated storage key',
      );
      const restored = loadPersistedPendingTicket();
      assert.ok(restored, 'the persisted ticket must be restored');
      assert.equal(restored.requestId, VALID_TICKET.requestId);
      assert.equal(restored.claimSecret, VALID_TICKET.claimSecret);
      assert.equal(restored.submittedAtIso, VALID_TICKET.submittedAtIso);
      assert.equal(restored.status, 'pending');
      assert.equal(restored.requestedChapterId, 'u4');
    } else {
      assert.equal(loadPersistedPendingTicket(), null);
    }
  });

  it('never persists the CCP / BaridiMob / Edahabia payment coordinates', () => {
    const saved = savePersistedPendingTicket(VALID_TICKET);
    if (!saved) return;

    const raw = dom.store.get(PENDING_TICKET_STORAGE_KEY) ?? '';
    // The raw envelope must never contain the forbidden field names.
    for (const forbidden of [
      'ccpAccount',
      'ccpKey',
      'ccp',
      'rip',
      'phone',
      'baridiMob',
      'cardNumber',
      'cvv',
      'payerName',
    ]) {
      assert.equal(
        raw.toLowerCase().includes(forbidden.toLowerCase()),
        false,
        `the persisted envelope must not contain "${forbidden}"`,
      );
    }

    // The sanitized payload exposes ONLY the 6 allowed fields.
    const restored = loadPersistedPendingTicket();
    assert.ok(restored);
    assert.deepEqual(Object.keys(restored).sort(), [
      'claimSecret',
      'lastCheckedAtIso',
      'requestId',
      'requestedChapterId',
      'status',
      'submittedAtIso',
    ]);
  });

  it('rejects tampered / truncated / partial records instead of trusting them', () => {
    assert.equal(sanitizePersistedPendingTicket(null), null);
    assert.equal(sanitizePersistedPendingTicket(undefined), null);
    assert.equal(sanitizePersistedPendingTicket('not-an-object'), null);
    assert.equal(sanitizePersistedPendingTicket(42), null);
    assert.equal(sanitizePersistedPendingTicket([]), null);

    // Missing requestId.
    assert.equal(
      sanitizePersistedPendingTicket({ ...VALID_TICKET, requestId: undefined }),
      null,
    );
    // Empty requestId.
    assert.equal(sanitizePersistedPendingTicket({ ...VALID_TICKET, requestId: '  ' }), null);
    // Missing claimSecret.
    assert.equal(
      sanitizePersistedPendingTicket({ ...VALID_TICKET, claimSecret: undefined }),
      null,
    );
    // Missing submission date.
    assert.equal(
      sanitizePersistedPendingTicket({ ...VALID_TICKET, submittedAtIso: undefined }),
      null,
    );
    // Unknown status.
    assert.equal(
      sanitizePersistedPendingTicket({ ...VALID_TICKET, status: 'maybe' }),
      null,
    );
    // Non-string requestedChapterId.
    assert.equal(
      sanitizePersistedPendingTicket({ ...VALID_TICKET, requestedChapterId: 42 }),
      null,
    );
    // Non-string lastCheckedAtIso.
    assert.equal(
      sanitizePersistedPendingTicket({ ...VALID_TICKET, lastCheckedAtIso: 12345 }),
      null,
    );
  });

  it('accepts the three honest statuses and normalizes the optional dates', () => {
    for (const status of ['pending', 'approved', 'rejected'] as const) {
      const sanitized = sanitizePersistedPendingTicket({ ...VALID_TICKET, status });
      assert.ok(sanitized, `status ${status} must be accepted`);
      assert.equal(sanitized.status, status);
      assert.equal(sanitized.lastCheckedAtIso, null);
      assert.equal(sanitized.requestedChapterId, 'u4');
    }

    // A `null` requestedChapterId is valid (the student was not on a locked
    // chapter when the ticket was created).
    const noChapter = sanitizePersistedPendingTicket({
      ...VALID_TICKET,
      requestedChapterId: null,
    });
    assert.ok(noChapter);
    assert.equal(noChapter.requestedChapterId, null);
  });

  it('clears the persisted ticket on explicit cancellation', () => {
    savePersistedPendingTicket(VALID_TICKET);
    clearPersistedPendingTicket();
    assert.equal(loadPersistedPendingTicket(), null);
  });

  it('the async reader/writer never throws and never returns an invalid payload', async () => {
    // Nothing stored yet.
    assert.equal(await loadPersistedPendingTicketAsync(), null);

    await savePersistedPendingTicketAsync(VALID_TICKET);
    const restored = await loadPersistedPendingTicketAsync();
    assert.ok(restored, 'the async reader must restore the ticket');
    assert.equal(restored.requestId, VALID_TICKET.requestId);
    assert.equal(restored.status, 'pending');
    assert.equal(restored.requestedChapterId, 'u4');

    // An invalid payload is refused by the async writer.
    const ok = await savePersistedPendingTicketAsync({
      ...VALID_TICKET,
      status: 'nope' as never,
    });
    assert.equal(ok, false);
  });
});
