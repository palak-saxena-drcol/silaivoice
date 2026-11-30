import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDeliveryDaySpokenSummary,
  buildPriceLookupSpokenSummary,
  checkMeasurementAnomaly,
  doesOrderMatchSearchQuery,
  extractPriceLookupAmount,
  findMatchingOrderByVoiceQuery,
  findOrdersByDeliveryDay,
  findOrdersByGarmentQuery,
  findOrdersByPrice,
  formatShortFieldConfirmation,
  getAllAnomalies,
  normalizeCustomerHomophones,
  parseDashboardVoiceCommand,
  parseNavigationCommand,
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
  assert.equal(parseSpokenNumber('sawa paanch'), 5.25);
  assert.equal(parseSpokenNumber('sawa 5'), 5.25);
  assert.equal(parseSpokenNumber('paune aath'), 7.75);
  assert.equal(parseSpokenNumber('paune 8'), 7.75);
  assert.equal(parseSpokenNumber('paune chaar'), 3.75);
  assert.equal(parseSpokenNumber('paune 4'), 3.75);
  assert.equal(parseSpokenNumber('pauna 4'), 3.75);
  assert.equal(parseSpokenNumber('dedh'), 1.5);
  assert.equal(parseSpokenNumber('dhai'), 2.5);
  assert.equal(parseSpokenNumber('7:30'), 7.5);
  assert.equal(parseSpokenNumber('22:30'), 22.5);
  assert.equal(parseSpokenNumber('15:30'), 15.5);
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
  assert.equal(parseVoiceInput('gala 7:30').measurementUpdates.neck, 7.5);
  assert.equal(parseVoiceInput('gala 7.5.').measurementUpdates.neck, 7.5);
  assert.equal(parseVoiceInput('neck size 7.5').measurementUpdates.neck, 7.5);
  assert.equal(parseVoiceInput('gala sawa paanch').measurementUpdates.neck, 5.25);
  assert.equal(parseVoiceInput('gala paune aath').measurementUpdates.neck, 7.75);
  assert.equal(parseVoiceInput('gala dedh').measurementUpdates.neck, 1.5);
  assert.equal(parseVoiceInput('sleeve dhai').measurementUpdates.sleeve, 2.5);
  assert.equal(parseVoiceInput('sleeve 22:30').measurementUpdates.sleeve, 22.5);
  assert.equal(parseVoiceInput('shoulder 15:30').measurementUpdates.shoulder, 15.5);
  assert.equal(parseVoiceInput('galla 7').measurementUpdates.neck, 7);
  assert.equal(parseVoiceInput('gola 8').measurementUpdates.neck, 8);

  assert.equal(parseVoiceInput('modha 17').measurementUpdates.armhole, 17);
  assert.equal(parseVoiceInput('muddha 16.5').measurementUpdates.armhole, 16.5);
  assert.equal(parseVoiceInput('mudda 18').measurementUpdates.armhole, 18);
  assert.equal(parseVoiceInput('seat 40').measurementUpdates.hip, 40);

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

test('parseNavigationCommand and findMatchingOrderByVoiceQuery handle dashboard back and open customer intents', () => {
  for (const phrase of ['peeche jao', 'piche jao', 'back jao', 'go back', 'dashboard jao']) {
    const parsed = parseVoiceInput(phrase);
    assert.equal(parsed.action, 'navigate_dashboard');
    assert.equal(parseNavigationCommand(phrase)?.action, 'navigate_dashboard');
  }

  const openA = parseVoiceInput('Customer A open karo');
  assert.equal(openA.action, 'open_customer');
  assert.equal(openA.targetCustomerQuery, 'Customer A');

  const openMeera = parseVoiceInput('Meera open karo');
  assert.equal(openMeera.action, 'open_customer');
  assert.equal(openMeera.targetCustomerQuery, 'Meera');

  const openKaOrder = parseVoiceInput('Meera Devi ka order kholo');
  assert.equal(openKaOrder.action, 'open_customer');
  assert.equal(openKaOrder.targetCustomerQuery, 'Meera Devi');

  const openCustomerBOrder = parseVoiceInput('Customer B ka order kholo');
  assert.equal(openCustomerBOrder.action, 'open_customer');
  assert.equal(openCustomerBOrder.targetCustomerQuery, 'Customer B');

  // Ensure "camera kholo" still triggers take_photo rather than open_customer
  assert.equal(parseVoiceInput('camera kholo').action, 'take_photo');

  const sampleOrders: TailorOrder[] = [
    {
      id: 'SV-101',
      customerName: 'Customer A',
      garmentType: 'Cotton Kurta',
      deliveryDay: 'Thursday',
      measurements: { length: 42 },
      status: 'Cutting',
      createdAt: '2026-11-28T09:30:00.000Z',
      updatedAt: '2026-11-28T09:30:00.000Z',
    },
    {
      id: 'SV-102',
      customerName: 'Meera Devi',
      garmentType: 'Festive Suit',
      deliveryDay: 'Saturday',
      measurements: { length: 44 },
      status: 'Active',
      createdAt: '2026-11-29T08:15:00.000Z',
      updatedAt: '2026-11-29T08:15:00.000Z',
    },
  ];

  assert.equal(findMatchingOrderByVoiceQuery(sampleOrders, 'Customer A')?.id, 'SV-101');
  assert.equal(findMatchingOrderByVoiceQuery(sampleOrders, 'Meera')?.id, 'SV-102');
  assert.equal(findMatchingOrderByVoiceQuery(sampleOrders, 'customer Meera')?.id, 'SV-102');
  assert.equal(findMatchingOrderByVoiceQuery(sampleOrders, 'Unknown XYZ'), null);
});

test('normalizeCustomerHomophones, findMatchingOrderByVoiceQuery, and doesOrderMatchSearchQuery match single-letter homophones', () => {
  const homophoneCases: Array<[string, string]> = [
    ['be', 'b'],
    ['bee', 'b'],
    ['see', 'c'],
    ['sea', 'c'],
    ['dee', 'd'],
    ['ee', 'e'],
    ['gee', 'g'],
    ['ji', 'g'],
    ['jay', 'j'],
    ['kay', 'k'],
    ['ke', 'k'],
    ['pee', 'p'],
    ['queue', 'q'],
    ['are', 'r'],
    ['tea', 't'],
    ['tee', 't'],
    ['you', 'u'],
    ['why', 'y'],
  ];

  for (const [spoken, expectedLetter] of homophoneCases) {
    assert.equal(normalizeCustomerHomophones(spoken), expectedLetter);
    assert.equal(
      normalizeCustomerHomophones(`Customer ${spoken}`),
      `customer ${expectedLetter}`
    );
  }

  const singleLetterOrders: TailorOrder[] = [
    {
      id: 'SV-201',
      customerName: 'Customer A',
      garmentType: 'Cotton Kurta',
      deliveryDay: 'Thursday',
      measurements: { length: 42 },
      status: 'Cutting',
      createdAt: '2026-11-28T09:30:00.000Z',
      updatedAt: '2026-11-28T09:30:00.000Z',
    },
    {
      id: 'SV-202',
      customerName: 'Customer B',
      garmentType: 'Festive Suit',
      deliveryDay: 'Saturday',
      measurements: { length: 44 },
      status: 'Active',
      createdAt: '2026-11-29T08:15:00.000Z',
      updatedAt: '2026-11-29T08:15:00.000Z',
    },
    ...['C', 'D', 'E', 'G', 'J', 'K', 'P', 'Q', 'R', 'T', 'U', 'Y'].map((letter, idx) => ({
      id: `SV-30${idx}`,
      customerName: `Customer ${letter}`,
      garmentType: 'Custom Kurta',
      deliveryDay: 'Monday',
      measurements: { length: 40 },
      status: 'Active' as const,
      createdAt: '2026-11-29T08:15:00.000Z',
      updatedAt: '2026-11-29T08:15:00.000Z',
    })),
  ];

  // Exact user examples: "Customer be open karo" & "be ka order kholo" -> Customer B
  const cmd1 = parseVoiceInput('Customer be open karo');
  assert.equal(cmd1.action, 'open_customer');
  assert.equal(
    findMatchingOrderByVoiceQuery(singleLetterOrders, cmd1.targetCustomerQuery || '')?.customerName,
    'Customer B'
  );

  const cmd2 = parseVoiceInput('be ka order kholo');
  assert.equal(cmd2.action, 'open_customer');
  assert.equal(
    findMatchingOrderByVoiceQuery(singleLetterOrders, cmd2.targetCustomerQuery || '')?.customerName,
    'Customer B'
  );

  // Every homophone matches its corresponding Customer <Letter> for both open & search
  for (const [spoken, expectedLetter] of homophoneCases) {
    const openByPhrase = parseVoiceInput(`${spoken} ka order kholo`);
    assert.equal(openByPhrase.action, 'open_customer');
    assert.equal(
      findMatchingOrderByVoiceQuery(
        singleLetterOrders,
        openByPhrase.targetCustomerQuery || ''
      )?.customerName,
      `Customer ${expectedLetter.toUpperCase()}`,
      `Failed open order for "${spoken} ka order kholo"`
    );

    const openWithCustomerPrefix = parseVoiceInput(`Customer ${spoken} open karo`);
    assert.equal(openWithCustomerPrefix.action, 'open_customer');
    assert.equal(
      findMatchingOrderByVoiceQuery(
        singleLetterOrders,
        openWithCustomerPrefix.targetCustomerQuery || ''
      )?.customerName,
      `Customer ${expectedLetter.toUpperCase()}`,
      `Failed open order for "Customer ${spoken} open karo"`
    );

    const expectedOrder = singleLetterOrders.find(
      (o) => o.customerName === `Customer ${expectedLetter.toUpperCase()}`
    )!;
    assert.equal(
      doesOrderMatchSearchQuery(expectedOrder, spoken),
      true,
      `Failed search match for "${spoken}"`
    );
    assert.equal(
      doesOrderMatchSearchQuery(expectedOrder, `Customer ${spoken}`),
      true,
      `Failed search match for "Customer ${spoken}"`
    );
  }

  // Searching "be" should match Customer B and NOT falsely match Customer A (even with Banarasi/Boat words)
  assert.equal(doesOrderMatchSearchQuery(singleLetterOrders[0], 'be'), false);
  assert.equal(doesOrderMatchSearchQuery(singleLetterOrders[1], 'be'), true);
  assert.equal(doesOrderMatchSearchQuery(singleLetterOrders[1], 'bee'), true);
  assert.equal(doesOrderMatchSearchQuery(singleLetterOrders[1], 'Customer bee'), true);

  // Real name "Jay Kumar" takes priority when present over "Customer J"
  const withJayKumar: TailorOrder[] = [
    ...singleLetterOrders,
    {
      id: 'SV-400',
      customerName: 'Jay Kumar',
      garmentType: 'Linen Kurta',
      deliveryDay: 'Friday',
      measurements: { length: 41 },
      status: 'Active',
      createdAt: '2026-11-29T08:15:00.000Z',
      updatedAt: '2026-11-29T08:15:00.000Z',
    },
  ];
  assert.equal(findMatchingOrderByVoiceQuery(withJayKumar, 'jay')?.id, 'SV-400');
  assert.equal(findMatchingOrderByVoiceQuery(withJayKumar, 'Customer jay')?.customerName, 'Customer J');
});

test('parseDashboardVoiceCommand, findOrdersByGarmentQuery, findOrdersByDeliveryDay, and buildDeliveryDaySpokenSummary handle all Dashboard intents', () => {
  // 1. Customer open intents (including homophones)
  assert.deepEqual(parseDashboardVoiceCommand('Customer B open karo'), {
    type: 'open_customer',
    customerQuery: 'Customer B',
  });
  assert.deepEqual(parseDashboardVoiceCommand('Customer be kholo'), {
    type: 'open_customer',
    customerQuery: 'Customer be',
  });
  assert.deepEqual(parseDashboardVoiceCommand('Meera ka order open karo'), {
    type: 'open_customer',
    customerQuery: 'Meera',
  });

  // 2. Garment open & filter intents
  assert.deepEqual(parseDashboardVoiceCommand('Festive suit wala open karo'), {
    type: 'garment',
    garmentQuery: 'Festive Suit',
    wantsOpen: true,
  });
  assert.deepEqual(parseDashboardVoiceCommand('Cotton kurta kholo'), {
    type: 'garment',
    garmentQuery: 'Cotton Kurta',
    wantsOpen: true,
  });
  assert.deepEqual(parseDashboardVoiceCommand('Blouse dikhao'), {
    type: 'garment',
    garmentQuery: 'Blouse',
    wantsOpen: false,
  });

  // 3. Delivery day intents (Hindi & English)
  assert.deepEqual(
    parseDashboardVoiceCommand('Tuesday ko jo delivery hai uske price aur sab batao'),
    {
      type: 'delivery_day',
      deliveryDay: 'Tuesday',
      wantsOpen: false,
    }
  );
  assert.deepEqual(parseDashboardVoiceCommand('Tuesday delivery open karo'), {
    type: 'delivery_day',
    deliveryDay: 'Tuesday',
    wantsOpen: true,
  });
  assert.deepEqual(parseDashboardVoiceCommand('Friday wale orders batao'), {
    type: 'delivery_day',
    deliveryDay: 'Friday',
    wantsOpen: false,
  });
  assert.deepEqual(parseDashboardVoiceCommand('shaniwar ki delivery batao'), {
    type: 'delivery_day',
    deliveryDay: 'Saturday',
    wantsOpen: false,
  });

  const orders: TailorOrder[] = [
    {
      id: 'SV-101',
      customerName: 'Customer A',
      garmentType: 'Cotton Kurta',
      deliveryDay: 'Tuesday',
      priceInr: 700,
      measurements: { length: 42 },
      status: 'Cutting',
      createdAt: '2026-11-28T09:30:00.000Z',
      updatedAt: '2026-11-28T09:30:00.000Z',
    },
    {
      id: 'SV-102',
      customerName: 'Customer B',
      garmentType: 'Festive Suit',
      fabricNote: 'Banarasi Silk',
      deliveryDay: 'Saturday',
      priceInr: 1450,
      measurements: { length: 44 },
      status: 'Active',
      createdAt: '2026-11-29T08:15:00.000Z',
      updatedAt: '2026-11-29T08:15:00.000Z',
    },
    {
      id: 'SV-103',
      customerName: 'Meera Devi',
      garmentType: 'Saree Blouse',
      deliveryDay: 'Friday',
      priceInr: 550,
      measurements: { chest: 36 },
      status: 'Active',
      createdAt: '2026-11-29T09:00:00.000Z',
      updatedAt: '2026-11-29T09:00:00.000Z',
    },
    {
      id: 'SV-104',
      customerName: 'Radha',
      garmentType: 'Lehenga Blouse',
      deliveryDay: 'Friday',
      priceInr: 900,
      measurements: { chest: 34 },
      status: 'Active',
      createdAt: '2026-11-29T10:00:00.000Z',
      updatedAt: '2026-11-29T10:00:00.000Z',
    },
  ];

  assert.equal(findOrdersByGarmentQuery(orders, 'Festive Suit').length, 1);
  assert.equal(findOrdersByGarmentQuery(orders, 'Blouse').length, 2);
  assert.equal(findOrdersByDeliveryDay(orders, 'Tuesday').length, 1);
  assert.equal(findOrdersByDeliveryDay(orders, 'Friday').length, 2);
  assert.equal(findOrdersByDeliveryDay(orders, 'Monday').length, 0);

  assert.equal(
    buildDeliveryDaySpokenSummary('Tuesday', findOrdersByDeliveryDay(orders, 'Tuesday')),
    'Tuesday ko Customer A ka Cotton Kurta delivery hai, price 700 rupees'
  );
  const fridaySummary = buildDeliveryDaySpokenSummary(
    'Friday',
    findOrdersByDeliveryDay(orders, 'Friday')
  );
  assert.ok(fridaySummary.includes('Friday ko 2 deliveries hain'));
  assert.ok(fridaySummary.includes('Meera Devi ka Saree Blouse, price 550 rupees'));
  assert.ok(fridaySummary.includes('Radha ka Lehenga Blouse, price 900 rupees'));
  assert.equal(
    buildDeliveryDaySpokenSummary('Monday', []),
    'Monday ko koi delivery order nahi mila'
  );
  assert.equal(
    buildDeliveryDaySpokenSummary('Tuesday', findOrdersByDeliveryDay(orders, 'Tuesday'), 'en'),
    "Tuesday delivery is Customer A's Cotton Kurta, price 700 rupees"
  );
});

test('parseDashboardVoiceCommand handles flexible weekday substrings and universal price lookup before customer names', () => {
  // Flexible weekday substrings (including possessives & common STT variants like "tuedays")
  for (const phrase of [
    "tuesday's delivery",
    'tuedays orders',
    'tueday price batao',
    'Customer A ka tuesday delivery',
    'fridays order open karo',
    'मंगलवार की डिलीवरी',
  ]) {
    const intent = parseDashboardVoiceCommand(phrase);
    assert.ok(intent && intent.type === 'delivery_day', `Expected delivery_day for "${phrase}"`);
  }

  // Universal Price Lookup: small prices with keywords + numbers >= 100 without keywords
  assert.deepEqual(parseDashboardVoiceCommand('75 rupees kiska hai'), {
    type: 'price',
    amount: 75,
    wantsOpen: false,
  });
  assert.deepEqual(parseDashboardVoiceCommand('50 price'), {
    type: 'price',
    amount: 50,
    wantsOpen: false,
  });
  assert.deepEqual(parseDashboardVoiceCommand('whose order is rs 75'), {
    type: 'price',
    amount: 75,
    wantsOpen: false,
  });
  assert.deepEqual(parseDashboardVoiceCommand('amount 50 open karo'), {
    type: 'price',
    amount: 50,
    wantsOpen: true,
  });
  assert.deepEqual(parseDashboardVoiceCommand('kitne 75 rupaye'), {
    type: 'price',
    amount: 75,
    wantsOpen: false,
  });
  assert.deepEqual(parseDashboardVoiceCommand('311'), {
    type: 'price',
    amount: 311,
    wantsOpen: false,
  });
  assert.deepEqual(parseDashboardVoiceCommand('1450 wala open karo'), {
    type: 'price',
    amount: 1450,
    wantsOpen: true,
  });
  assert.deepEqual(parseDashboardVoiceCommand('1,700'), {
    type: 'price',
    amount: 1700,
    wantsOpen: false,
  });
  assert.deepEqual(parseDashboardVoiceCommand('Customer A ka 75 rupees wala order'), {
    type: 'price',
    amount: 75,
    wantsOpen: false,
  });

  // Order IDs like "SV-101 open karo" should still route to customer/order ID lookup, not price 101
  assert.equal(extractPriceLookupAmount('SV-101 open karo'), null);
  assert.equal(parseDashboardVoiceCommand('SV-101 open karo')?.type, 'open_customer');

  const orders: TailorOrder[] = [
    {
      id: 'SV-101',
      customerName: 'Customer A',
      garmentType: 'Cotton Kurta',
      deliveryDay: 'Thursday',
      priceInr: 75,
      measurements: { length: 42 },
      status: 'Cutting',
      createdAt: '2026-11-28T09:30:00.000Z',
      updatedAt: '2026-11-28T09:30:00.000Z',
    },
    {
      id: 'SV-102',
      customerName: 'Customer B',
      garmentType: 'Festive Suit',
      deliveryDay: 'Saturday',
      priceInr: 1450,
      measurements: { length: 44 },
      status: 'Active',
      createdAt: '2026-11-29T08:15:00.000Z',
      updatedAt: '2026-11-29T08:15:00.000Z',
    },
    {
      id: 'SV-103',
      customerName: 'Meera',
      garmentType: 'Blouse',
      deliveryDay: 'Friday',
      priceInr: 311,
      measurements: { chest: 36 },
      status: 'Active',
      createdAt: '2026-11-29T09:00:00.000Z',
      updatedAt: '2026-11-29T09:00:00.000Z',
    },
  ];

  const matched75 = findOrdersByPrice(orders, 75);
  assert.equal(matched75.length, 1);
  assert.equal(matched75[0].customerName, 'Customer A');
  assert.equal(
    buildPriceLookupSpokenSummary(75, matched75, 'hi'),
    '75 rupees Customer A ke Cotton Kurta ka price hai'
  );
  assert.equal(
    buildPriceLookupSpokenSummary(75, matched75, 'en'),
    "75 rupees is the price for Customer A's Cotton Kurta"
  );

  assert.equal(findOrdersByPrice(orders, 311)[0]?.customerName, 'Meera');
  assert.equal(findOrdersByPrice(orders, 1450)[0]?.customerName, 'Customer B');
  assert.equal(findOrdersByPrice(orders, 1700).length, 0);
});
