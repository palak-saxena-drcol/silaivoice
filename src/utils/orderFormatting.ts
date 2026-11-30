import type { TailorOrder, VoiceLanguage } from '../types/order';
import { HINDI_SPOKEN_LABELS, MEASUREMENT_FIELDS } from './voiceParser';

/**
 * Builds the calm spoken confirmation sentence read aloud via speechSynthesis
 * after a 2-second speech pause or when clicking Confirm.
 */
export function buildSpokenConfirmation(
  order: TailorOrder,
  lang: VoiceLanguage = 'en'
): string {
  const keyOrder = [
    'length',
    'shoulder',
    'sleeve',
    'chest',
    'waist',
    'hip',
    'neck',
    'armhole',
    'bottom',
  ] as const;

  if (lang === 'hi') {
    const garment = order.garmentType || 'ऑर्डर';
    const customer = order.customerName || 'ग्राहक';
    const parts: string[] = [`${customer} के लिए ${garment} नोट किया`];

    for (const key of keyOrder) {
      const val = order.measurements[key];
      if (val !== undefined) {
        parts.push(`${HINDI_SPOKEN_LABELS[key]} ${val}`);
      }
    }

    if (order.neckStyle) {
      parts.push(order.neckStyle);
    }

    if (order.deliveryDay) {
      parts.push(`डिलीवरी ${order.deliveryDay}`);
    }

    return `${parts.join(', ')}.`;
  }

  const garment = (order.garmentType || 'order').toLowerCase();
  const customer = order.customerName || 'customer';

  const parts: string[] = [`Logged ${garment} for ${customer}`];

  for (const key of keyOrder) {
    const val = order.measurements[key];
    if (val !== undefined) {
      const label = key === 'neck' ? 'neck' : key;
      parts.push(`${label} ${val}`);
    }
  }

  if (order.neckStyle) {
    parts.push(order.neckStyle.toLowerCase());
  }

  if (order.deliveryDay) {
    parts.push(`delivery ${order.deliveryDay}`);
  }

  return `${parts.join(', ')}.`;
}

/**
 * Formats a clean, high-clarity WhatsApp summary message for the Customer Receipt View.
 */
export function formatWhatsAppReceipt(order: TailorOrder): string {
  const lines: string[] = [
    `*SilaiVoice Order Receipt*`,
    `Order #${order.id}`,
    `Customer: ${order.customerName}`,
    `Garment: ${order.garmentType}${order.fabricNote ? ` (${order.fabricNote})` : ''}`,
  ];

  if (order.neckStyle) {
    lines.push(`Neck Style: ${order.neckStyle}`);
  }

  lines.push('');
  lines.push('*Measurements (inches):*');

  for (const field of MEASUREMENT_FIELDS) {
    const val = order.measurements[field.key];
    if (val !== undefined) {
      lines.push(`• ${field.label}: ${val}"`);
    }
  }

  lines.push('');
  lines.push(`Delivery: ${order.deliveryDay || 'To be confirmed'}`);

  if (order.priceInr !== undefined) {
    lines.push(`Tailoring Charges: ₹${order.priceInr}`);
    if (order.advancePaidInr) {
      lines.push(`Advance Paid: ₹${order.advancePaidInr} | Balance: ₹${Math.max(0, order.priceInr - order.advancePaidInr)}`);
    }
  }

  if (order.stitchingNotes) {
    lines.push(`Notes: ${order.stitchingNotes}`);
  }

  lines.push('');
  lines.push('Thank you for stitching with us!');

  return lines.join('\n');
}

export function buildWhatsAppShareUrl(order: TailorOrder): string {
  const text = encodeURIComponent(formatWhatsAppReceipt(order));
  return `https://wa.me/?text=${text}`;
}
