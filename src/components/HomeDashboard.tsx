import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  Mic,
  Play,
  RotateCcw,
  Scissors,
  Search,
  X,
} from 'lucide-react';
import type { TailorOrder } from '../types/order';
import { MEASUREMENT_FIELDS } from '../utils/voiceParser';

interface HomeDashboardProps {
  orders: TailorOrder[];
  onStartNewOrder: () => void;
  onStartDemoOrder: () => void;
  onOpenSavedOrders: () => void;
  onOpenOrderSlip: (orderId: string) => void;
  onRepeatCustomerOrder: (order: TailorOrder) => void;
}

export function HomeDashboard({
  orders,
  onStartNewOrder,
  onStartDemoOrder,
  onOpenSavedOrders,
  onOpenOrderSlip,
  onRepeatCustomerOrder,
}: HomeDashboardProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (order) =>
        order.customerName.toLowerCase().includes(q) ||
        order.garmentType.toLowerCase().includes(q) ||
        order.id.toLowerCase().includes(q) ||
        (order.fabricNote && order.fabricNote.toLowerCase().includes(q)) ||
        order.deliveryDay.toLowerCase().includes(q)
    );
  }, [orders, searchQuery]);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-6">
      {/* Top Status Bar: Offline Ready + 1-Second Quick Search */}
      <section
        aria-label="Status and quick customer lookup"
        className="bg-white border border-[#E2E0D8] rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>Offline Ready (Local Cache)</span>
          </div>
          <span className="text-sm text-[#57564F]">
            Zero internet or API keys needed · Instant device save
          </span>
        </div>

        {/* Quick Search Bar */}
        <div className="relative w-full lg:w-96">
          <label htmlFor="quick-customer-search" className="sr-only">
            Quick search repeat customers or orders
          </label>
          <Search
            className="w-5 h-5 text-[#57564F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="quick-customer-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search customer or garment..."
            className="w-full min-h-[46px] pl-11 pr-10 py-2.5 rounded-xl border border-[#CFCBC0] bg-[#FAFAF7] text-[#141413] placeholder:text-[#6B6A62] text-base font-medium focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] focus:border-[#1D4ED8]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#57564F] hover:text-[#141413]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>

      {/* Main 2-Column Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Primary Voice Actions */}
        <section
          aria-label="Primary actions"
          className="lg:col-span-5 bg-white border border-[#E2E0D8] rounded-2xl p-5 sm:p-7 space-y-6"
        >
          <div className="space-y-2">
            <p className="text-sm font-semibold text-[#1D4ED8]">
              Hands-Free Tailoring Desk
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#141413] text-balance">
              Speak measurements while you hold the tape.
            </h1>
            <p className="text-base text-[#4A4942] leading-relaxed">
              Say customer name, garment, inches with fractions, and delivery day. SilaiVoice reads back calmly when you pause.
            </p>
          </div>

          {/* Two Primary Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3.5">
            <button
              type="button"
              onClick={onStartNewOrder}
              className="w-full min-h-[68px] px-5 py-4 rounded-2xl bg-[#1D4ED8] hover:bg-[#1E40AF] active:scale-[0.99] text-white font-bold text-lg flex items-center justify-between gap-4 transition-all shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              <span className="flex items-center gap-3.5">
                <span className="w-11 h-11 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center mic-glow shrink-0">
                  <Mic className="w-6 h-6 text-white" aria-hidden="true" />
                </span>
                <span className="text-left">
                  <span className="block leading-tight">Start New Order</span>
                  <span className="block text-xs font-medium text-blue-100 mt-0.5">
                    Hands-free voice capture
                  </span>
                </span>
              </span>
              <ArrowRight className="w-5 h-5 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onOpenSavedOrders}
              className="w-full min-h-[64px] px-5 py-3.5 rounded-2xl bg-[#FAFAF7] hover:bg-[#F1EFE7] border-2 border-[#141413] text-[#141413] font-bold text-lg flex items-center justify-between gap-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141413]"
            >
              <span className="flex items-center gap-3.5">
                <span className="w-10 h-10 rounded-xl bg-[#141413] text-white flex items-center justify-center shrink-0">
                  <BookmarkCheck className="w-5 h-5" aria-hidden="true" />
                </span>
                <span className="text-left">
                  <span className="block leading-tight">Saved Orders</span>
                  <span className="block text-xs font-semibold text-[#57564F] mt-0.5">
                    {orders.length} {orders.length === 1 ? 'order' : 'orders'} cached offline
                  </span>
                </span>
              </span>
              <span className="text-xl font-mono font-bold tabular-nums">
                {orders.length}
              </span>
            </button>
          </div>

          {/* Quick Judge Demo Entry + Voice Cheat Sheet */}
          <div className="pt-4 border-t border-[#E2E0D8] space-y-3">
            <button
              type="button"
              onClick={onStartDemoOrder}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <Play className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
              <span>Try Sample Voice Demo (No Mic Needed)</span>
            </button>

            <div className="rounded-xl bg-[#FAFAF7] border border-[#E2E0D8] p-3.5 space-y-1.5">
              <p className="text-xs font-bold text-[#57564F]">Example voice phrase</p>
              <p className="text-sm font-medium text-[#141413]">
                “Customer X, cotton kurta, length 42, shoulder 15, sleeve twenty-two and a half, collar neck, delivery Tuesday”
              </p>
            </div>
          </div>
        </section>

        {/* Right Column: Recent & Quick-Lookup Customer Orders */}
        <section
          aria-label="Recent and matching orders"
          className="lg:col-span-7 bg-white border border-[#E2E0D8] rounded-2xl p-5 sm:p-7 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-[#141413]">
                {searchQuery ? `Matching Customers (${filteredOrders.length})` : 'Recent Customer Orders'}
              </h2>
              <p className="text-sm text-[#57564F]">
                Tap an order for Customer Receipt or Karigar Slip, or repeat a customer’s fit.
              </p>
            </div>
            {orders.length > 0 && (
              <button
                type="button"
                onClick={onOpenSavedOrders}
                className="min-h-[44px] px-3 text-sm font-bold text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0"
              >
                View all ({orders.length})
              </button>
            )}
          </div>

          {filteredOrders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CFCBC0] bg-[#FAFAF7] p-8 text-center space-y-3">
              <p className="text-base font-bold text-[#141413]">
                No orders match “{searchQuery}”
              </p>
              <p className="text-sm text-[#57564F]">
                Clear your search or start a new voice order for this customer.
              </p>
              <div className="flex items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#CFCBC0] bg-white text-sm font-bold text-[#141413]"
                >
                  Clear Search
                </button>
                <button
                  type="button"
                  onClick={onStartNewOrder}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1D4ED8] text-sm font-bold text-white"
                >
                  Start New Order
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order) => {
                const topMeasurements = MEASUREMENT_FIELDS.filter(
                  (f) => order.measurements[f.key] !== undefined
                ).slice(0, 4);

                return (
                  <article
                    key={order.id}
                    className="rounded-2xl border border-[#E2E0D8] bg-[#FAFAF7] p-4 sm:p-5 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        {/* Swatch Photo or Fallback */}
                        <div className="w-16 h-16 rounded-xl overflow-hidden border border-[#CFCBC0] bg-white shrink-0 flex items-center justify-center">
                          {order.fabricPhotoUrl ? (
                            <img
                              src={order.fabricPhotoUrl}
                              alt={`${order.customerName} ${order.garmentType} fabric swatch`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Scissors className="w-6 h-6 text-[#57564F]" aria-hidden="true" />
                          )}
                        </div>

                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#57564F]">
                            <span className="font-mono">{order.id}</span>
                            <span aria-hidden="true">·</span>
                            <span>Delivery: {order.deliveryDay}</span>
                            <span aria-hidden="true">·</span>
                            <span>{order.status}</span>
                          </div>
                          <h3 className="text-lg sm:text-xl font-extrabold text-[#141413] leading-snug">
                            {order.customerName} — {order.garmentType}
                          </h3>
                          <p className="text-sm text-[#4A4942]">
                            {[order.fabricNote, order.neckStyle].filter(Boolean).join(' · ') || 'Standard finish'}
                          </p>
                        </div>
                      </div>

                      {order.priceInr !== undefined && (
                        <div className="text-left sm:text-right shrink-0">
                          <span className="text-xs font-semibold text-[#57564F] block">
                            Est. Charge
                          </span>
                          <span className="text-xl font-mono font-bold tabular-nums text-[#141413]">
                            ₹{order.priceInr}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* High-contrast >=18px Measurement Preview */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {topMeasurements.map((field) => (
                        <div
                          key={field.key}
                          className="rounded-xl bg-white border border-[#E2E0D8] px-3 py-2"
                        >
                          <span className="text-xs font-semibold text-[#57564F] block">
                            {field.label}
                          </span>
                          <span className="text-[20px] leading-tight font-mono font-bold tabular-nums text-[#141413]">
                            {order.measurements[field.key]}&quot;
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => onOpenOrderSlip(order.id)}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-[#141413] hover:bg-[#2C2C2A] text-white text-sm font-bold flex items-center gap-2 transition-colors"
                      >
                        <span>Open Receipt &amp; Karigar Slip</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRepeatCustomerOrder(order)}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-[#F1EFE7] border border-[#CFCBC0] text-[#141413] text-sm font-bold flex items-center gap-2 transition-colors"
                      >
                        <RotateCcw className="w-4 h-4" aria-hidden="true" />
                        <span>Repeat Fit</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
