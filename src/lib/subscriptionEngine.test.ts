// src/lib/subscriptionEngine.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANNUAL_PLAN_PRICE_DZD,
  INDIVIDUAL_MONTHLY_EQUIV_DZD,
  SUBSCRIPTION_OFFERS,
  TRIO_PLAN_PRICE_DZD,
  TRIO_PLAN_SEATS,
  TRIO_PRICE_PER_STUDENT_DZD,
  TRIO_SAVINGS_DZD,
  buildMaskedPayerLabel,
  buildSafeReceiptSummary,
  buildServerVerifiedSubscriptionState,
  buildTrioShareInviteTextAr,
  cancelAnnualSubscription,
  clearVerifiedServerGrants,
  computeBacSeasonExpiry,
  createDefaultSubscriptionState,
  createDemoPaymentFields,
  createEmptyPaymentFields,
  ensureDomainUnlockedWithServer,
  formatDzd,
  formatEdahabiaLast4,
  getDomainsAccessList,
  getProgramUnlockSummary,
  getSubscriptionOffer,
  isChapterUnlocked,
  isDomainUnlocked,
  isSubscriptionActive,
  isUnitUnlocked,
  validatePaymentInput,
  validateSubscriptionTokenOnServer,
} from './subscriptionEngine';

test('annual plan price is 890 DA (Option B) and free tier unlocks u1..u3 while locking u4 (Immunity), u5 (Nervous), and Domains 2 & 3', () => {
  assert.equal(ANNUAL_PLAN_PRICE_DZD, 890);
  assert.equal(formatDzd(ANNUAL_PLAN_PRICE_DZD), '890 دج');

  const freeState = createDefaultSubscriptionState();
  assert.equal(freeState.status, 'free');
  assert.equal(freeState.serverVerified, false);
  assert.equal(freeState.priceDzd, 890);

  assert.equal(isDomainUnlocked('d1', freeState), true);
  assert.equal(isDomainUnlocked('d2', freeState), false);
  assert.equal(isDomainUnlocked('d3', freeState), false);

  for (const ch of ['u1', 'u2', 'u3'] as const) {
    assert.equal(isChapterUnlocked(ch, freeState), true);
    assert.equal(isUnitUnlocked(ch, freeState), true);
  }

  for (const ch of ['u4', 'u5'] as const) {
    assert.equal(isChapterUnlocked(ch, freeState), false);
    assert.equal(isUnitUnlocked(ch, freeState), false);
  }

  for (const ch of [
    'd2-photo',
    'd2-resp',
    'd2-bilan',
    'd3-plates',
    'd3-earth',
    'd3-struct',
  ] as const) {
    assert.equal(isChapterUnlocked(ch, freeState), false);
  }
  assert.equal(isUnitUnlocked('u6', freeState), false);

  const summary = getProgramUnlockSummary(freeState);
  assert.equal(summary.unlockedCount, 3);
  assert.equal(summary.lockedCount, 8);
  assert.equal(summary.totalCount, 11);
});

test('tampered/unverified and forged-seal active subscription objects are rejected and keep u4, u5, and Domains 2 & 3 locked', () => {
  clearVerifiedServerGrants();
  const forgedUnverified = {
    ...createDefaultSubscriptionState(),
    status: 'active' as const,
    expiresAtIso: '2099-06-30T23:59:59.000Z',
    serverVerified: false,
    entitlementId: null,
  };
  assert.equal(isSubscriptionActive(forgedUnverified), false);
  assert.equal(isDomainUnlocked('d2', forgedUnverified), false);
  assert.equal(isDomainUnlocked('d3', forgedUnverified), false);
  assert.equal(isChapterUnlocked('u4', forgedUnverified), false);
  assert.equal(isChapterUnlocked('u5', forgedUnverified), false);
  assert.equal(isChapterUnlocked('d2-photo', forgedUnverified), false);
  assert.equal(isChapterUnlocked('d3-plates', forgedUnverified), false);

  // Even a manually forged object claiming serverVerified: true + fake validationSeal
  // MUST fail because it was never registered by a real backend validation response.
  const forgedWithFakeSeal = {
    ...createDefaultSubscriptionState(),
    status: 'active' as const,
    expiresAtIso: '2099-06-30T23:59:59.000Z',
    serverVerified: true,
    entitlementId: 'lic_forged_devtools',
    validationSeal: 'fake_seal_9999999999',
  };
  assert.equal(isSubscriptionActive(forgedWithFakeSeal), false);
  assert.equal(isDomainUnlocked('d2', forgedWithFakeSeal), false);
  assert.equal(isDomainUnlocked('d3', forgedWithFakeSeal), false);
  assert.equal(isChapterUnlocked('u4', forgedWithFakeSeal), false);
  assert.equal(isChapterUnlocked('u5', forgedWithFakeSeal), false);
});

test('BaridiMob, Edahabia (receipt-only), and CCP payment validations enforce formats and mask sensitive fields', () => {
  const emptyResult = validatePaymentInput('baridimob', createEmptyPaymentFields());
  assert.equal(emptyResult.valid, false);
  assert.ok(emptyResult.errors.baridimobPhone);
  assert.ok(emptyResult.errors.baridimobRip);

  const validBm = validatePaymentInput('baridimob', createDemoPaymentFields('baridimob'));
  assert.equal(validBm.valid, true);

  const edahabiaFields = createDemoPaymentFields('edahabia');
  assert.equal(validatePaymentInput('edahabia', edahabiaFields).valid, true);
  assert.equal(formatEdahabiaLast4('6280 5412 8890 4321'), '6280');
  assert.equal(formatEdahabiaLast4('ab432199'), '4321');
  assert.equal(buildMaskedPayerLabel('edahabia', edahabiaFields), '•••• •••• •••• 4321');
  assert.ok(buildSafeReceiptSummary('edahabia', edahabiaFields).includes('EDH-2026-449102'));

  const ccpFields = createDemoPaymentFields('ccp');
  assert.equal(validatePaymentInput('ccp', ccpFields).valid, true);
  const maskedCcp = buildMaskedPayerLabel('ccp', ccpFields);
  assert.equal(maskedCcp, 'CCP ••••5678 / ••');
  assert.equal(maskedCcp.includes('12345678'), false);
  assert.equal(maskedCcp.includes('42'), false);
});

test('Option B offer grid exposes exactly 2 all-inclusive plans (890 DA Individual & 2,250 DA Trio) with no 1,390 DA middle tier', () => {
  assert.equal(SUBSCRIPTION_OFFERS.length, 2);
  assert.equal(
    SUBSCRIPTION_OFFERS.some((offer) => offer.priceDzd === 1390),
    false,
  );

  const individual = getSubscriptionOffer('individual');
  assert.equal(individual.priceDzd, 890);
  assert.equal(individual.seats, 1);
  assert.equal(individual.monthlyEquivDzd, INDIVIDUAL_MONTHLY_EQUIV_DZD);
  assert.equal(individual.monthlyEquivDzd, 99);
  assert.equal(individual.codEligible, false);
  assert.equal(individual.savingsDzd, 0);

  const trio = getSubscriptionOffer('trio');
  assert.equal(trio.priceDzd, TRIO_PLAN_PRICE_DZD);
  assert.equal(trio.priceDzd, 2250);
  assert.equal(trio.seats, TRIO_PLAN_SEATS);
  assert.equal(trio.seats, 3);
  assert.equal(trio.pricePerStudentDzd, TRIO_PRICE_PER_STUDENT_DZD);
  assert.equal(trio.pricePerStudentDzd, 750);
  assert.equal(trio.savingsDzd, TRIO_SAVINGS_DZD);
  assert.equal(trio.savingsDzd, 420);
  assert.equal(trio.codEligible, true);

  const inviteText = buildTrioShareInviteTextAr();
  assert.ok(inviteText.includes('2,250'));
  assert.ok(inviteText.includes('750'));
  assert.ok(inviteText.includes('890'));
});

test('server-verified 890 DA subscription unlocks Domains 1, 2, 3 until June 30 and expires July 1', () => {
  const fallPurchase = new Date('2026-11-25T10:00:00.000Z');
  const expiresAt = computeBacSeasonExpiry(fallPurchase);

  const active = buildServerVerifiedSubscriptionState({
    entitlementId: 'lic_verified_001',
    activatedAtIso: fallPurchase.toISOString(),
    expiresAtIso: expiresAt.toISOString(),
    paymentMethod: 'baridimob',
    transactionRef: 'REQ-2026-ABCDEF',
    payerLabel: '0550 •••• 56',
  });

  assert.equal(active.status, 'active');
  assert.equal(active.serverVerified, true);
  assert.equal(active.expiresAtIso, '2027-06-30T23:59:59.000Z');

  const onBacEndDay = new Date('2027-06-30T18:00:00.000Z');
  const afterJune = new Date('2027-07-01T00:00:01.000Z');
  assert.equal(isSubscriptionActive(active, onBacEndDay), true);
  assert.equal(isDomainUnlocked('d2', active, onBacEndDay), true);
  assert.equal(isDomainUnlocked('d3', active, onBacEndDay), true);
  assert.equal(isSubscriptionActive(active, afterJune), false);
  assert.equal(isDomainUnlocked('d1', active, afterJune), true);
  assert.equal(isDomainUnlocked('d2', active, afterJune), false);
  assert.equal(isDomainUnlocked('d3', active, afterJune), false);

  const domains = getDomainsAccessList(active);
  assert.deepEqual(
    domains.map((d) => d.isUnlocked),
    [true, true, true],
  );
  assert.equal(isChapterUnlocked('u4', active, onBacEndDay), true);
  assert.equal(isChapterUnlocked('u5', active, onBacEndDay), true);
  assert.equal(isUnitUnlocked('u4', active, onBacEndDay), true);
  assert.equal(isUnitUnlocked('u5', active, onBacEndDay), true);
  assert.equal(isUnitUnlocked('u6', active), true);

  const canceled = cancelAnnualSubscription();
  assert.equal(isSubscriptionActive(canceled), false);
  assert.equal(isChapterUnlocked('u4', canceled), false);
  assert.equal(isChapterUnlocked('u5', canceled), false);
  assert.equal(isDomainUnlocked('d2', canceled), false);
  assert.equal(isDomainUnlocked('d3', canceled), false);
});

test('validateSubscriptionTokenOnServer & ensureDomainUnlockedWithServer enforce strict backend checks and fail closed', async () => {
  clearVerifiedServerGrants();

  // 1. Missing or malformed token is rejected before even calling backend
  const missingResult = await validateSubscriptionTokenOnServer({
    token: null,
    deviceId: 'dev_anchor_12345678',
  });
  assert.equal(missingResult.valid, false);
  assert.deepEqual(missingResult.unlockedDomains, ['d1']);
  assert.equal(isDomainUnlocked('d2', missingResult.state), false);

  // 2. Domain 1 is always unlocked without needing a paid token
  const d1Check = await ensureDomainUnlockedWithServer('d1', {
    token: null,
    deviceId: 'dev_anchor_12345678',
  });
  assert.equal(d1Check.unlocked, true);

  // 3. Valid backend 200 response with cryptographic validationSeal unlocks Majals 2 & 3
  const okFetch = (async () =>
    new Response(
      JSON.stringify({
        valid: true,
        domains: ['d1', 'd2', 'd3'],
        validatedAtIso: '2026-11-26T10:00:00.000Z',
        validationSeal: 'hmac_seal_verified_abc12345',
        license: {
          id: 'lic_backend_8899',
          activatedAtIso: '2026-11-26T09:00:00.000Z',
          expiresAtIso: '2027-06-30T23:59:59.000Z',
          paymentMethod: 'activation_code',
          transactionRef: 'KEY-2026-8899',
          payerLabel: '0661 •••• 44',
          devicesUsed: 1,
          maxDevices: 2,
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )) as unknown as typeof fetch;

  const d2Authorized = await ensureDomainUnlockedWithServer('d2', {
    token: 'payload_b64.sig_b64',
    deviceId: 'dev_anchor_12345678',
    fetchImpl: okFetch,
  });
  assert.equal(d2Authorized.unlocked, true);
  assert.equal(d2Authorized.state.paymentMethod, 'activation_code');
  assert.equal(isDomainUnlocked('d2', d2Authorized.state), true);
  assert.equal(isDomainUnlocked('d3', d2Authorized.state), true);

  // 4. Revoked / 403 backend response immediately clears grants and re-locks Majals 2 & 3
  const revokedFetch = (async () =>
    new Response(
      JSON.stringify({
        valid: false,
        domains: ['d1'],
        reason: 'license_revoked_or_inactive',
      }),
      { status: 403, headers: { 'Content-Type': 'application/json' } },
    )) as unknown as typeof fetch;

  const d3Denied = await ensureDomainUnlockedWithServer('d3', {
    token: 'payload_b64.sig_b64',
    deviceId: 'dev_anchor_12345678',
    fetchImpl: revokedFetch,
  });
  assert.equal(d3Denied.unlocked, false);
  // Previous state object must ALSO be invalidated once server revokes
  assert.equal(isDomainUnlocked('d2', d2Authorized.state), false);
  assert.equal(isDomainUnlocked('d3', d2Authorized.state), false);

  // 5. Network failure fails CLOSED
  const offlineFetch = (async () => {
    throw new Error('network down');
  }) as unknown as typeof fetch;
  const offlineRes = await ensureDomainUnlockedWithServer('d2', {
    token: 'payload_b64.sig_b64',
    deviceId: 'dev_anchor_12345678',
    fetchImpl: offlineFetch,
  });
  assert.equal(offlineRes.unlocked, false);
  assert.equal(offlineRes.reason, 'network_validation_failed');
});
