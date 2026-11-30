export type MeasurementKey =
  | 'length'
  | 'shoulder'
  | 'sleeve'
  | 'chest'
  | 'waist'
  | 'hip'
  | 'neck'
  | 'armhole'
  | 'bottom';

export type Measurements = Partial<Record<MeasurementKey, number>>;

export interface MeasurementMeta {
  key: MeasurementKey;
  label: string;
  hindiLabel: string;
  unit: string;
  minExpected: number;
  maxExpected: number;
  hardMax: number;
}

export interface AnomalyWarning {
  key: MeasurementKey;
  enteredValue: number;
  suggestedValue: number;
  question: string;
}

export interface TailorOrder {
  id: string;
  customerName: string;
  customerPhone?: string;
  garmentType: string;
  fabricNote?: string;
  neckStyle?: string;
  deliveryDay: string;
  stitchingNotes?: string;
  priceInr?: number;
  advancePaidInr?: number;
  fabricPhotoUrl?: string;
  fabricPhotoLabel?: string;
  measurements: Measurements;
  status: 'Active' | 'Cutting' | 'Ready';
  createdAt: string;
  updatedAt: string;
}

export type AppScreen = 'home' | 'capture' | 'orders' | 'slip';

export type SlipViewMode = 'customer' | 'karigar';

export type VoiceLanguage = 'hi' | 'en';

export interface VoiceParseResult {
  customerName?: string;
  garmentType?: string;
  fabricNote?: string;
  neckStyle?: string;
  deliveryDay?: string;
  priceInr?: number;
  measurementUpdates: Partial<Record<MeasurementKey, number>>;
  changedKeys: MeasurementKey[];
  standaloneNumber?: number | null;
  action?:
    | 'undo'
    | 'take_photo'
    | 'confirm'
    | 'stop_mic'
    | 'start_mic'
    | 'save_order'
    | 'set_language_en'
    | 'set_language_hi'
    | 'navigate_dashboard'
    | 'open_customer';
  targetCustomerQuery?: string;
  unrecognizedText?: string;
}
