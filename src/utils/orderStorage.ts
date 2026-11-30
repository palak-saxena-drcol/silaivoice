import type { TailorOrder } from '../types/order';

const STORAGE_KEY = 'silaivoice_orders_v1';

export const SAMPLE_FABRIC_SWATCHES = [
  {
    id: 'cotton-indigo',
    label: 'Handloom Cotton (Indigo Block)',
    url: '/src/assets/images/swatch_cotton_kurta_1796020824727.jpg',
  },
  {
    id: 'festive-silk',
    label: 'Banarasi Maroon & Gold Zari Silk',
    url: '/src/assets/images/swatch_festive_suit_1796020825395.jpg',
  },
  {
    id: 'oat-linen',
    label: 'Oat & Terracotta Striped Linen',
    url: '/src/assets/images/swatch_linen_tailor_1796020826643.jpg',
  },
];

export const INITIAL_SAMPLE_ORDERS: TailorOrder[] = [
  {
    id: 'SV-101',
    customerName: 'Customer A',
    customerPhone: '+91 98201 44120',
    garmentType: 'Cotton Kurta',
    fabricNote: 'Cotton',
    neckStyle: 'Collar Neck',
    deliveryDay: 'Thursday',
    stitchingNotes: 'Side slits 18", 1.5" inside margin, wooden buttons on placket.',
    priceInr: 650,
    advancePaidInr: 200,
    fabricPhotoUrl: '/src/assets/images/swatch_cotton_kurta_1796020824727.jpg',
    fabricPhotoLabel: 'Handloom Cotton (Indigo Block)',
    measurements: {
      length: 42,
      shoulder: 15,
      sleeve: 22.5,
      chest: 38,
      waist: 34,
      hip: 41,
    },
    status: 'Cutting',
    createdAt: '2026-11-28T09:30:00.000Z',
    updatedAt: '2026-11-28T09:30:00.000Z',
  },
  {
    id: 'SV-102',
    customerName: 'Customer B',
    customerPhone: '+91 98112 77890',
    garmentType: 'Festive Suit',
    fabricNote: 'Banarasi Silk',
    neckStyle: 'Boat Neck',
    deliveryDay: 'Saturday',
    stitchingNotes: 'Attach cotton lining (astar) inside kurta, back zip, gota patti sleeve hem.',
    priceInr: 1450,
    advancePaidInr: 500,
    fabricPhotoUrl: '/src/assets/images/swatch_festive_suit_1796020825395.jpg',
    fabricPhotoLabel: 'Banarasi Maroon & Gold Zari Silk',
    measurements: {
      length: 44,
      shoulder: 14.5,
      sleeve: 18,
      chest: 36,
      waist: 31,
      hip: 39,
      bottom: 14,
    },
    status: 'Active',
    createdAt: '2026-11-29T08:15:00.000Z',
    updatedAt: '2026-11-29T08:15:00.000Z',
  },
];

export function loadOrders(): TailorOrder[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_SAMPLE_ORDERS));
      return INITIAL_SAMPLE_ORDERS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return INITIAL_SAMPLE_ORDERS;
  } catch {
    return INITIAL_SAMPLE_ORDERS;
  }
}

export function saveOrders(orders: TailorOrder[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function generateOrderId(existing: TailorOrder[]): string {
  const nums = existing
    .map((o) => {
      const m = o.id.match(/SV-(\d+)/);
      return m ? parseInt(m[1], 10) : 100;
    })
    .filter((n) => !Number.isNaN(n));
  const next = nums.length > 0 ? Math.max(...nums) + 1 : 101;
  return `SV-${next}`;
}
