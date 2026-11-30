import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkMeasurementAnomaly,
  formatShortFieldConfirmation,
  getAllAnomalies,
  parseSpokenNumber,
  parseVoiceInput,
  shouldAcceptTranscript,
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

test('parseVoiceInput handles mid-order voice edits, Hinglish edits, and action commands', () => {
  const editRes = parseVoiceInput('Change sleeve to 23');
  assert.equal(editRes.measurementUpdates.sleeve, 23);
  assert.deepEqual(editRes.changedKeys, ['sleeve']);

  const hinglishEdit = parseVoiceInput('sleeve change karke 23 karo');
  assert.equal(hinglishEdit.measurementUpdates.sleeve, 23);
  assert.deepEqual(hinglishEdit.changedKeys, ['sleeve']);
  assert.equal(hinglishEdit.standaloneNumber, undefined);

  const hinglishNeckEdit = parseVoiceInput('gala ko sadhe saat kar do');
  assert.equal(hinglishNeckEdit.measurementUpdates.neck, 7.5);
  assert.deepEqual(hinglishNeckEdit.changedKeys, ['neck']);

  assert.equal(parseVoiceInput('Undo last').action, 'undo');
  assert.equal(parseVoiceInput('pichla hatao').action, 'undo');
  assert.equal(parseVoiceInput('galti ho gayi hai').action, 'undo');
  assert.equal(parseVoiceInput('wapas hatao').action, 'undo');

  assert.equal(parseVoiceInput('mic chalu karo').action, 'start_mic');
  assert.equal(parseVoiceInput('mic on karo').action, 'start_mic');
  assert.equal(parseVoiceInput('start mic').action, 'start_mic');
  assert.equal(parseVoiceInput('sunna shuru karo').action, 'start_mic');
  assert.equal(parseVoiceInput('chalu karo').action, 'start_mic');
  assert.equal(parseVoiceInput('please resume listening').action, 'start_mic');
  assert.equal(parseVoiceInput('listening start karo').action, 'start_mic');

  assert.equal(parseVoiceInput('mic band karo').action, 'stop_mic');
  assert.equal(parseVoiceInput('mic band').action, 'stop_mic');
  assert.equal(parseVoiceInput('stop listening').action, 'stop_mic');
  assert.equal(parseVoiceInput('stop mic').action, 'stop_mic');
  assert.equal(parseVoiceInput('ruk jao').action, 'stop_mic');
  assert.equal(parseVoiceInput('sunna band karo').action, 'stop_mic');
  assert.equal(parseVoiceInput('please pause listening').action, 'stop_mic');
  assert.equal(parseVoiceInput('mic roko').action, 'stop_mic');

  assert.equal(parseVoiceInput('bol ke wapas batao').action, 'confirm');
  assert.equal(parseVoiceInput('saara naap batao').action, 'confirm');
  assert.equal(parseVoiceInput('wapas batao').action, 'confirm');
  assert.equal(parseVoiceInput('poora naap sunao').action, 'confirm');
  assert.equal(parseVoiceInput('repeat all').action, 'confirm');
  assert.equal(parseVoiceInput('read back').action, 'confirm');
  assert.equal(parseVoiceInput('read all measurements').action, 'confirm');

  assert.equal(parseVoiceInput('order save karo').action, 'save_order');
  assert.equal(parseVoiceInput('save order').action, 'save_order');
  assert.equal(parseVoiceInput('save karo').action, 'save_order');
  assert.equal(parseVoiceInput('order jama karo').action, 'save_order');
  assert.equal(parseVoiceInput('ye order rakho').action, 'save_order');

  assert.equal(parseVoiceInput('Take fabric photo').action, 'take_photo');
  assert.equal(parseVoiceInput('camera kholo').action, 'take_photo');
  assert.equal(parseVoiceInput('open camera').action, 'take_photo');
  assert.equal(parseVoiceInput('camera on karo').action, 'take_photo');
  assert.equal(parseVoiceInput('kapde ki photo khicho').action, 'take_photo');
  assert.equal(parseVoiceInput('fabric photo lo').action, 'take_photo');
  assert.equal(parseVoiceInput('tasveer len').action, 'take_photo');
  assert.equal(parseVoiceInput('click photo capture').action, 'take_photo');

  assert.equal(parseVoiceInput('english mein bolo').action, 'set_language_en');
  assert.equal(parseVoiceInput('angrezi karo').action, 'set_language_en');
  assert.equal(parseVoiceInput('switch language to english').action, 'set_language_en');
  assert.equal(parseVoiceInput('speak in english').action, 'set_language_en');
  assert.equal(parseVoiceInput('hindi se english karo').action, 'set_language_en');

  assert.equal(parseVoiceInput('hindi mein bol').action, 'set_language_hi');
  assert.equal(parseVoiceInput('hindi karo').action, 'set_language_hi');
  assert.equal(parseVoiceInput('switch to hindi bhasha').action, 'set_language_hi');
  assert.equal(parseVoiceInput('change language to hindi').action, 'set_language_hi');
  assert.equal(parseVoiceInput('english se hindi karo').action, 'set_language_hi');

  // Ensure normal tailoring phrases never trigger false-positive commands
  const normalOrder = parseVoiceInput('cotton kurta, collar neck, length 42');
  assert.equal(normalOrder.action, undefined);
  assert.equal(normalOrder.garmentType, 'Cotton Kurta');
  assert.equal(normalOrder.measurementUpdates.length, 42);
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

test('formatShortFieldConfirmation, buildSpokenConfirmation, and formatWhatsAppReceipt format clean English and Hindi summaries', () => {
  assert.equal(formatShortFieldConfirmation('chest', 32), 'Chest 32');
  assert.equal(formatShortFieldConfirmation('neck', 7.5), 'Neck 7.5');
  assert.equal(formatShortFieldConfirmation('chest', 32, 'hi'), 'सीना 32');
  assert.equal(formatShortFieldConfirmation('neck', 7.5, 'hi'), 'गला 7.5');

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

  const spokenHindi = buildSpokenConfirmation(sample, 'hi');
  assert.ok(spokenHindi.includes('Customer X के लिए Cotton Kurta नोट किया'));
  assert.ok(spokenHindi.includes('लंबाई 42'));
  assert.ok(spokenHindi.includes('आस्तीन 23'));
  assert.ok(spokenHindi.includes('डिलीवरी Tuesday'));

  const wa = formatWhatsAppReceipt(sample);
  assert.ok(wa.includes('Customer: Customer X'));
  assert.ok(wa.includes('Sleeve: 23"'));
  assert.ok(wa.includes('₹700'));
});

test('shouldAcceptTranscript filters low-confidence background murmurs unless tailoring keyword or command is present', () => {
  // Low-confidence background chatter & stray numbers are ignored
  assert.equal(shouldAcceptTranscript('haan bhaiya side mein rakh do', 0.42), false);
  assert.equal(shouldAcceptTranscript('32', 0.45), false);
  assert.equal(shouldAcceptTranscript('umm hello 45', 0.64), false);

  // Low-confidence clear tailoring keywords or voice commands still pass
  assert.equal(shouldAcceptTranscript('seena 38', 0.52), true);
  assert.equal(shouldAcceptTranscript('gala sadhe saat', 0.48), true);
  assert.equal(shouldAcceptTranscript('cotton kurta', 0.55), true);
  assert.equal(shouldAcceptTranscript('mic band karo', 0.5), true);
  assert.equal(shouldAcceptTranscript('chalu karo', 0.45), true);
  assert.equal(shouldAcceptTranscript('camera kholo', 0.51), true);
  assert.equal(shouldAcceptTranscript('english karo', 0.49), true);

  // High confidence (>= 0.65) or omitted/0 confidence is accepted
  assert.equal(shouldAcceptTranscript('32', 0.65), true);
  assert.equal(shouldAcceptTranscript('32', 0.91), true);
  assert.equal(shouldAcceptTranscript('32', 0), true);
  assert.equal(shouldAcceptTranscript('32', undefined), true);
  assert.equal(shouldAcceptTranscript('   ', 0.95), false);
});
