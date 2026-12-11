// src/lib/sensitivePaymentMasker.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  auditStorageForSensitivePaymentData,
  containsUnsafePaymentData,
  createSafePaymentPayloadForTransmission,
  isLikelyCardPan,
  isValidLuhn,
  maskCardNumberOrLast4,
  maskCcpAccount,
  maskCcpKey,
  maskPayerLabelForDisplay,
  maskPhoneNumber,
  maskRipNumber,
  maskTransactionRef,
  purgeUnsafePaymentDataFromStorage,
  sanitizePaymentFieldInput,
  type StorageLike,
} from './sensitivePaymentMasker';
import { createEmptyPaymentFields } from './subscriptionEngine';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike & {
  dump(): Record<string, string>;
} {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

test('partial numeric masking hides sensitive middle digits for cards, RIP, phone, CCP, and refs', () => {
  // Card / Edahabia last 4
  assert.equal(maskCardNumberOrLast4('4321'), '•••• •••• •••• 4321');
  assert.equal(maskCardNumberOrLast4('6280 5100 1234 4321'), '•••• •••• •••• 4321');
  assert.equal(maskCardNumberOrLast4('43'), '•••• •••• •••• ••43');
  assert.equal(maskCardNumberOrLast4(''), '');

  // BaridiMob 20-digit RIP
  const maskedRip = maskRipNumber('00799999001234567890');
  assert.equal(maskedRip, '0079 •••• •••• •••• 7890');
  assert.equal(maskedRip.includes('999900123456'), false);

  // Algerian phone
  const maskedPhone = maskPhoneNumber('0550123456');
  assert.equal(maskedPhone, '0550 •••• 56');
  assert.equal(maskedPhone.includes('1234'), false);

  // CCP account & key
  assert.equal(maskCcpAccount('12345678'), '••••5678');
  assert.equal(maskCcpAccount('12345678').includes('1234'), false);
  assert.equal(maskCcpKey('42'), '••');

  // Transaction references & activation codes
  assert.equal(maskTransactionRef('EDH-2026-449102'), 'EDH-••••-••9102');
  assert.equal(maskTransactionRef('KUNZ-9821-ABCD-7712'), 'KUNZ-••••-••••-7712');
  assert.equal(maskTransactionRef('REQ-2026-ABCDEF'), 'REQ-••••-••CDEF');
  assert.equal(maskTransactionRef(null), '—');

  // Payer label display sanitizer
  assert.equal(maskPayerLabelForDisplay('0550 •••• 56'), '0550 •••• 56');
  assert.equal(maskPayerLabelForDisplay('0550123456'), '0550 •••• 56');
  assert.equal(
    maskPayerLabelForDisplay('Card 6280 5100 1234 4321'),
    'Card •••• •••• •••• 4321',
  );
  assert.equal(
    maskPayerLabelForDisplay('RIP 00799999001234567890'),
    'RIP 0079 •••• •••• •••• 7890',
  );
});

test('Luhn and full card PAN detector flags Visa/Mastercard/Edahabia PANs without flagging 20-digit RIPs', () => {
  // Standard valid Luhn test Visa PAN
  assert.equal(isValidLuhn('4111111111111111'), true);
  assert.equal(isLikelyCardPan('4111 1111 1111 1111'), true);
  // Edahabia 6280 BIN (even if non-Luhn test card)
  assert.equal(isLikelyCardPan('6280 5100 1234 4321'), true);
  // Normal 20-digit Algerian RIP MUST NOT trigger PAN detector
  assert.equal(isLikelyCardPan('00799999001234567890'), false);
  // Short receipt numbers MUST NOT trigger PAN detector
  assert.equal(isLikelyCardPan('EDH-2026-449102'), false);
  assert.equal(isLikelyCardPan('DZ-2026-88412'), false);
});

test('sanitizePaymentFieldInput intercepts accidental full credit/Edahabia card pastes', () => {
  // Pasting full 16-digit card into edahabiaLast4 extracts ONLY last 4 digits + raises warning
  const edahabiaPaste = sanitizePaymentFieldInput('edahabiaLast4', '6280 5100 1234 4321');
  assert.equal(edahabiaPaste.value, '4321');
  assert.equal(edahabiaPaste.panDetected, true);
  assert.ok(edahabiaPaste.warningAr);

  // Typing normal 4 digits into edahabiaLast4 passes quietly
  const normalLast4 = sanitizePaymentFieldInput('edahabiaLast4', '4321');
  assert.equal(normalLast4.value, '4321');
  assert.equal(normalLast4.panDetected, false);
  assert.equal(normalLast4.warningAr, null);

  // Pasting a 16-digit Visa card into receipt reference strips the card number
  const refPaste = sanitizePaymentFieldInput('edahabiaReceiptRef', 'REF 4111-1111-1111-1111');
  assert.equal(refPaste.panDetected, true);
  assert.equal(refPaste.value.includes('4111'), false);
  assert.ok(refPaste.warningAr);

  // Pasting a 16-digit Edahabia card into BaridiMob RIP field rejects it & explains RIP starts with 00799999
  const ripCardMistake = sanitizePaymentFieldInput('baridimobRip', '6280510012344321');
  assert.equal(ripCardMistake.panDetected, true);
  assert.equal(ripCardMistake.value, '');
  assert.ok(ripCardMistake.warningAr?.includes('00799999'));

  // Entering a valid 20-digit RIP passes cleanly
  const validRip = sanitizePaymentFieldInput('baridimobRip', '00799999001234567890');
  assert.equal(validRip.panDetected, false);
  assert.equal(validRip.value, '00799999001234567890');
});

test('createSafePaymentPayloadForTransmission blanks unused method fields and strips PANs', () => {
  const dirtyFields = {
    ...createEmptyPaymentFields(),
    baridimobPhone: '0550123456',
    baridimobRip: '00799999001234567890',
    edahabiaReceiptRef: 'EDH-2026-449102',
    edahabiaLast4: '6280 5100 1234 4321',
    edahabiaHolderName: 'أمين بن علي',
    ccpAccount: '12345678',
    ccpKey: '42',
  };

  const payload = createSafePaymentPayloadForTransmission('edahabia', dirtyFields);
  assert.equal(payload.edahabiaLast4, '4321');
  assert.equal(payload.edahabiaReceiptRef, 'EDH-2026-449102');
  assert.equal(payload.edahabiaHolderName, 'أمين بن علي');
  // Unrelated BaridiMob & CCP fields must NOT be sent when Edahabia is selected
  assert.equal(payload.baridimobPhone, '');
  assert.equal(payload.baridimobRip, '');
  assert.equal(payload.ccpAccount, '');
  assert.equal(payload.ccpKey, '');
});

test('storage audit and purge remove unencrypted card/payment data while preserving legitimate app keys', () => {
  const local = createMemoryStorage({
    kunz_device_anchor_v1: '01234567890123456789012345678901', // allowlisted device anchor
    kunz_bac_svt_progress_v2: JSON.stringify({ xp: 240, streak: 4 }),
    kunz_daily_notification_pref_v1: JSON.stringify({ enabled: true, preferredTime: '19:30' }),
    kunz_annual_subscription_v1: JSON.stringify({ status: 'active' }),
    saved_credit_card: '4111 1111 1111 1111',
    payment_draft: JSON.stringify({ edahabiaCardNumber: '6280510012344321', cvv: '123' }),
    random_key_with_raw_pan: '{"note":"my card 6280 5100 1234 4321"}',
    random_key_with_rip: '00799999001234567890',
  });

  const session = createMemoryStorage({
    ccp_form_cache: JSON.stringify({ ccpAccount: '12345678', ccpKey: '42' }),
    ui_theme: 'light',
  });

  const preAudit = auditStorageForSensitivePaymentData(local);
  assert.equal(preAudit.safe, false);
  assert.ok(preAudit.flaggedKeys.includes('saved_credit_card'));
  assert.ok(preAudit.flaggedKeys.includes('payment_draft'));
  assert.ok(preAudit.flaggedKeys.includes('random_key_with_raw_pan'));
  assert.ok(preAudit.flaggedKeys.includes('random_key_with_rip'));
  assert.ok(preAudit.flaggedKeys.includes('kunz_annual_subscription_v1'));
  // Safe keys must NOT be flagged
  assert.equal(preAudit.flaggedKeys.includes('kunz_device_anchor_v1'), false);
  assert.equal(preAudit.flaggedKeys.includes('kunz_bac_svt_progress_v2'), false);
  assert.equal(preAudit.flaggedKeys.includes('kunz_daily_notification_pref_v1'), false);

  const purgeRes = purgeUnsafePaymentDataFromStorage([local, session]);
  assert.equal(purgeRes.removedKeys.length, 6);

  // After purge, both storages pass audit cleanly and legitimate keys remain intact
  assert.equal(auditStorageForSensitivePaymentData(local).safe, true);
  assert.equal(auditStorageForSensitivePaymentData(session).safe, true);
  assert.deepEqual(Object.keys(local.dump()).sort(), [
    'kunz_bac_svt_progress_v2',
    'kunz_daily_notification_pref_v1',
    'kunz_device_anchor_v1',
  ]);
  assert.deepEqual(Object.keys(session.dump()), ['ui_theme']);
  assert.equal(containsUnsafePaymentData('kunz_device_anchor_v1', '4111111111111111'), false);
});
