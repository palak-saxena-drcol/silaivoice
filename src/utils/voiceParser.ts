import type {
  AnomalyWarning,
  MeasurementKey,
  MeasurementMeta,
  Measurements,
  TailorOrder,
  VoiceLanguage,
  VoiceParseResult,
} from '../types/order';

export const MEASUREMENT_FIELDS: MeasurementMeta[] = [
  {
    key: 'length',
    label: 'Length',
    hindiLabel: 'Lambai',
    unit: 'in',
    minExpected: 10,
    maxExpected: 75,
    hardMax: 100,
  },
  {
    key: 'shoulder',
    label: 'Shoulder',
    hindiLabel: 'Teera',
    unit: 'in',
    minExpected: 10,
    maxExpected: 26,
    hardMax: 35,
  },
  {
    key: 'sleeve',
    label: 'Sleeve',
    hindiLabel: 'Asteen / Baju',
    unit: 'in',
    minExpected: 2,
    maxExpected: 34,
    hardMax: 42,
  },
  {
    key: 'chest',
    label: 'Chest / Bust',
    hindiLabel: 'Seena / Chhati',
    unit: 'in',
    minExpected: 20,
    maxExpected: 65,
    hardMax: 80,
  },
  {
    key: 'waist',
    label: 'Waist',
    hindiLabel: 'Kamar',
    unit: 'in',
    minExpected: 18,
    maxExpected: 65,
    hardMax: 80,
  },
  {
    key: 'hip',
    label: 'Hip',
    hindiLabel: 'Seat',
    unit: 'in',
    minExpected: 22,
    maxExpected: 70,
    hardMax: 85,
  },
  {
    key: 'neck',
    label: 'Neck Size',
    hindiLabel: 'Gala',
    unit: 'in',
    minExpected: 4,
    maxExpected: 24,
    hardMax: 28,
  },
  {
    key: 'armhole',
    label: 'Armhole',
    hindiLabel: 'Modha',
    unit: 'in',
    minExpected: 10,
    maxExpected: 28,
    hardMax: 35,
  },
  {
    key: 'bottom',
    label: 'Bottom / Mohri',
    hindiLabel: 'Pancha',
    unit: 'in',
    minExpected: 8,
    maxExpected: 50,
    hardMax: 65,
  },
];

const ONES: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
};

const TENS: Record<string, number> = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fourty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

const HINDI_NUMBERS: Record<string, number> = {
  ek: 1,
  do: 2,
  teen: 3,
  char: 4,
  chaar: 4,
  paanch: 5,
  panch: 5,
  chhe: 6,
  che: 6,
  chhah: 6,
  saat: 7,
  sat: 7,
  aath: 8,
  ath: 8,
  nau: 9,
  no: 9,
  das: 10,
  gyarah: 11,
  barah: 12,
  terah: 13,
  chaudah: 14,
  pandrah: 15,
  solah: 16,
  satrah: 17,
  atharah: 18,
  unnis: 19,
  bees: 20,
  bis: 20,
  ikkees: 21,
  ikkis: 21,
  baais: 22,
  bais: 22,
  baees: 22,
  teis: 23,
  teees: 23,
  chaubis: 24,
  pachis: 25,
  pachchis: 25,
  chhabbis: 26,
  sattais: 27,
  atthais: 28,
  untis: 29,
  tees: 30,
  ikattis: 31,
  battis: 32,
  taintis: 33,
  chautis: 34,
  paintis: 35,
  chhattis: 36,
  chhatis: 36,
  saintis: 37,
  adtis: 38,
  untalis: 39,
  chalis: 40,
  chaalis: 40,
  iktalis: 41,
  bayalis: 42,
  bayaalis: 42,
  taintalis: 43,
  chauwalis: 44,
  paintalis: 45,
  chhiyalis: 46,
  saintalis: 47,
  adtalis: 48,
  unchas: 49,
  pachas: 50,
};

/**
 * Converts spoken English & Hindi number phrases including fractions into a decimal number.
 * Examples:
 * - "twenty-two and a half" -> 22.5
 * - "sadhe saat" -> 7.5
 * - "sadhe baais" -> 22.5
 * - "sava saat" -> 7.25
 * - "paune aath" -> 7.75
 * - "fifteen and a quarter" -> 15.25
 * - "forty one three quarters" -> 41.75
 * - "four hundred twenty" -> 420
 * - "42.5" -> 42.5
 */
export function parseSpokenNumber(rawPhrase: string): number | null {
  if (!rawPhrase || !rawPhrase.trim()) return null;

  let text = rawPhrase
    .toLowerCase()
    .replace(/\b(\d{1,3})\s*:\s*30\b/g, '$1.5')
    .replace(/inches|inch|in\b/g, ' ')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  let fraction = 0;

  // Hindi fraction prefixes: sadhe / saadhe (+0.5), sava / sawa (+0.25), paune / pone / pauna (-0.25), dhai (2.5), dedh (1.5)
  if (/^\s*(?:dedh|derh)\b/.test(text)) {
    return 1.5;
  }
  if (/^\s*(?:dhai|dhaai)\b/.test(text)) {
    return 2.5;
  }

  const halfPrefixRegex = /\b(?:sadhe|saadhe|sade|saade|sada|saree)\s+(?=[a-z0-9])/i;
  let hasPrefixFraction = false;

  if (halfPrefixRegex.test(text)) {
    fraction = 0.5;
    hasPrefixFraction = true;
    text = text.replace(/\b(?:sadhe|saadhe|sade|saade|sada|saree)\b/gi, '').trim();
  } else if (/\b(?:sava|sawa)\s+(?=[a-z0-9])/i.test(text)) {
    fraction = 0.25;
    hasPrefixFraction = true;
    text = text.replace(/\b(?:sava|sawa)\b/gi, '').trim();
  } else if (/\b(?:paune|pone|pauna)\s+(?=[a-z0-9])/i.test(text)) {
    fraction = -0.25;
    hasPrefixFraction = true;
    text = text.replace(/\b(?:paune|pone|pauna)\b/gi, '').trim();
  } else if (/\b(and\s+)?three\s+quarters?\b/.test(text) || /\b3\/4\b/.test(text)) {
    fraction = 0.75;
    text = text.replace(/\b(and\s+)?three\s+quarters?\b/g, '').replace(/\b3\/4\b/g, '').trim();
  } else if (/\b(and\s+)?(a\s+)?half\b/.test(text) || /\b1\/2\b/.test(text)) {
    fraction = 0.5;
    text = text.replace(/\b(and\s+)?(a\s+)?half\b/g, '').replace(/\b1\/2\b/g, '').trim();
  } else if (/\b(and\s+)?(a\s+)?quarter\b/.test(text) || /\b1\/4\b/.test(text)) {
    fraction = 0.25;
    text = text.replace(/\b(and\s+)?(a\s+)?quarter\b/g, '').replace(/\b1\/4\b/g, '').trim();
  }

  // Handle pure numeric token (with optional decimals)
  const numericMatch = text.match(/^\d+(?:\.\d+)?$/);
  if (numericMatch) {
    return Number((parseFloat(numericMatch[0]) + fraction).toFixed(2));
  }

  // Handle spoken word numbers like "twenty two", "four hundred twenty", "saat", "baais"
  const tokens = text.split(/\s+/).filter((t) => t && t !== 'and');
  if (tokens.length === 0) {
    if (hasPrefixFraction) return null;
    return fraction > 0 ? fraction : null;
  }

  let total = 0;
  let current = 0;
  let matchedAny = false;

  for (const token of tokens) {
    if (/^\d+(?:\.\d+)?$/.test(token)) {
      current += parseFloat(token);
      matchedAny = true;
    } else if (token in HINDI_NUMBERS) {
      current += HINDI_NUMBERS[token];
      matchedAny = true;
    } else if (token in ONES) {
      current += ONES[token];
      matchedAny = true;
    } else if (token in TENS) {
      current += TENS[token];
      matchedAny = true;
    } else if (token === 'hundred') {
      current = (current === 0 ? 1 : current) * 100;
      matchedAny = true;
    } else if (token === 'point') {
      break;
    } else {
      if (matchedAny) break;
      return null;
    }
  }

  total += current;
  if (!matchedAny) return null;

  return Number((total + fraction).toFixed(2));
}

const NECK_STYLE_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\b(mandarin\s+collar|chinese\s+collar)\b/i, label: 'Mandarin Collar' },
  { pattern: /\b(collar\s+neck|shirt\s+collar|collar)\b/i, label: 'Collar Neck' },
  { pattern: /\b(boat\s+neck)\b/i, label: 'Boat Neck' },
  { pattern: /\b(round\s+neck|gol\s+gala)\b/i, label: 'Round Neck' },
  { pattern: /\b(v\s*neck|vee\s+neck)\b/i, label: 'V-Neck' },
  { pattern: /\b(square\s+neck)\b/i, label: 'Square Neck' },
  { pattern: /\b(sweetheart\s+neck)\b/i, label: 'Sweetheart Neck' },
  { pattern: /\b(high\s+neck)\b/i, label: 'High Neck' },
  { pattern: /\b(keyhole\s+neck)\b/i, label: 'Keyhole Neck' },
  { pattern: /\b(paan\s+neck)\b/i, label: 'Paan Neck' },
  { pattern: /\b(matka\s+neck)\b/i, label: 'Matka Neck' },
  { pattern: /\b(deep\s+back)\b/i, label: 'Deep Back' },
];

const GARMENT_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bcotton\s+kurta\b/i, label: 'Cotton Kurta' },
  { pattern: /\bfestive\s+suit\b/i, label: 'Festive Suit' },
  { pattern: /\bsalwar\s+suit\b/i, label: 'Salwar Suit' },
  { pattern: /\bpalazzo\s+set\b/i, label: 'Palazzo Set' },
  { pattern: /\banarkali(?:\s+suit)?\b/i, label: 'Anarkali Suit' },
  { pattern: /\blehenga\s+blouse\b/i, label: 'Lehenga Blouse' },
  { pattern: /\bsaree\s+blouse\b/i, label: 'Saree Blouse' },
  { pattern: /\bblouse\b/i, label: 'Blouse' },
  { pattern: /\bkurta\b/i, label: 'Kurta' },
  { pattern: /\bkurti\b/i, label: 'Kurti' },
  { pattern: /\bsuit\b/i, label: 'Salwar Suit' },
  { pattern: /\bchuridar\b/i, label: 'Churidar Suit' },
  { pattern: /\bsherwani\b/i, label: 'Sherwani' },
  { pattern: /\blehenga\b/i, label: 'Lehenga' },
  { pattern: /\bpant\b/i, label: 'Tailored Pant' },
  { pattern: /\bshirt\b/i, label: 'Tailored Shirt' },
];

const FABRIC_WORDS = [
  'cotton',
  'silk',
  'banarasi',
  'chanderi',
  'linen',
  'georgette',
  'organza',
  'velvet',
  'rayon',
  'muslin',
  'khadi',
  'chiffon',
];

export const MEASUREMENT_ALIASES: Array<{ key: MeasurementKey; aliases: string[] }> = [
  {
    key: 'length',
    aliases: ['length', 'lambai', 'lumbai', 'lamba', 'lambi', 'kurta length', 'suit length'],
  },
  {
    key: 'shoulder',
    aliases: ['shoulder', 'shoulders', 'teera', 'tira', 'tera'],
  },
  {
    key: 'sleeve',
    aliases: ['sleeve', 'sleeves', 'asteen', 'astin', 'austin', 'aasteen', 'baju', 'baaju', 'bazu'],
  },
  {
    key: 'chest',
    aliases: ['chest', 'bust', 'seena', 'sina', 'cena', 'sheena', 'chhati', 'chati', 'chhatti'],
  },
  {
    key: 'waist',
    aliases: ['waist', 'kamar', 'kamal', 'comer'],
  },
  {
    key: 'hip',
    aliases: ['hip', 'hips', 'seat', 'seet'],
  },
  {
    key: 'armhole',
    aliases: ['armhole', 'arm hole', 'modha', 'muddha', 'mudda', 'mudha'],
  },
  {
    key: 'bottom',
    aliases: ['bottom', 'mohri', 'mori', 'pancha', 'paicha', 'poncha', 'hem'],
  },
  {
    key: 'neck',
    aliases: ['neck', 'gala', 'galla', 'gola'],
  },
];

function titleCase(str: string): string {
  return str
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

const HINDI_WORD_PATTERN = Object.keys(HINDI_NUMBERS).join('|');

const NON_CUSTOMER_COMMAND_SUBJECTS =
  /^(?:camera|photo|tasveer|fabric\s+photo|cloth\s+photo|kapde\s+ki\s+photo|click\s+photo|mic|mike|dashboard|home|english|angrezi|hindi|language|bhasha|save|order|it|neck|collar|sleeve|length|chest|shoulder|waist|hip|armhole|bottom|kurta|suit|blouse)$/i;

const SINGLE_LETTER_HOMOPHONES: Record<string, string> = {
  be: 'b',
  bee: 'b',
  see: 'c',
  sea: 'c',
  dee: 'd',
  ee: 'e',
  gee: 'g',
  ji: 'g',
  jay: 'j',
  kay: 'k',
  ke: 'k',
  pee: 'p',
  queue: 'q',
  are: 'r',
  tea: 't',
  tee: 't',
  you: 'u',
  why: 'y',
};

export function normalizeCustomerHomophones(text: string): string {
  const cleaned = text
    .trim()
    .toLowerCase()
    .replace(/[.,!?]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';

  return cleaned
    .split(' ')
    .map((token) => SINGLE_LETTER_HOMOPHONES[token] ?? token)
    .join(' ');
}

export function parseNavigationCommand(
  rawTranscript: string
): Pick<VoiceParseResult, 'action' | 'targetCustomerQuery'> | null {
  const cleaned = rawTranscript.trim().replace(/[.,!?]+$/g, '');
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();

  // 1. Navigate back to Dashboard
  if (
    /\b(?:peeche\s+jao|piche\s+jao|peeche\s+chalo|piche\s+chalo|back\s+jao|go\s+back|wapas\s+jao|dashboard\s+jao|dashboard\s+kholo|dashboard\s+open|home\s+jao)\b/i.test(
      lower
    )
  ) {
    return { action: 'navigate_dashboard' };
  }

  // 2. Open Customer Order ("customer [name] open karo", "[name] ka order kholo", "[name] open karo")
  const patterns: RegExp[] = [
    /^(?:please\s+)?(.+?)\s+(?:ka|ki|ke)\s+order\s+(?:kholo|khol\s+do|open\s+karo|open\s+kar\s+do|open|dikhao)$/i,
    /^(?:please\s+)?(.+?)\s+order\s+(?:kholo|khol\s+do|open\s+karo|open\s+kar\s+do|open|dikhao)$/i,
    /^(?:please\s+)?(.+?)\s+(?:open\s+karo|open\s+kar\s+do|kholo|khol\s+do)$/i,
    /^(?:please\s+)?(?:open|kholo)\s+(?:order\s+(?:of|for)\s+)?(.+?)(?:\s+order)?$/i,
  ];

  for (const pattern of patterns) {
    const match = cleaned.match(pattern);
    if (match && match[1]) {
      const candidate = match[1]
        .trim()
        .replace(/^(?:please|bhai|ji)\s+/i, '')
        .replace(/[.,!?]+$/g, '')
        .trim();

      if (candidate && !NON_CUSTOMER_COMMAND_SUBJECTS.test(candidate)) {
        return {
          action: 'open_customer',
          targetCustomerQuery: candidate,
        };
      }
    }
  }

  return null;
}

export function findMatchingOrderByVoiceQuery(
  orders: TailorOrder[],
  rawQuery: string
): TailorOrder | null {
  const q = rawQuery.trim().toLowerCase().replace(/[.,!?]+$/g, '');
  if (!q || orders.length === 0) return null;

  const stripped = q.replace(/^(?:customer|client)\s+/i, '').trim();
  const normQ = normalizeCustomerHomophones(q);
  const normStripped = normalizeCustomerHomophones(stripped);

  const queryVariants = Array.from(
    new Set([q, stripped, normQ, normStripped].filter(Boolean))
  );

  // 1. Exact full customerName or ID match (raw query variants prioritized before normalized)
  for (const variant of queryVariants) {
    const exact = orders.find((o) => {
      const nameLower = o.customerName.trim().toLowerCase();
      const nameNorm = normalizeCustomerHomophones(o.customerName);
      return (
        nameLower === variant ||
        nameNorm === variant ||
        o.id.toLowerCase() === variant
      );
    });
    if (exact) return exact;
  }

  // 2. Word-boundary match on customerName (supports single-letter names like "b" -> "Customer B")
  for (const variant of queryVariants) {
    const escaped = variant.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const wordRegex = new RegExp(`\\b${escaped}\\b`, 'i');
    const wordMatch = orders.find(
      (o) =>
        wordRegex.test(o.customerName) ||
        wordRegex.test(normalizeCustomerHomophones(o.customerName))
    );
    if (wordMatch) return wordMatch;
  }

  // 3. Substring match for multi-character queries
  for (const variant of queryVariants) {
    if (variant.length < 2) continue;
    const subMatch = orders.find((o) => {
      const nameLower = o.customerName.toLowerCase();
      const nameNorm = normalizeCustomerHomophones(o.customerName);
      const garmentLower = o.garmentType.toLowerCase();
      return (
        nameLower.includes(variant) ||
        nameNorm.includes(variant) ||
        garmentLower.includes(variant)
      );
    });
    if (subMatch) return subMatch;
  }

  return null;
}

export function doesOrderMatchSearchQuery(
  order: TailorOrder,
  rawQuery: string
): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  // 1. Direct substring match across customer, garment, order ID, fabric note, and delivery day
  if (
    order.customerName.toLowerCase().includes(q) ||
    order.garmentType.toLowerCase().includes(q) ||
    order.id.toLowerCase().includes(q) ||
    (order.fabricNote && order.fabricNote.toLowerCase().includes(q)) ||
    order.deliveryDay.toLowerCase().includes(q)
  ) {
    return true;
  }

  // Exact price match when searching a number (e.g. "75", "1450")
  if (/^\d+(?:\.\d+)?$/.test(q) && order.priceInr !== undefined) {
    if (Math.abs(order.priceInr - parseFloat(q)) < 0.01) {
      return true;
    }
  }

  // 2. Phonetic single-letter homophone matching on customer name
  const normQ = normalizeCustomerHomophones(q);
  if (!normQ) return false;

  const normCustomerName = normalizeCustomerHomophones(order.customerName);
  const strippedNormQ = normQ.replace(/^(?:customer|client)\s+/i, '').trim();

  if (normQ.length === 1) {
    const letterRegex = new RegExp(
      `\\b${normQ.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`,
      'i'
    );
    return letterRegex.test(normCustomerName);
  }

  if (normCustomerName.includes(normQ)) {
    return true;
  }

  if (strippedNormQ.length === 1) {
    const letterRegex = new RegExp(
      `\\b${strippedNormQ.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`,
      'i'
    );
    return letterRegex.test(normCustomerName);
  }

  if (strippedNormQ.length >= 2 && normCustomerName.includes(strippedNormQ)) {
    return true;
  }

  return false;
}

const WEEKDAY_ALIASES: Array<{ pattern: RegExp; day: string }> = [
  { pattern: /(?:monday|somwar|somvar|सोमवार|मंडे|\bmon\b)/i, day: 'Monday' },
  { pattern: /(?:tuesday|tueday|mangalwar|mangalvar|मंगलवार|ट्यूसडे|\btue\b|\btues\b)/i, day: 'Tuesday' },
  { pattern: /(?:wednesday|wednes|budhwar|budhvar|बुधवार|वेडनेसडे|\bwed\b)/i, day: 'Wednesday' },
  { pattern: /(?:thursday|guruwar|guruvar|veerwar|brihaspatiwar|गुरुवार|वीरवार|थर्सडे|\bthu\b|\bthurs\b)/i, day: 'Thursday' },
  { pattern: /(?:friday|shukrawar|shukravar|शुक्रवार|फ्राइडे|\bfri\b)/i, day: 'Friday' },
  { pattern: /(?:saturday|shaniwar|shanivar|शनिवार|सैटरडे|\bsat\b)/i, day: 'Saturday' },
  { pattern: /(?:sunday|raviwar|ravivar|itwar|रविवार|इतवार|संडे|\bsun\b)/i, day: 'Sunday' },
];

const DASHBOARD_GARMENT_TERMS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bfestive\s+suit\b/i, label: 'Festive Suit' },
  { pattern: /\bcotton\s+kurta\b/i, label: 'Cotton Kurta' },
  { pattern: /\bsalwar\s+suit\b/i, label: 'Salwar Suit' },
  { pattern: /\banarkali(?:\s+suit)?\b/i, label: 'Anarkali Suit' },
  { pattern: /\bpalazzo\s+set\b/i, label: 'Palazzo Set' },
  { pattern: /\bchuridar(?:\s+suit)?\b/i, label: 'Churidar' },
  { pattern: /\blehenga\s+blouse\b/i, label: 'Lehenga Blouse' },
  { pattern: /\bsaree\s+blouse\b/i, label: 'Saree Blouse' },
  { pattern: /\blinen\s+kurta\b/i, label: 'Linen Kurta' },
  { pattern: /\bsilk\s+suit\b/i, label: 'Silk Suit' },
  { pattern: /\bbanarasi\s+suit\b/i, label: 'Banarasi Suit' },
  { pattern: /\bblouse\b|ब्लाउज/i, label: 'Blouse' },
  { pattern: /\bkurta\b|कुर्ता/i, label: 'Kurta' },
  { pattern: /\bkurti\b|कुर्ती/i, label: 'Kurti' },
  { pattern: /\bsuit\b|सूट/i, label: 'Suit' },
  { pattern: /\bsherwani\b|शेरवानी/i, label: 'Sherwani' },
  { pattern: /\blehenga\b|लहंगा/i, label: 'Lehenga' },
  { pattern: /\bpalazzo\b/i, label: 'Palazzo' },
  { pattern: /\bpant\b/i, label: 'Pant' },
  { pattern: /\bshirt\b/i, label: 'Shirt' },
];

export type DashboardVoiceIntent =
  | {
      type: 'delivery_day';
      deliveryDay: string;
      wantsOpen: boolean;
    }
  | {
      type: 'price';
      amount: number;
      wantsOpen: boolean;
    }
  | {
      type: 'garment';
      garmentQuery: string;
      wantsOpen: boolean;
    }
  | {
      type: 'open_customer';
      customerQuery: string;
    }
  | {
      type: 'navigate_dashboard';
    }
  | {
      type: 'search_fallback';
      query: string;
    };

function normalizeDigitsForPrice(text: string): string {
  const devanagariDigits = '०१२३४५६७८९';
  const ascii = text.replace(/[०-९]/g, (d) => String(devanagariDigits.indexOf(d)));
  return ascii.replace(/(\d),(?=\d{3}\b)/g, '$1');
}

const PRICE_KEYWORD_REGEX =
  /(?:\b(?:price|rupees?|rupaye|rupaya|rs|kiska|kiski|kiske|whose|amount|kitne|kitna)\b|रुपये|रुपए|रुपया|प्राइस|किसका|कितने|कितना|कीमत|दाम|₹)/i;

export function extractPriceLookupAmount(rawTranscript: string): number | null {
  const normalized = normalizeDigitsForPrice(rawTranscript)
    .replace(/\bsv[-\s]?\d+\b/gi, ' ')
    .trim();
  if (!normalized) return null;

  const hasPriceKeyword = PRICE_KEYWORD_REGEX.test(normalized);

  // Look for explicit numeric values (including "50", "75", "311", "1450", "1700", "₹75", "rs.75")
  const digitMatches = [...normalized.matchAll(/(?:₹|rs\.?\s*)?(\d+(?:\.\d+)?)/gi)];
  const numbers = digitMatches
    .map((m) => parseFloat(m[1]))
    .filter((n) => !Number.isNaN(n) && n > 0);

  if (numbers.length > 0) {
    if (hasPriceKeyword) {
      return numbers[0];
    }
    const largeNum = numbers.find((n) => n >= 100);
    if (largeNum !== undefined) {
      return largeNum;
    }
    return null;
  }

  // Fallback for spoken number words paired with a price keyword (e.g. "seventy five rupees kiska hai")
  if (hasPriceKeyword) {
    const tokens = normalized
      .toLowerCase()
      .replace(/[^a-z\s-]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    for (let start = 0; start < tokens.length; start += 1) {
      for (let len = Math.min(4, tokens.length - start); len >= 1; len -= 1) {
        const candidate = tokens.slice(start, start + len).join(' ');
        const parsed = parseSpokenNumber(candidate);
        if (parsed !== null && parsed > 0) {
          return parsed;
        }
      }
    }
  }

  return null;
}

export function findOrdersByPrice(
  orders: TailorOrder[],
  amount: number
): TailorOrder[] {
  if (Number.isNaN(amount) || amount <= 0) return [];
  return orders.filter(
    (order) =>
      order.priceInr !== undefined && Math.abs(order.priceInr - amount) < 0.01
  );
}

export function buildPriceLookupSpokenSummary(
  amount: number,
  matchingOrders: TailorOrder[],
  lang: VoiceLanguage = 'hi'
): string {
  if (matchingOrders.length === 0) {
    return lang === 'en'
      ? `No order found with price ${amount} rupees`
      : `${amount} rupees ka koi order nahi mila`;
  }

  if (matchingOrders.length === 1) {
    const o = matchingOrders[0];
    return lang === 'en'
      ? `${amount} rupees is the price for ${o.customerName}'s ${o.garmentType}`
      : `${amount} rupees ${o.customerName} ke ${o.garmentType} ka price hai`;
  }

  if (lang === 'en') {
    const list = matchingOrders
      .map((o) => `${o.customerName}'s ${o.garmentType}`)
      .join(', ');
    return `Found ${matchingOrders.length} orders priced at ${amount} rupees: ${list}`;
  }

  const list = matchingOrders
    .map((o) => `${o.customerName} ke ${o.garmentType}`)
    .join(', ');
  return `${amount} rupees ke ${matchingOrders.length} orders mile hain: ${list}`;
}

export function findOrdersByGarmentQuery(
  orders: TailorOrder[],
  garmentQuery: string
): TailorOrder[] {
  const q = garmentQuery.trim().toLowerCase();
  if (!q) return [];
  return orders.filter((order) => {
    const garment = order.garmentType.toLowerCase();
    const combined = `${order.fabricNote || ''} ${order.garmentType}`.toLowerCase();
    return garment.includes(q) || combined.includes(q);
  });
}

export function findOrdersByDeliveryDay(
  orders: TailorOrder[],
  deliveryDay: string
): TailorOrder[] {
  const dayLower = deliveryDay.trim().toLowerCase();
  if (!dayLower) return [];
  return orders.filter((order) => {
    const orderDay = order.deliveryDay.toLowerCase();
    return (
      orderDay === dayLower ||
      orderDay.includes(dayLower) ||
      WEEKDAY_ALIASES.some(
        (entry) => entry.day.toLowerCase() === dayLower && entry.pattern.test(orderDay)
      )
    );
  });
}

export function buildDeliveryDaySpokenSummary(
  deliveryDay: string,
  matchingOrders: TailorOrder[],
  lang: VoiceLanguage = 'hi'
): string {
  if (matchingOrders.length === 0) {
    return lang === 'en'
      ? `No delivery orders found for ${deliveryDay}`
      : `${deliveryDay} ko koi delivery order nahi mila`;
  }

  if (matchingOrders.length === 1) {
    const o = matchingOrders[0];
    if (lang === 'en') {
      const pricePart =
        o.priceInr !== undefined ? `, price ${o.priceInr} rupees` : '';
      return `${deliveryDay} delivery is ${o.customerName}'s ${o.garmentType}${pricePart}`;
    }
    const pricePart =
      o.priceInr !== undefined ? `, price ${o.priceInr} rupees` : '';
    return `${deliveryDay} ko ${o.customerName} ka ${o.garmentType} delivery hai${pricePart}`;
  }

  if (lang === 'en') {
    const items = matchingOrders.map((o) => {
      const pricePart =
        o.priceInr !== undefined ? `, price ${o.priceInr} rupees` : '';
      return `${o.customerName}'s ${o.garmentType}${pricePart}`;
    });
    return `${deliveryDay} has ${matchingOrders.length} deliveries: ${items.join('. ')}`;
  }

  const items = matchingOrders.map((o) => {
    const pricePart =
      o.priceInr !== undefined ? `, price ${o.priceInr} rupees` : '';
    return `${o.customerName} ka ${o.garmentType}${pricePart}`;
  });
  return `${deliveryDay} ko ${matchingOrders.length} deliveries hain: ${items.join('. ')}`;
}

export function parseDashboardVoiceCommand(
  rawTranscript: string
): DashboardVoiceIntent | null {
  const cleaned = rawTranscript.trim().replace(/[.,!?]+$/g, '');
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();

  // 1. Flexible Day & Delivery Lookup FIRST (before checking customer names)
  for (const { pattern, day } of WEEKDAY_ALIASES) {
    if (pattern.test(lower)) {
      const wantsOpen = /(?:\b(?:open|kholo|khol\s+do)\b|खोलो|ओपन)/i.test(lower);
      return {
        type: 'delivery_day',
        deliveryDay: day,
        wantsOpen,
      };
    }
  }

  // 2. Universal Price Lookup SECOND (before checking customer names)
  const extractedPrice = extractPriceLookupAmount(cleaned);
  if (extractedPrice !== null) {
    const wantsOpen = /(?:\b(?:open|kholo|khol\s+do)\b|खोलो|ओपन)/i.test(lower);
    return {
      type: 'price',
      amount: extractedPrice,
      wantsOpen,
    };
  }

  // 3. Explicit customer mention ("Customer B open karo", "Customer be kholo", "Customer B")
  if (/(?:\b(?:customer|client)\b|कस्टमर)/i.test(lower)) {
    const normalizedCustomerStr = cleaned.replace(/कस्टमर/g, 'Customer');
    const navCmd = parseNavigationCommand(normalizedCustomerStr);
    if (navCmd?.action === 'open_customer' && navCmd.targetCustomerQuery) {
      return {
        type: 'open_customer',
        customerQuery: navCmd.targetCustomerQuery,
      };
    }

    const customerStripped = normalizedCustomerStr
      .replace(/^(?:please|bhai|ji)\s+/i, '')
      .replace(
        /\s+(?:ka|ki|ke|का|की|के)?\s*(?:order\s+|ऑर्डर\s+)?(?:open\s+karo|open\s+kar\s+do|kholo|khol\s+do|dikhao|batao|open|खोलो|दिखाओ|बताओ|ओपन)$/i,
        ''
      )
      .trim();
    if (customerStripped) {
      return {
        type: 'open_customer',
        customerQuery: customerStripped,
      };
    }
  }

  // 4. Garment / dress type open or filter ("Festive suit wala open karo", "Cotton kurta kholo", "Blouse dikhao")
  for (const { pattern, label } of DASHBOARD_GARMENT_TERMS) {
    if (pattern.test(lower)) {
      const wantsOpen = /(?:\b(?:open|kholo|khol\s+do)\b|खोलो|ओपन)/i.test(lower);
      return {
        type: 'garment',
        garmentQuery: label,
        wantsOpen,
      };
    }
  }

  // 5. Customer open commands without explicit "customer" word ("Meera ka order open karo", "be ka order kholo", "Meera dikhao")
  const navCmd = parseNavigationCommand(cleaned);
  if (navCmd?.action === 'navigate_dashboard') {
    return { type: 'navigate_dashboard' };
  }
  if (navCmd?.action === 'open_customer' && navCmd.targetCustomerQuery) {
    return {
      type: 'open_customer',
      customerQuery: navCmd.targetCustomerQuery,
    };
  }

  const dikhaoMatch = cleaned.match(
    /^(?:please\s+)?(.+?)(?:\s+(?:ka|ki|ke)\s+order)?\s+(?:dikhao|batao|open)$/i
  );
  if (dikhaoMatch && dikhaoMatch[1]) {
    const candidate = dikhaoMatch[1]
      .trim()
      .replace(/^(?:please|bhai)\s+/i, '')
      .trim();
    if (candidate && !NON_CUSTOMER_COMMAND_SUBJECTS.test(candidate)) {
      return {
        type: 'open_customer',
        customerQuery: candidate,
      };
    }
  }

  return {
    type: 'search_fallback',
    query: cleaned,
  };
}

function detectVoiceCommand(lower: string): VoiceParseResult['action'] | undefined {
  const hasWord = (pattern: RegExp) => pattern.test(lower);

  // 1. Language Switch Commands ("english/angrezi" or "hindi" + action/language keyword)
  const hasLangTrigger = hasWord(
    /\b(?:karo|kar|kardo|language|speak|bol(?:o|na)?|bhasha|switch|change)\b/
  );
  if (hasLangTrigger) {
    const englishMatches = [...lower.matchAll(/\b(?:english|angrezi)\b/g)];
    const hindiMatches = [...lower.matchAll(/\bhindi\b/g)];
    const lastEnglishIdx =
      englishMatches.length > 0 ? (englishMatches[englishMatches.length - 1].index ?? -1) : -1;
    const lastHindiIdx =
      hindiMatches.length > 0 ? (hindiMatches[hindiMatches.length - 1].index ?? -1) : -1;

    if (lastEnglishIdx > lastHindiIdx && lastEnglishIdx >= 0) {
      return 'set_language_en';
    }
    if (lastHindiIdx > lastEnglishIdx && lastHindiIdx >= 0) {
      return 'set_language_hi';
    }
  }

  // 2. Open Camera / Fabric Photo Commands
  const hasCameraSubject = hasWord(
    /\b(?:camera|photo|tasveer|kapde\s+ki\s+photo|fabric\s+photo|click\s+photo)\b/
  );
  const hasCameraVerb = hasWord(
    /\b(?:kholo|khol|on|open|lo|len|khicho|kheencho|take|capture|attach)\b/
  );
  if ((hasCameraSubject && hasCameraVerb) || hasWord(/\bcloth\s+photo\b/)) {
    return 'take_photo';
  }

  // 3. Resume / Start Mic Commands (check before measurement parsing)
  const hasMicSubject = hasWord(/\b(?:mic|mike|sunna|listening)\b/);
  if (
    (hasMicSubject && hasWord(/\b(?:chalu|on|start|shuru|resume)\b/)) ||
    hasWord(/\bchalu\s+karo\b/)
  ) {
    return 'start_mic';
  }

  // 4. Pause / Standby Mic Commands
  if (
    (hasMicSubject && hasWord(/\b(?:band|stop|pause|ruk|roko)\b/)) ||
    hasWord(/\bruk\s+jao\b/)
  ) {
    return 'stop_mic';
  }

  // 5. Undo Commands (checked before Read Back so "wapas hatao" maps to undo)
  if (hasWord(/\b(?:undo|pichla|pichhla|galti|wapas\s+hatao|revert)\b/)) {
    return 'undo';
  }

  // 6. Save Order Commands
  if (
    hasWord(/\b(?:save|jama|rakho)\b/) &&
    hasWord(/\b(?:order|karo|do|kar)\b/)
  ) {
    return 'save_order';
  }

  // 7. Read Back / Confirm Commands
  if (
    (hasWord(/\b(?:wapas|saara|sara|poora|pura|repeat|read)\b/) &&
      hasWord(/\b(?:batao|sunao|naap|back|all)\b/)) ||
    hasWord(/\bbol\s+ke\s+wapas\s+batao\b/) ||
    /^(?:confirm|confirm\s+order|done)$/.test(lower)
  ) {
    return 'confirm';
  }

  return undefined;
}

/**
 * Parses a natural spoken utterance or voice command into structured order fields & actions.
 */
export function parseVoiceInput(rawTranscript: string): VoiceParseResult {
  const result: VoiceParseResult = {
    measurementUpdates: {},
    changedKeys: [],
  };

  const cleaned = rawTranscript.trim();
  if (!cleaned) return result;

  const lower = cleaned.toLowerCase();

  // 1. Check hands-free navigation commands FIRST before measurements or other commands
  const navCommand = parseNavigationCommand(cleaned);
  if (navCommand) {
    result.action = navCommand.action;
    if (navCommand.targetCustomerQuery) {
      result.targetCustomerQuery = navCommand.targetCustomerQuery;
    }
    return result;
  }

  // 2. Check flexible natural hands-free voice control commands
  const detectedAction = detectVoiceCommand(lower);
  if (detectedAction) {
    result.action = detectedAction;
    return result;
  }

  // 2. Customer Name extraction
  const customerMatch = cleaned.match(
    /\b(?:customer|client|name)\s+([a-zA-Z0-9.\s]{1,32}?)(?=,|\band\b|\b(?:cotton|silk|linen|festive|salwar|kurta|kurti|blouse|suit|anarkali|lehenga|length|lambai|lamba|lambi|shoulder|teera|tira|tera|sleeve|asteen|astin|austin|baju|baaju|bazu|chest|bust|seena|sina|cena|sheena|chhati|chati|waist|kamar|kamal|comer|hip|neck|gala|galla|gola|armhole|modha|muddha|mudda|collar|delivery|deliver|price)\b|$)/i
  );
  if (customerMatch && customerMatch[1]) {
    const rawName = customerMatch[1].trim();
    if (rawName) {
      result.customerName =
        rawName.length === 1
          ? `Customer ${rawName.toUpperCase()}`
          : rawName.toLowerCase().startsWith('customer ')
            ? titleCase(rawName)
            : titleCase(rawName);
      if (/^[a-z]$/i.test(rawName)) {
        result.customerName = `Customer ${rawName.toUpperCase()}`;
      }
    }
  }

  const explicitCustomerTag = cleaned.match(
    /\bcustomer\s+([a-zA-Z][a-zA-Z0-9.\s]{0,28}?)(?=,|\b(?:cotton|silk|linen|festive|salwar|kurta|kurti|blouse|suit|anarkali|lehenga|length|lambai|lamba|lambi|shoulder|teera|tira|tera|sleeve|asteen|astin|austin|baju|baaju|bazu|chest|bust|seena|sina|cena|sheena|chhati|chati|waist|kamar|kamal|comer|hip|neck|gala|galla|gola|armhole|modha|muddha|mudda|collar|delivery|deliver)\b|$)/i
  );
  if (explicitCustomerTag && explicitCustomerTag[1]) {
    const candidate = explicitCustomerTag[1].trim();
    if (candidate.length === 1) {
      result.customerName = `Customer ${candidate.toUpperCase()}`;
    } else if (candidate.length > 1) {
      result.customerName =
        candidate.split(/\s+/).length === 1 && candidate.length <= 2
          ? `Customer ${candidate.toUpperCase()}`
          : titleCase(candidate);
    }
  }

  // 3. Garment & Fabric extraction
  for (const { pattern, label } of GARMENT_PATTERNS) {
    if (pattern.test(lower)) {
      result.garmentType = label;
      break;
    }
  }

  for (const fabric of FABRIC_WORDS) {
    if (new RegExp(`\\b${fabric}\\b`, 'i').test(lower)) {
      result.fabricNote = titleCase(fabric);
      break;
    }
  }

  // 4. Neck Style extraction (before numeric neck extraction)
  for (const { pattern, label } of NECK_STYLE_PATTERNS) {
    if (pattern.test(lower)) {
      result.neckStyle = label;
      break;
    }
  }

  // 5. Delivery day extraction
  const deliveryMatch = cleaned.match(
    /\b(?:delivery|deliver(?:\s+on)?|ready\s+by)\s+(?:on\s+|by\s+)?([a-zA-Z0-9\s-]{2,24}?)(?=,|\b(?:length|lambai|shoulder|teera|sleeve|asteen|baju|chest|bust|seena|waist|kamar|hip|neck|gala|armhole|modha|collar|price|rupees|rs)\b|$)/i
  );
  if (deliveryMatch && deliveryMatch[1]) {
    result.deliveryDay = titleCase(deliveryMatch[1].trim());
  }

  // 6. Price extraction if spoken ("price 850", "rupees 1200")
  const priceMatch = lower.match(/\b(?:price|rate|charge|rs|rupees)\s*(?:is|to)?\s*(\d{2,5})\b/i);
  if (priceMatch && priceMatch[1]) {
    result.priceInr = parseInt(priceMatch[1], 10);
  }

  // 7. Measurement extractions (supports English & Hindi words, X:30 time mishearings, spoken fractions, Hinglish edit connectors, and phonetic aliases)
  const lowerForMeasurements = lower.replace(/\b(\d{1,3})\s*:\s*30\b/g, '$1.5');
  const hindiFractionPrefix =
    '(?:(?:sadhe|saadhe|sade|saade|sada|saree|sava|sawa|paune|pone|pauna)\\s+)?';
  const englishOrHindiWordNum = `(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fourty|fifty|sixty|seventy|eighty|ninety|hundred|dedh|derh|dhai|dhaai|${HINDI_WORD_PATTERN})`;
  const numberPhraseGroup =
    `(?:${hindiFractionPrefix}\\d+(?:\\.\\d+)?(?:\\s+(?:and\\s+)?(?:a\\s+)?(?:half|quarter|three\\s+quarters?))?|${hindiFractionPrefix}(?:${englishOrHindiWordNum}(?:[\\s-]+${englishOrHindiWordNum})*)(?:\\s+(?:and\\s+)?(?:a\\s+)?(?:half|quarter|three\\s+quarters?))?)`;
  const connectorWords =
    '(?:change|badal|update|edit|set|make|size|naap|measurement|rakho|rakh|likho|likh|daalo|dal|bharo|karke|krke|kar|karo|kardo|do|ke|ka|ki|ko|me|mein|to|is|as|at|into|for|equals?)';

  for (const { key, aliases } of MEASUREMENT_ALIASES) {
    const aliasGroup = aliases.map((a) => a.replace(/\s+/g, '\\s+')).join('|');
    const regex = new RegExp(
      `\\b(?:change\\s+|update\\s+|set\\s+|make\\s+|add\\s+|fill\\s+)?(?:${aliasGroup})(?:\\s+|[,:]\\s*)(?:${connectorWords}\\s+){0,5}(${numberPhraseGroup})(?=\\s*(?:inches|inch|in\\b|karo|kar|kardo|[,.;!?"]|$|\\s+))`,
      'i'
    );

    const match = lowerForMeasurements.match(regex);
    if (match && match[1]) {
      const parsedVal = parseSpokenNumber(match[1]);
      if (parsedVal !== null && !Number.isNaN(parsedVal) && parsedVal > 0) {
        result.measurementUpdates[key] = parsedVal;
        result.changedKeys.push(key);
      }
    }
  }

  // 8. Check if speech was ONLY a standalone number (for active card direct input or soft guidance)
  const hasAnyNonStandaloneMatch =
    Boolean(result.customerName) ||
    Boolean(result.garmentType) ||
    Boolean(result.fabricNote) ||
    Boolean(result.neckStyle) ||
    Boolean(result.deliveryDay) ||
    result.priceInr !== undefined ||
    result.changedKeys.length > 0;

  if (!hasAnyNonStandaloneMatch) {
    const directParsed = parseSpokenNumber(cleaned);
    if (directParsed !== null && directParsed > 0) {
      result.standaloneNumber = directParsed;
    } else {
      // Also check if a single number appears inside a short stray utterance without field name
      const embeddedNumber = lowerForMeasurements.match(
        new RegExp(`\\b(${numberPhraseGroup})\\b`, 'i')
      );
      if (embeddedNumber && embeddedNumber[1]) {
        const parsedEmbedded = parseSpokenNumber(embeddedNumber[1]);
        if (parsedEmbedded !== null && parsedEmbedded > 0) {
          result.standaloneNumber = parsedEmbedded;
        }
      }
    }
  }

  return result;
}

export const LOW_CONFIDENCE_THRESHOLD = 0.65;

/**
 * Filters out low-confidence background murmurs (0 < confidence < 0.65)
 * unless a clear tailoring keyword, order field, or voice command is present.
 */
export function shouldAcceptTranscript(
  rawTranscript: string,
  confidence?: number
): boolean {
  const cleaned = rawTranscript.trim();
  if (!cleaned) return false;

  if (confidence !== undefined && confidence > 0 && confidence < LOW_CONFIDENCE_THRESHOLD) {
    const parsed = parseVoiceInput(cleaned);
    const hasClearIntent =
      Boolean(parsed.action) ||
      parsed.changedKeys.length > 0 ||
      Boolean(parsed.customerName) ||
      Boolean(parsed.garmentType) ||
      Boolean(parsed.fabricNote) ||
      Boolean(parsed.neckStyle) ||
      Boolean(parsed.deliveryDay) ||
      parsed.priceInr !== undefined;

    return hasClearIntent;
  }

  return true;
}

export const HINDI_SPOKEN_LABELS: Record<MeasurementKey, string> = {
  length: 'लंबाई',
  shoulder: 'तीरा',
  sleeve: 'आस्तीन',
  chest: 'सीना',
  waist: 'कमर',
  hip: 'हिप',
  neck: 'गला',
  armhole: 'मोढा',
  bottom: 'मोहरी',
};

/**
 * Formats a short, eyes-free spoken confirmation for a single measurement field
 * (e.g., "Chest 32" in English, or "सीना 32" in Hindi).
 */
export function formatShortFieldConfirmation(
  key: MeasurementKey,
  value: number,
  lang: VoiceLanguage = 'en'
): string {
  if (lang === 'hi') {
    return `${HINDI_SPOKEN_LABELS[key]} ${value}`;
  }
  const shortLabels: Record<MeasurementKey, string> = {
    length: 'Length',
    shoulder: 'Shoulder',
    sleeve: 'Sleeve',
    chest: 'Chest',
    waist: 'Waist',
    hip: 'Hip',
    neck: 'Neck',
    armhole: 'Armhole',
    bottom: 'Bottom',
  };
  return `${shortLabels[key]} ${value}`;
}

export function formatAnomalyQuestion(
  anomaly: AnomalyWarning,
  lang: VoiceLanguage = 'en'
): string {
  if (lang === 'hi') {
    return `क्या आपने ${HINDI_SPOKEN_LABELS[anomaly.key]} ${anomaly.suggestedValue} बोला?`;
  }
  return anomaly.question;
}

/**
 * Checks whether a measurement looks unrealistic (e.g., length 420 instead of 42,
 * or gala 72 misheard for sadhe saat 7.5) and proposes a likely intended value.
 */
export function checkMeasurementAnomaly(
  key: MeasurementKey,
  value: number | undefined
): AnomalyWarning | null {
  if (value === undefined || value === null || Number.isNaN(value)) return null;

  // Common Indian speech-to-text mishearing: "gala sadhe saat" -> "gala 72"
  if (key === 'neck' && value === 72) {
    return {
      key: 'neck',
      enteredValue: 72,
      suggestedValue: 7.5,
      question: 'Did you say neck 7.5?',
    };
  }

  const meta = MEASUREMENT_FIELDS.find((m) => m.key === key);
  if (!meta) return null;

  if (value > meta.hardMax) {
    let suggested = value;
    while (suggested > meta.maxExpected && suggested >= 10) {
      suggested = Number((suggested / 10).toFixed(1));
    }
    if (suggested < meta.minExpected) {
      suggested = meta.minExpected;
    }

    const labelLower = meta.label.split(' ')[0].toLowerCase();
    return {
      key,
      enteredValue: value,
      suggestedValue: suggested,
      question: `Did you say ${labelLower} ${suggested}?`,
    };
  }

  return null;
}

/**
 * Checks all measurements in an order and returns all active guardrail warnings.
 */
export function getAllAnomalies(measurements: Measurements): AnomalyWarning[] {
  const warnings: AnomalyWarning[] = [];
  for (const field of MEASUREMENT_FIELDS) {
    const warning = checkMeasurementAnomaly(field.key, measurements[field.key]);
    if (warning) warnings.push(warning);
  }
  return warnings;
}
