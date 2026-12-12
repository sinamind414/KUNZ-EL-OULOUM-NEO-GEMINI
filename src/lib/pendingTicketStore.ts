// src/lib/pendingTicketStore.ts
// VAGUE 3 (PAY-02) — DURABLE PAYMENT-TICKET PERSISTENCE.
//
// WHY THIS FILE EXISTS
// A student who submits a BaridiMob / Edahabia / CCP receipt and then closes
// the app (or loses the network) MUST NOT be asked to pay a second time.
// The pending ticket therefore survives the React lifecycle and is restored on
// the next open of the subscription modal.
//
// SECURITY CONTRACT (hard rules, audited):
//   * ONLY these fields are persisted:
//       - requestId        (opaque server identifier of the payment request)
//       - claimSecret      (opaque server claim token)
//       - submittedAtIso   (date of submission)
//       - lastCheckedAtIso (date of the last status check)
//       - status           ('pending' | 'approved' | 'rejected')
//       - requestedChapterId (which locked chapter the student wanted)
//   * NEVER persisted: CCP account number, CCP key (Clé), BaridiMob phone
//     number, RIP, Edahabia card data, CVV, full card numbers, payer name.
//   * The payload is encrypted at rest with the project's secure local storage
//     (encrypt-then-MAC + AES-256-GCM upgrade) and is bound to the device
//     fingerprint.

import {
  readEncryptedStorage,
  writeEncryptedStorage,
  readEncryptedStorageAsync,
  writeEncryptedStorageAsync,
} from './secureLocalStorage';

export const PENDING_TICKET_STORAGE_KEY = 'kunz_pending_payment_ticket_v1';

export type PendingTicketStatus = 'pending' | 'approved' | 'rejected';

export interface PersistedPendingTicket {
  requestId: string;
  claimSecret: string;
  submittedAtIso: string;
  lastCheckedAtIso: string | null;
  status: PendingTicketStatus;
  requestedChapterId: string | null;
}

const VALID_STATUSES: ReadonlySet<string> = new Set<PendingTicketStatus>([
  'pending',
  'approved',
  'rejected',
]);

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Strict runtime validation of the persisted payload.
 * A tampered / truncated / partial record is rejected and discarded instead of
 * being trusted.
 */
export function sanitizePersistedPendingTicket(
  raw: unknown,
): PersistedPendingTicket | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Record<string, unknown>;

  if (!isNonEmptyString(candidate.requestId)) return null;
  if (!isNonEmptyString(candidate.claimSecret)) return null;
  if (!isNonEmptyString(candidate.submittedAtIso)) return null;

  const status = candidate.status;
  if (!isNonEmptyString(status) || !VALID_STATUSES.has(status)) return null;

  const requestedChapterId = candidate.requestedChapterId;
  if (
    requestedChapterId !== null &&
    requestedChapterId !== undefined &&
    !isNonEmptyString(requestedChapterId)
  ) {
    return null;
  }

  const lastCheckedAtIso = candidate.lastCheckedAtIso;
  if (
    lastCheckedAtIso !== null &&
    lastCheckedAtIso !== undefined &&
    !isNonEmptyString(lastCheckedAtIso)
  ) {
    return null;
  }

  return {
    requestId: candidate.requestId,
    claimSecret: candidate.claimSecret,
    submittedAtIso: candidate.submittedAtIso,
    lastCheckedAtIso:
      isNonEmptyString(lastCheckedAtIso) ? lastCheckedAtIso : null,
    status: status as PendingTicketStatus,
    requestedChapterId: isNonEmptyString(requestedChapterId)
      ? requestedChapterId
      : null,
  };
}

/**
 * Synchronous save (encrypt-then-MAC envelope).
 * Returns false when the secure storage is unavailable (private mode, quota,
 * ...): the caller keeps the ticket in React memory and the app still works.
 */
export function savePersistedPendingTicket(
  ticket: PersistedPendingTicket,
): boolean {
  const sanitized = sanitizePersistedPendingTicket(ticket);
  if (!sanitized) return false;
  return writeEncryptedStorage(PENDING_TICKET_STORAGE_KEY, sanitized);
}

/**
 * Synchronous load.
 * Returns null when nothing is stored, when the payload is invalid, or when
 * the stored envelope requires the async AES-GCM reader (`async_required`).
 */
export function loadPersistedPendingTicket(): PersistedPendingTicket | null {
  const res = readEncryptedStorage<unknown>(PENDING_TICKET_STORAGE_KEY);
  if (!res.ok) return null;
  return sanitizePersistedPendingTicket(res.data);
}

/**
 * Async load (AES-256-GCM envelopes, with transparent migration of the legacy
 * authenticated envelope). This is the preferred reader: it handles BOTH
 * storage formats.
 */
export async function loadPersistedPendingTicketAsync(): Promise<PersistedPendingTicket | null> {
  const res = await readEncryptedStorageAsync<unknown>(PENDING_TICKET_STORAGE_KEY);
  if (!res.ok) return null;
  return sanitizePersistedPendingTicket(res.data);
}

/**
 * Async save with AES-256-GCM. Falls back to the legacy authenticated
 * envelope when Web Crypto is unavailable.
 */
export async function savePersistedPendingTicketAsync(
  ticket: PersistedPendingTicket,
): Promise<boolean> {
  const sanitized = sanitizePersistedPendingTicket(ticket);
  if (!sanitized) return false;
  return writeEncryptedStorageAsync(PENDING_TICKET_STORAGE_KEY, sanitized);
}

/**
 * Removes the persisted ticket (confirmed activation or explicit cancel).
 */
export function clearPersistedPendingTicket(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PENDING_TICKET_STORAGE_KEY);
  } catch {
    // Ignore storage errors — the in-memory state is cleared by the caller.
  }
}
