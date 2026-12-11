import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildParentsWhatsappMessageAr,
  buildParentsWhatsappUrl,
} from './parentsWhatsappShare';

test('builds reassuring 890 DA individual parent message mentioning Algerian payment channels', () => {
  const msg = buildParentsWhatsappMessageAr({
    offerId: 'individual',
    requestedUnitTitleAr: 'دور البروتينات في الدفاع عن الذات (المناعة)',
  });
  assert.ok(msg.includes('890'));
  assert.ok(msg.includes('المناعة'));
  assert.ok(msg.includes('BaridiMob'));
  assert.ok(msg.includes('CCP'));
});

test('builds Pack Trio parent message highlighting 2,250 DA and 750 DA per student', () => {
  const msg = buildParentsWhatsappMessageAr({ offerId: 'trio' });
  assert.ok(msg.includes('2,250') || msg.includes('2250') || msg.includes('2٬250'));
  assert.ok(msg.includes('750'));
  assert.ok(msg.includes('3 تلاميذ'));
});

test('encodes WhatsApp URL cleanly with https://wa.me/?text=', () => {
  const url = buildParentsWhatsappUrl('مرحباً 890 دج');
  assert.ok(url.startsWith('https://wa.me/?text='));
  assert.ok(url.includes(encodeURIComponent('890')));
});
