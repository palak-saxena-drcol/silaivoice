import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkMeasurementAnomaly,
  getAllAnomalies,
  parseSpokenNumber,
  parseVoiceInput,
} from './voiceParser';
import { buildSpokenConfirmation, formatWhatsAppReceipt } from './orderFormatting';
import type { TailorOrder } from '../types/order';

test('parseSpokenNumber converts integers, number words, and spoken fractions', () => {
  assert.equal(parseSpokenNumber('42'), 42);
  assert.equal(parseSpokenNumber('twenty-two and a half'), 22.5);
  assert.equal(parseSpokenNumber('twenty two and half'), 22.5);
  assert.equal(parseSpokenNumber('fifteen and a quarter'), 15.25);
  assert.equal(parseSpokenNumber('forty-one three quarters'), 41.75);
  assert.equal(parseSpokenNumber('four hundred twenty'), 420);
  assert.equal(parseSpokenNumber('18.5 inches'), 18.5);
});

test('parseVoiceInput extracts full tailoring utterance cleanly', () => {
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
});

test('parseVoiceInput handles spoken fractions inside measurement phrases', () => {
  const res = parseVoiceInput('sleeve twenty-two and a half, shoulder fifteen and a quarter');
  assert.equal(res.measurementUpdates.sleeve, 22.5);
  assert.equal(res.measurementUpdates.shoulder, 15.25);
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

test('checkMeasurementAnomaly catches unrealistic numbers like length 420 and suggests 42', () => {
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

test('buildSpokenConfirmation and formatWhatsAppReceipt format clean summaries', () => {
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
