import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  MessageCircle,
  Printer,
  Receipt,
  Scissors,
  Volume2,
} from 'lucide-react';
import type { SlipViewMode, TailorOrder } from '../types/order';
import { MEASUREMENT_FIELDS } from '../utils/voiceParser';
import {
  buildSpokenConfirmation,
  buildWhatsAppShareUrl,
  formatWhatsAppReceipt,
} from '../utils/orderFormatting';
import { speakCalmly } from '../utils/audioFeedback';

interface OrderSlipViewProps {
  order: TailorOrder;
  onBack: () => void;
  onEditOrder: (order: TailorOrder) => void;
  onUpdateStatus: (orderId: string, status: TailorOrder['status']) => void;
}

export function OrderSlipView({
  order,
  onBack,
  onEditOrder,
  onUpdateStatus,
}: OrderSlipViewProps) {
  const [slipMode, setSlipMode] = useState<SlipViewMode>('customer');
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);

  const presentMeasurements = MEASUREMENT_FIELDS.filter(
    (f) => order.measurements[f.key] !== undefined
  );

  const whatsappText = formatWhatsAppReceipt(order);
  const whatsappUrl = buildWhatsAppShareUrl(order);

  const handleCopyWhatsApp = async () => {
    try {
      await navigator.clipboard.writeText(whatsappText);
      setCopiedWhatsApp(true);
      window.setTimeout(() => setCopiedWhatsApp(false), 2600);
    } catch {
      setCopiedWhatsApp(true);
      window.setTimeout(() => setCopiedWhatsApp(false), 2600);
    }
  };

  const balance =
    order.priceInr !== undefined
      ? Math.max(0, order.priceInr - (order.advancePaidInr ?? 0))
      : undefined;

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-24 space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#CFCBC0] hover:bg-[#F1EFE7] text-[#141413] text-sm font-bold flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back</span>
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#141413]">
              {order.customerName} — {order.garmentType}
            </h1>
            <p className="text-xs sm:text-sm text-[#57564F] font-mono">
              Order #{order.id} · Delivery: {order.deliveryDay}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => speakCalmly(buildSpokenConfirmation(order))}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#CFCBC0] hover:bg-[#F1EFE7] text-[#141413] text-sm font-bold flex items-center gap-2"
          >
            <Volume2 className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
            <span>Speak</span>
          </button>
          <button
            type="button"
            onClick={() => onEditOrder(order)}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#CFCBC0] hover:bg-[#F1EFE7] text-[#141413] text-sm font-bold flex items-center gap-2"
          >
            <Edit3 className="w-4 h-4" aria-hidden="true" />
            <span>Voice Edit</span>
          </button>
        </div>
      </div>

      {/* Dual-View Toggle: Customer Receipt View vs Karigar Worker Slip */}
      <section
        aria-label="Slip view selector"
        className="bg-white border border-[#E2E0D8] rounded-2xl p-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3"
      >
        <div
          role="tablist"
          aria-label="Choose slip format"
          className="grid grid-cols-2 gap-1.5 flex-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={slipMode === 'customer'}
            onClick={() => setSlipMode('customer')}
            className={`min-h-[48px] px-4 py-2.5 rounded-xl text-sm sm:text-base font-extrabold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
              slipMode === 'customer'
                ? 'bg-[#1D4ED8] text-white'
                : 'bg-[#FAFAF7] text-[#4A4942] hover:text-[#141413]'
            }`}
          >
            <Receipt className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Customer Receipt View</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={slipMode === 'karigar'}
            onClick={() => setSlipMode('karigar')}
            className={`min-h-[48px] px-4 py-2.5 rounded-xl text-sm sm:text-base font-extrabold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
              slipMode === 'karigar'
                ? 'bg-[#141413] text-white'
                : 'bg-[#FAFAF7] text-[#4A4942] hover:text-[#141413]'
            }`}
          >
            <Scissors className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Karigar Worker Slip</span>
          </button>
        </div>

        {/* Order Progress Status Selector */}
        <div className="flex items-center gap-1.5 px-2">
          <span className="text-xs font-bold text-[#57564F]">Status:</span>
          {(['Active', 'Cutting', 'Ready'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => onUpdateStatus(order.id, status)}
              className={`min-h-[38px] px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                order.status === status
                  ? 'bg-emerald-700 text-white'
                  : 'bg-[#FAFAF7] border border-[#CFCBC0] text-[#4A4942]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </section>

      {/* Slip Body */}
      {slipMode === 'customer' ? (
        <section
          data-testid="customer-receipt-view"
          className="bg-white border-2 border-[#141413] rounded-2xl p-5 sm:p-8 space-y-6"
        >
          {/* Customer Receipt Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#E2E0D8]">
            <div className="space-y-1">
              <p className="text-xs font-bold text-[#1D4ED8]">
                Customer Order Receipt
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#141413]">
                {order.customerName}
              </h2>
              <p className="text-base font-semibold text-[#4A4942]">
                {order.garmentType}
                {order.fabricNote ? ` · ${order.fabricNote}` : ''}
                {order.neckStyle ? ` · ${order.neckStyle}` : ''}
              </p>
            </div>

            <div className="sm:text-right space-y-1">
              <p className="text-sm font-mono font-bold text-[#57564F]">
                Receipt #{order.id}
              </p>
              <p className="text-lg font-extrabold text-[#141413]">
                Delivery: {order.deliveryDay}
              </p>
            </div>
          </div>

          {/* Fabric Swatch + Measurements */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            {order.fabricPhotoUrl && (
              <div className="md:col-span-4 rounded-2xl overflow-hidden border border-[#CFCBC0] bg-[#FAFAF7]">
                <img
                  src={order.fabricPhotoUrl}
                  alt={order.fabricPhotoLabel || 'Customer fabric swatch'}
                  referrerPolicy="no-referrer"
                  className="w-full h-48 object-cover"
                />
                <div className="p-3 bg-white border-t border-[#E2E0D8]">
                  <p className="text-xs font-bold text-[#57564F]">Attached Cloth Swatch</p>
                  <p className="text-sm font-bold text-[#141413]">
                    {order.fabricPhotoLabel || order.fabricNote || 'Customer Fabric'}
                  </p>
                </div>
              </div>
            )}

            <div className={order.fabricPhotoUrl ? 'md:col-span-8' : 'md:col-span-12'}>
              <h3 className="text-sm font-extrabold text-[#57564F] mb-3">
                Confirmed Measurements (Inches)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {presentMeasurements.map((field) => (
                  <div
                    key={field.key}
                    className="rounded-xl bg-[#FAFAF7] border border-[#E2E0D8] p-3.5"
                  >
                    <span className="text-xs font-bold text-[#57564F] block">
                      {field.label}
                    </span>
                    <span className="text-[22px] font-mono font-bold tabular-nums text-[#141413]">
                      {order.measurements[field.key]}&quot;
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Pricing & Balance Summary (Customer View Only) */}
          <div className="rounded-2xl bg-[#FAFAF7] border border-[#E2E0D8] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold text-[#57564F]">Tailoring Charges</p>
              <div className="flex flex-wrap items-baseline gap-4">
                <span className="text-2xl font-mono font-extrabold tabular-nums text-[#141413]">
                  {order.priceInr !== undefined ? `₹${order.priceInr}` : 'Price on confirmation'}
                </span>
                {order.advancePaidInr !== undefined && order.priceInr !== undefined && (
                  <span className="text-sm font-semibold text-[#4A4942] font-mono tabular-nums">
                    Advance: ₹{order.advancePaidInr} · Balance Due: ₹{balance}
                  </span>
                )}
              </div>
            </div>

            {/* 1-Click Formatted WhatsApp Summary Share */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleCopyWhatsApp}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm sm:text-base font-extrabold flex items-center gap-2 transition-colors"
              >
                {copiedWhatsApp ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Copied WhatsApp Summary</span>
                  </>
                ) : (
                  <>
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                    <span>Share WhatsApp Summary</span>
                  </>
                )}
              </button>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-white hover:bg-[#EDEAE0] border border-[#CFCBC0] text-[#141413] text-sm font-bold flex items-center gap-1.5"
              >
                <span>Open WhatsApp</span>
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Formatted WhatsApp Message Preview */}
          <div className="rounded-xl bg-[#FAFAF7] border border-[#E2E0D8] p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#57564F]">
                WhatsApp Message Preview
              </span>
              <button
                type="button"
                onClick={handleCopyWhatsApp}
                className="text-xs font-bold text-[#1D4ED8] flex items-center gap-1 hover:underline"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{copiedWhatsApp ? 'Copied' : 'Copy text'}</span>
              </button>
            </div>
            <pre className="text-xs sm:text-sm font-mono whitespace-pre-wrap text-[#141413] leading-relaxed">
              {whatsappText}
            </pre>
          </div>
        </section>
      ) : (
        <section
          data-testid="karigar-worker-slip"
          className="bg-white border-2 border-[#141413] rounded-2xl p-5 sm:p-8 space-y-6"
        >
          {/* Karigar Worker Slip: Clean Cutting & Stitching Instructions WITHOUT Pricing Clutter */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#E2E0D8]">
            <div className="space-y-1">
              <p className="text-xs font-bold text-[#141413]">
                Karigar Cutting &amp; Stitching Slip (Workshop Copy)
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#141413]">
                {order.garmentType} · #{order.id}
              </h2>
              <p className="text-base font-bold text-[#4A4942]">
                Neck: {order.neckStyle || 'Standard Neck'} · Fabric:{' '}
                {order.fabricNote || 'As attached'}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="sm:text-right">
                <p className="text-xs font-bold text-[#57564F]">Workshop Deadline</p>
                <p className="text-xl font-extrabold text-[#141413]">{order.deliveryDay}</p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#CFCBC0] bg-[#FAFAF7] hover:bg-[#EDEAE0] text-sm font-bold text-[#141413] flex items-center gap-2 print:hidden"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                <span>Print</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            {order.fabricPhotoUrl && (
              <div className="md:col-span-4 rounded-2xl overflow-hidden border-2 border-[#141413] bg-[#FAFAF7]">
                <img
                  src={order.fabricPhotoUrl}
                  alt={order.fabricPhotoLabel || 'Cloth swatch for cutting'}
                  referrerPolicy="no-referrer"
                  className="w-full h-52 object-cover"
                />
                <div className="p-3 bg-[#141413] text-white">
                  <p className="text-xs font-bold">Cloth Match Reference</p>
                  <p className="text-sm font-semibold truncate">
                    {order.fabricPhotoLabel || order.fabricNote || 'Verify fabric grain'}
                  </p>
                </div>
              </div>
            )}

            {/* Extra-Large Cutting Measurements */}
            <div className={order.fabricPhotoUrl ? 'md:col-span-8' : 'md:col-span-12'}>
              <h3 className="text-sm font-extrabold text-[#141413] mb-3">
                Cutting Chart (All Values in Inches)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                {presentMeasurements.map((field) => (
                  <div
                    key={field.key}
                    className="rounded-xl bg-[#FAFAF7] border-2 border-[#141413] p-4"
                  >
                    <span className="text-sm font-extrabold text-[#141413] block">
                      {field.label}
                    </span>
                    <span className="text-xs font-semibold text-[#57564F] block mb-1">
                      {field.hindiLabel}
                    </span>
                    <span className="text-[28px] leading-none font-mono font-bold tabular-nums text-[#141413]">
                      {order.measurements[field.key]}&quot;
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Cutting & Stitching Instructions */}
          <div className="rounded-2xl bg-[#FAFAF7] border border-[#CFCBC0] p-5 space-y-2">
            <h3 className="text-base font-extrabold text-[#141413]">
              Cutting &amp; Stitching Instructions
            </h3>
            <p className="text-base font-medium text-[#141413] leading-relaxed">
              {order.stitchingNotes ||
                'Standard 1.5" side seam allowance, clean overlock inside, press before final packing.'}
            </p>
          </div>
        </section>
      )}
    </main>
  );
}
