import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Mic,
  RotateCcw,
  Scissors,
  Search,
  Trash2,
} from 'lucide-react';
import type { TailorOrder } from '../types/order';
import { MEASUREMENT_FIELDS } from '../utils/voiceParser';

interface SavedOrdersViewProps {
  orders: TailorOrder[];
  onBackHome: () => void;
  onStartNewOrder: () => void;
  onOpenOrderSlip: (orderId: string) => void;
  onRepeatCustomerOrder: (order: TailorOrder) => void;
  onDeleteOrder: (orderId: string) => void;
}

type GarmentFilter = 'all' | 'kurta' | 'suit' | 'other';

export function SavedOrdersView({
  orders,
  onBackHome,
  onStartNewOrder,
  onOpenOrderSlip,
  onRepeatCustomerOrder,
  onDeleteOrder,
}: SavedOrdersViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<GarmentFilter>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      const garmentLower = order.garmentType.toLowerCase();
      if (filter === 'kurta' && !garmentLower.includes('kurta') && !garmentLower.includes('kurti')) {
        return false;
      }
      if (filter === 'suit' && !garmentLower.includes('suit')) {
        return false;
      }
      if (
        filter === 'other' &&
        (garmentLower.includes('kurta') ||
          garmentLower.includes('kurti') ||
          garmentLower.includes('suit'))
      ) {
        return false;
      }

      if (!q) return true;
      return (
        order.customerName.toLowerCase().includes(q) ||
        order.garmentType.toLowerCase().includes(q) ||
        order.id.toLowerCase().includes(q) ||
        order.deliveryDay.toLowerCase().includes(q)
      );
    });
  }, [orders, searchQuery, filter]);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#CFCBC0] hover:bg-[#F1EFE7] text-[#141413] text-sm font-bold flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Dashboard</span>
          </button>
          <div>
            <h1 className="text-2xl font-extrabold text-[#141413]">
              Saved Orders ({orders.length})
            </h1>
            <p className="text-sm text-[#57564F]">
              Stored locally in device cache · Ready offline
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onStartNewOrder}
          className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-bold flex items-center justify-center gap-2 shrink-0"
        >
          <Mic className="w-4 h-4" aria-hidden="true" />
          <span>Start New Order</span>
        </button>
      </div>

      {/* Search & Garment Filter Toolbar */}
      <section className="bg-white border border-[#E2E0D8] rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1">
          <label htmlFor="saved-orders-search" className="sr-only">
            Search saved orders
          </label>
          <Search
            className="w-5 h-5 text-[#57564F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="saved-orders-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by customer name, garment, delivery day, or ID..."
            className="w-full min-h-[46px] pl-11 pr-4 py-2 rounded-xl border border-[#CFCBC0] bg-[#FAFAF7] text-base font-medium text-[#141413] placeholder:text-[#6B6A62] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
          />
        </div>

        <div
          role="group"
          aria-label="Filter by garment"
          className="flex items-center gap-1.5 p-1 bg-[#FAFAF7] border border-[#E2E0D8] rounded-xl overflow-x-auto"
        >
          {(
            [
              { id: 'all', label: 'All Orders' },
              { id: 'kurta', label: 'Kurtas' },
              { id: 'suit', label: 'Suits' },
              { id: 'other', label: 'Other' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
                filter === tab.id
                  ? 'bg-[#141413] text-white'
                  : 'text-[#57564F] hover:text-[#141413]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Orders Grid */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white border border-dashed border-[#CFCBC0] rounded-2xl p-10 text-center space-y-3">
          <p className="text-lg font-extrabold text-[#141413]">No matching orders found</p>
          <p className="text-sm text-[#57564F]">
            Try clearing your search filter or start a new hands-free voice order.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredOrders.map((order) => {
            const visibleMeasurements = MEASUREMENT_FIELDS.filter(
              (f) => order.measurements[f.key] !== undefined
            );

            return (
              <article
                key={order.id}
                className="bg-white border border-[#E2E0D8] rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5">
                      <div className="w-16 h-16 rounded-xl overflow-hidden border border-[#CFCBC0] bg-[#FAFAF7] shrink-0 flex items-center justify-center">
                        {order.fabricPhotoUrl ? (
                          <img
                            src={order.fabricPhotoUrl}
                            alt={`${order.customerName} fabric swatch`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Scissors className="w-6 h-6 text-[#57564F]" aria-hidden="true" />
                        )}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#57564F]">
                          <span className="font-mono">{order.id}</span>
                          <span aria-hidden="true">·</span>
                          <span>Delivery: {order.deliveryDay}</span>
                        </div>
                        <h2 className="text-xl font-extrabold text-[#141413]">
                          {order.customerName} — {order.garmentType}
                        </h2>
                        <p className="text-sm text-[#4A4942]">
                          {[order.fabricNote, order.neckStyle].filter(Boolean).join(' · ') ||
                            'Standard stitching'}
                        </p>
                      </div>
                    </div>

                    {order.priceInr !== undefined && (
                      <span className="text-xl font-mono font-bold tabular-nums text-[#141413] shrink-0">
                        ₹{order.priceInr}
                      </span>
                    )}
                  </div>

                  {/* >= 18px Measurement Grid */}
                  <div className="grid grid-cols-3 gap-2.5">
                    {visibleMeasurements.map((field) => (
                      <div
                        key={field.key}
                        className="rounded-xl bg-[#FAFAF7] border border-[#E2E0D8] px-3 py-2"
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
                </div>

                {/* Card Actions */}
                <div className="pt-3 border-t border-[#E2E0D8] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenOrderSlip(order.id)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#141413] hover:bg-[#2C2C2A] text-white text-sm font-bold flex items-center gap-2"
                    >
                      <span>Open Slips</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRepeatCustomerOrder(order)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FAFAF7] hover:bg-[#EDEAE0] border border-[#CFCBC0] text-[#141413] text-sm font-bold flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      <span>Repeat Fit</span>
                    </button>
                  </div>

                  {confirmDeleteId === order.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteOrder(order.id);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-[#CFCBC0] text-xs font-bold text-[#141413]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Delete ${order.customerName} order`}
                      onClick={() => setConfirmDeleteId(order.id)}
                      className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-red-50 text-[#57564F] hover:text-red-700 flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
