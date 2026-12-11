// src/lib/stateConsistencyCheck.ts
// On-app-load SHA-256 State Consistency Check for UserMethodoState and CurriculumProgress.
// Canonically serializes both state objects, computes real FIPS 180-4 SHA-256 digests
// (individual + device-bound combined hash), stores them in localStorage, and detects
// any manual tampering on load.

import type { CurriculumProgress } from './curriculumEngine';
import type { UserMethodoState } from './methodoEngine';
import {
  collectDeviceFingerprint,
  getStorageTamperEventsCount,
  sha256Hex,
} from './secureLocalStorage';

export const STATE_CONSISTENCY_STORAGE_KEY = 'kunz_state_integrity_sha256_v1';
export const METHODO_STATE_STORAGE_KEY = 'meftah_genz_dz_v2';
export const CURRICULUM_PROGRESS_STORAGE_KEY = 'kunz_genz_curriculum_v1';

export interface StateConsistencyHashes {
  methodoHash: string;
  curriculumHash: string;
  combinedHash: string;
}

export interface StoredStateConsistencyRecord extends StateConsistencyHashes {
  v: 1;
  alg: 'SHA-256';
  updatedAtIso: string;
}

export type ConsistencyTamperReason =
  | 'encrypted_storage_tampered'
  | 'missing_integrity_hash'
  | 'corrupted_integrity_record'
  | 'methodo_hash_mismatch'
  | 'curriculum_hash_mismatch'
  | 'combined_hash_mismatch';

export interface StateConsistencyCheckResult {
  valid: boolean;
  status: 'verified' | 'initialized' | 'tampered';
  reason?: ConsistencyTamperReason;
  expectedHashes: StateConsistencyHashes;
  storedRecord?: StoredStateConsistencyRecord | null;
}

export interface StateConsistencyStorageAdapter {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export interface StateConsistencyOptions {
  storage?: StateConsistencyStorageAdapter;
  deviceFingerprint?: string;
  tamperEventsCount?: number;
  now?: Date;
}

const SHA256_HEX_REGEX = /^[0-9a-f]{64}$/;

function resolveStorage(custom?: StateConsistencyStorageAdapter): StateConsistencyStorageAdapter | null {
  if (custom) return custom;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Deterministic canonical JSON serializer: sorts object keys lexicographically at
 * every nesting level so identical state objects always yield the exact same SHA-256 hash.
 */
export function canonicalizeForSha256(value: unknown): string {
  if (value === null) return 'null';
  const type = typeof value;
  if (type === 'boolean') return value ? 'true' : 'false';
  if (type === 'number') {
    if (!Number.isFinite(value as number)) return 'null';
    return Object.is(value, -0) ? '0' : JSON.stringify(value);
  }
  if (type === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) {
    const items = value.map((item) =>
      item === undefined || typeof item === 'function' || typeof item === 'symbol'
        ? 'null'
        : canonicalizeForSha256(item),
    );
    return `[${items.join(',')}]`;
  }
  if (type === 'object') {
    const obj = value as Record<string, unknown>;
    const sortedKeys = Object.keys(obj).sort();
    const pairs: string[] = [];
    for (const key of sortedKeys) {
      const propVal = obj[key];
      if (propVal === undefined || typeof propVal === 'function' || typeof propVal === 'symbol') {
        continue;
      }
      pairs.push(`${JSON.stringify(key)}:${canonicalizeForSha256(propVal)}`);
    }
    return `{${pairs.join(',')}}`;
  }
  return 'null';
}

export function computeStateConsistencyHashes(
  methodoState: UserMethodoState,
  curriculumProgress: CurriculumProgress,
  deviceFingerprint?: string,
): StateConsistencyHashes {
  const fingerprint = deviceFingerprint ?? collectDeviceFingerprint();
  const methodoCanonical = canonicalizeForSha256(methodoState);
  const curriculumCanonical = canonicalizeForSha256(curriculumProgress);

  const methodoHash = sha256Hex(`kunz:methodo:v1:${methodoCanonical}`);
  const curriculumHash = sha256Hex(`kunz:curriculum:v1:${curriculumCanonical}`);
  const combinedHash = sha256Hex(
    `kunz:combined:v1:${methodoHash}|${curriculumHash}|${fingerprint}`,
  );

  return {
    methodoHash,
    curriculumHash,
    combinedHash,
  };
}

export function readStoredStateConsistencyRecord(
  storage?: StateConsistencyStorageAdapter,
): { exists: boolean; record: StoredStateConsistencyRecord | null } {
  const store = resolveStorage(storage);
  if (!store) return { exists: false, record: null };

  let raw: string | null = null;
  try {
    raw = store.getItem(STATE_CONSISTENCY_STORAGE_KEY);
  } catch {
    return { exists: false, record: null };
  }

  if (raw === null) return { exists: false, record: null };

  try {
    const parsed = JSON.parse(raw) as Partial<StoredStateConsistencyRecord>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.v !== 1 ||
      parsed.alg !== 'SHA-256' ||
      typeof parsed.methodoHash !== 'string' ||
      typeof parsed.curriculumHash !== 'string' ||
      typeof parsed.combinedHash !== 'string' ||
      !SHA256_HEX_REGEX.test(parsed.methodoHash) ||
      !SHA256_HEX_REGEX.test(parsed.curriculumHash) ||
      !SHA256_HEX_REGEX.test(parsed.combinedHash)
    ) {
      return { exists: true, record: null };
    }
    return {
      exists: true,
      record: {
        v: 1,
        alg: 'SHA-256',
        methodoHash: parsed.methodoHash,
        curriculumHash: parsed.curriculumHash,
        combinedHash: parsed.combinedHash,
        updatedAtIso:
          typeof parsed.updatedAtIso === 'string'
            ? parsed.updatedAtIso
            : new Date().toISOString(),
      },
    };
  } catch {
    return { exists: true, record: null };
  }
}

export function recordStateConsistencySnapshot(
  methodoState: UserMethodoState,
  curriculumProgress: CurriculumProgress,
  options?: StateConsistencyOptions,
): StoredStateConsistencyRecord | null {
  const store = resolveStorage(options?.storage);
  const hashes = computeStateConsistencyHashes(
    methodoState,
    curriculumProgress,
    options?.deviceFingerprint,
  );
  const record: StoredStateConsistencyRecord = {
    v: 1,
    alg: 'SHA-256',
    ...hashes,
    updatedAtIso: (options?.now ?? new Date()).toISOString(),
  };

  if (!store) return record;
  try {
    store.setItem(STATE_CONSISTENCY_STORAGE_KEY, JSON.stringify(record));
    return record;
  } catch {
    return null;
  }
}

export function clearStateConsistencySnapshot(
  storage?: StateConsistencyStorageAdapter,
): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.removeItem(STATE_CONSISTENCY_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Verifies on app load that UserMethodoState and CurriculumProgress match their stored
 * SHA-256 integrity digests and that no encrypted-storage tamper events fired during boot.
 */
export function verifyStateConsistencyOnLoad(
  methodoState: UserMethodoState,
  curriculumProgress: CurriculumProgress,
  options?: StateConsistencyOptions,
): StateConsistencyCheckResult {
  const store = resolveStorage(options?.storage);
  const expectedHashes = computeStateConsistencyHashes(
    methodoState,
    curriculumProgress,
    options?.deviceFingerprint,
  );

  // 1. Check whether the encrypted storage layer already flagged tampering during initial read
  const tamperCount = options?.tamperEventsCount ?? getStorageTamperEventsCount();
  if (tamperCount > 0) {
    return {
      valid: false,
      status: 'tampered',
      reason: 'encrypted_storage_tampered',
      expectedHashes,
      storedRecord: null,
    };
  }

  if (!store) {
    return {
      valid: true,
      status: 'initialized',
      expectedHashes,
      storedRecord: null,
    };
  }

  const { exists, record } = readStoredStateConsistencyRecord(store);

  // 2. If no SHA-256 checksum record exists yet:
  //    - If neither state key exists in localStorage -> legitimate fresh install (initialize baseline)
  //    - If state keys exist without a checksum -> someone deleted the integrity hash (tampering!)
  if (!exists) {
    const hasPersistedMethodo = store.getItem(METHODO_STATE_STORAGE_KEY) !== null;
    const hasPersistedCurriculum = store.getItem(CURRICULUM_PROGRESS_STORAGE_KEY) !== null;
    if (hasPersistedMethodo || hasPersistedCurriculum) {
      return {
        valid: false,
        status: 'tampered',
        reason: 'missing_integrity_hash',
        expectedHashes,
        storedRecord: null,
      };
    }

    const initializedRecord = recordStateConsistencySnapshot(
      methodoState,
      curriculumProgress,
      options,
    );
    return {
      valid: true,
      status: 'initialized',
      expectedHashes,
      storedRecord: initializedRecord,
    };
  }

  // 3. Record exists but is malformed JSON or has invalid hex format
  if (!record) {
    return {
      valid: false,
      status: 'tampered',
      reason: 'corrupted_integrity_record',
      expectedHashes,
      storedRecord: null,
    };
  }

  // 4. Compare SHA-256 hashes in constant time
  if (!timingSafeHexEqual(record.methodoHash, expectedHashes.methodoHash)) {
    return {
      valid: false,
      status: 'tampered',
      reason: 'methodo_hash_mismatch',
      expectedHashes,
      storedRecord: record,
    };
  }

  if (!timingSafeHexEqual(record.curriculumHash, expectedHashes.curriculumHash)) {
    return {
      valid: false,
      status: 'tampered',
      reason: 'curriculum_hash_mismatch',
      expectedHashes,
      storedRecord: record,
    };
  }

  if (!timingSafeHexEqual(record.combinedHash, expectedHashes.combinedHash)) {
    return {
      valid: false,
      status: 'tampered',
      reason: 'combined_hash_mismatch',
      expectedHashes,
      storedRecord: record,
    };
  }

  return {
    valid: true,
    status: 'verified',
    expectedHashes,
    storedRecord: record,
  };
}
