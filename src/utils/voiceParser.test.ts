import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkMeasurementAnomaly,
  formatShortFieldConfirmation,
  getAllAnomalies,
  parseSpokenNumber,
  parseVoiceInput,
} from './voiceParser';
import { buildSpokenConfirmation, formatWhatsAppReceipt } from './orderFormatting';
import type { TailorOrder } from '../types/order';

test('parseSpokenNumber converts English & Hindi numbers and spoken fractions', () => {
  assert.equal(parseSpokenNumber('42'), 42);
  assert.equal(parseSpokenNumber('twenty-two and a half'), 22.5);
  assert.equal(parseSpokenNumber('twenty two and half'), 22.5);
  assert.equal(parseSpokenNumber('fifteen and a quarter'), 15.25);
  assert.equal(parseSpokenNumber('forty-one three quarters'), 41.75);
  assert.equal(parseSpokenNumber('four hundred twenty'), 420);
  assert.equal(parseSpokenNumber('18.5 inches'), 18.5);
  assert.equal(parseSpokenNumber('sadhe saat'), 7.5);
  assert.equal(parseSpokenNumber('sade saat'), 7.5);
  assert.equal(parseSpokenNumber('saade saat'), 7.5);
  assert.equal(parseSpokenNumber('saadhe saat'), 7.5);
  assert.equal(parseSpokenNumber('sada saat'), 7.5);
  assert.equal(parseSpokenNumber('saree saat'), 7.5);
  assert.equal(parseSpokenNumber('sade 7'), 7.5);
  assert.equal(parseSpokenNumber('sadhe 7'), 7.5);
  assert.equal(parseSpokenNumber('sada 7'), 7.5);
  assert.equal(parseSpokenNumber('saree 7'), 7.5);
  assert.equal(parseSpokenNumber('saree blouse'), null);
  assert.equal(parseSpokenNumber('sadhe baais'), 22.5);
  assert.equal(parseSpokenNumber('sava saat'), 7.25);
  assert.equal(parseSpokenNumber('paune aath'), 7.75);
});

test('parseVoiceInput matches phonetic Indian tailoring keywords across all fields', () => {
  assert.equal(parseVoiceInput('seena 38').measurementUpdates.chest, 38);
  assert.equal(parseVoiceInput('sina 36').measurementUpdates.chest, 36);
  assert.equal(parseVoiceInput('cena 34').measurementUpdates.chest, 34);
  assert.equal(parseVoiceInput('sheena 40').measurementUpdates.chest, 40);
  assert.equal(parseVoiceInput('chhati 38').measurementUpdates.chest, 38);
  assert.equal(parseVoiceInput('chati 37').measurementUpdates.chest, 37);

  assert.equal(parseVoiceInput('lambai 42').measurementUpdates.length, 42);
  assert.equal(parseVoiceInput('lamba 44').measurementUpdates.length, 44);
  assert.equal(parseVoiceInput('lambi 41').measurementUpdates.length, 41);

  assert.equal(parseVoiceInput('teera 15').measurementUpdates.shoulder, 15);
  assert.equal(parseVoiceInput('tira 14.5').measurementUpdates.shoulder, 14.5);
  assert.equal(parseVoiceInput('tera 16').measurementUpdates.shoulder, 16);

  assert.equal(parseVoiceInput('asteen 22').measurementUpdates.sleeve, 22);
  assert.equal(parseVoiceInput('astin 18').measurementUpdates.sleeve, 18);
  assert.equal(parseVoiceInput('austin 21').measurementUpdates.sleeve, 21);
  assert.equal(parseVoiceInput('baju 17').measurementUpdates.sleeve, 17);
  assert.equal(parseVoiceInput('baaju 19').measurementUpdates.sleeve, 19);
  assert.equal(parseVoiceInput('bazu 20').measurementUpdates.sleeve, 20);

  assert.equal(parseVoiceInput('kamar 32').measurementUpdates.waist, 32);
  assert.equal(parseVoiceInput('kamal 30').measurementUpdates.waist, 30);
  assert.equal(parseVoiceInput('comer 34').measurementUpdates.waist, 34);

  assert.equal(parseVoiceInput('gala sadhe saat').measurementUpdates.neck, 7.5);
  assert.equal(parseVoiceInput('gala sade saat').measurementUpdates.neck, 7.5);
  assert.equal(parseVoiceInput('gala sadhe 7').measurementUpdates.neck, 7.5);
  assert.equal(parseVoiceInput('gala sade 7').measurementUpdates.neck, 7.5);
  assert.equal(parseVoiceInput('gala saade 7').measurementUpdates.neck, 7.5);
  assert.equal(parseVoiceInput('gala saadhe 7').measurementUpdates.neck, 7.5);
  assert.equal(parseVoiceInput('gala sada 7').measurementUpdates.neck, 7.5);
  assert.equal(parseVoiceInput('gala saree 7').measurementUpdates.neck, 7.5);
  assert.equal(parseVoiceInput('galla 7').measurementUpdates.neck, 7);
  assert.equal(parseVoiceInput('gola 8').measurementUpdates.neck, 8);

  assert.equal(parseVoiceInput('modha 17').measurementUpdates.armhole, 17);
  assert.equal(parseVoiceInput('muddha 16.5').measurementUpdates.armhole, 16.5);
  assert.equal(parseVoiceInput('mudda 18').measurementUpdates.armhole, 18);

  assert.equal(parseVoiceInput('baju sadhe baais').measurementUpdates.sleeve, 22.5);
});

test('parseVoiceInput extracts full tailoring utterance and standalone numbers', () => {
  const res = parseVoiceInput(
    'Customer X, cotton kurta, length 42, shoulder 15, sleeve 22, collar neck, delivery Tuesday'
  );
  assert.equal(res.customerName, 'Customer X');
  assert.equal(res.garmentType, 'Cotton Kurta');
  assert.equal(res.fabricNote, 'Cotton');
  assert.equal(res.measurementUpdates.length, 42);
  assert.equal(res.measurementUpdates.shoulder, 15);
  assert.equal(res.measurementUpdates.sleeve, 22);
  assert.equal(res.neckStyle, 'Collar Neck');
  assert.equal(res.deliveryDay, 'Tuesday');
  assert.deepEqual(res.changedKeys.sort(), ['length', 'shoulder', 'sleeve'].sort());

  const standalone = parseVoiceInput('32');
  assert.equal(standalone.standaloneNumber, 32);
  assert.equal(standalone.changedKeys.length, 0);

  const standaloneFraction = parseVoiceInput('32.5');
  assert.equal(standaloneFraction.standaloneNumber, 32.5);
});

test('parseVoiceInput handles mid-order voice edits and action commands', () => {
  const editRes = parseVoiceInput('Change sleeve to 23');
  assert.equal(editRes.measurementUpdates.sleeve, 23);
  assert.deepEqual(editRes.changedKeys, ['sleeve']);

  const undoRes = parseVoiceInput('Undo last');
  assert.equal(undoRes.action, 'undo');

  const photoRes = parseVoiceInput('Take fabric photo');
  assert.equal(photoRes.action, 'take_photo');
});

test('checkMeasurementAnomaly catches length 420 -> 42 and gala 72 -> neck 7.5', () => {
  const galaWarning = checkMeasurementAnomaly('neck', 72);
  assert.ok(galaWarning);
  assert.equal(galaWarning.enteredValue, 72);
  assert.equal(galaWarning.suggestedValue, 7.5);
  assert.equal(galaWarning.question, 'Did you say neck 7.5?');

  assert.equal(checkMeasurementAnomaly('neck', 7.5), null);

  const warning = checkMeasurementAnomaly('length', 420);
  assert.ok(warning);
  assert.equal(warning.enteredValue, 420);
  assert.equal(warning.suggestedValue, 42);
  assert.equal(warning.question, 'Did you say length 42?');

  assert.equal(checkMeasurementAnomaly('length', 42), null);

  const all = getAllAnomalies({ length: 420, shoulder: 150, sleeve: 22 });
  assert.equal(all.length, 2);
  assert.equal(all[1].suggestedValue, 15);
});

test('formatShortFieldConfirmation, buildSpokenConfirmation, and formatWhatsAppReceipt format clean summaries', () => {
  assert.equal(formatShortFieldConfirmation('chest', 32), 'Chest 32');
  assert.equal(formatShortFieldConfirmation('neck', 7.5), 'Neck 7.5');

  const sample: TailorOrder = {
    id: 'SV-103',
    customerName: 'Customer X',
    garmentType: 'Cotton Kurta',
    neckStyle: 'Collar Neck',
    deliveryDay: 'Tuesday',
    priceInr: 700,
    measurements: {
      length: 42,
      shoulder: 15,
      sleeve: 23,
    },
    status: 'Active',
    createdAt: '2026-11-29T10:00:00.000Z',
    updatedAt: '2026-11-29T10:00:00.000Z',
  };

  const spoken = buildSpokenConfirmation(sample);
  assert.equal(
    spoken,
    'Logged cotton kurta for Customer X, length 42, shoulder 15, sleeve 23, collar neck, delivery Tuesday.'
  );

  const wa = formatWhatsAppReceipt(sample);
  assert.ok(wa.includes('Customer: Customer X'));
  assert.ok(wa.includes('Sleeve: 23"'));
  assert.ok(wa.includes('₹700'));
});
