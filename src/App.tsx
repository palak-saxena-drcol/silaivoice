import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AppScreen, TailorOrder } from './types/order';
import {
  generateOrderId,
  loadOrders,
  saveOrders,
} from './utils/orderStorage';
import { Header } from './components/Header';
import { HomeDashboard } from './components/HomeDashboard';
import { VoiceCaptureScreen } from './components/VoiceCaptureScreen';
import { SavedOrdersView } from './components/SavedOrdersView';
import { OrderSlipView } from './components/OrderSlipView';

function createBlankDraft(orders: TailorOrder[]): TailorOrder {
  const now = new Date().toISOString();
  return {
    id: generateOrderId(orders),
    customerName: 'New Customer',
    garmentType: 'Cotton Kurta',
    deliveryDay: 'Tuesday',
    measurements: {},
    status: 'Active',
    createdAt: now,
    updatedAt: now,
  };
}

export default function App() {
  const [orders, setOrders] = useState<TailorOrder[]>(() => loadOrders());
  const [activeScreen, setActiveScreen] = useState<AppScreen>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return 'capture';
      }
    }
    return 'home';
  });
  const [draftOrder, setDraftOrder] = useState<TailorOrder>(() =>
    createBlankDraft(loadOrders())
  );
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [autoRunDemo, setAutoRunDemo] = useState(false);

  useEffect(() => {
    saveOrders(orders);
  }, [orders]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) || orders[0] || null,
    [orders, selectedOrderId]
  );

  const handleStartNewOrder = useCallback(() => {
    setAutoRunDemo(false);
    setDraftOrder(createBlankDraft(orders));
    setActiveScreen('capture');
  }, [orders]);

  const handleStartDemoOrder = useCallback(() => {
    setDraftOrder(createBlankDraft(orders));
    setAutoRunDemo(true);
    setActiveScreen('capture');
  }, [orders]);

  const handleRepeatCustomerOrder = useCallback(
    (sourceOrder: TailorOrder) => {
      const now = new Date().toISOString();
      setAutoRunDemo(false);
      setDraftOrder({
        ...sourceOrder,
        id: generateOrderId(orders),
        status: 'Active',
        deliveryDay: 'Tuesday',
        createdAt: now,
        updatedAt: now,
      });
      setActiveScreen('capture');
    },
    [orders]
  );

  const handleEditExistingOrder = useCallback((order: TailorOrder) => {
    setAutoRunDemo(false);
    setDraftOrder(order);
    setActiveScreen('capture');
  }, []);

  const handleSaveOrder = useCallback((saved: TailorOrder) => {
    setOrders((prev) => {
      const exists = prev.some((o) => o.id === saved.id);
      if (exists) {
        return prev.map((o) => (o.id === saved.id ? saved : o));
      }
      return [saved, ...prev];
    });
    setSelectedOrderId(saved.id);
    setActiveScreen('slip');
  }, []);

  const handleDeleteOrder = useCallback((orderId: string) => {
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
  }, []);

  const handleUpdateOrderStatus = useCallback(
    (orderId: string, status: TailorOrder['status']) => {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? { ...o, status, updatedAt: new Date().toISOString() }
            : o
        )
      );
    },
    []
  );

  const handleOpenOrderSlip = useCallback((orderId: string) => {
    setSelectedOrderId(orderId);
    setActiveScreen('slip');
  }, []);

  return (
    <div className="min-h-screen bg-[#FAFAF7] text-[#141413]">
      <Header
        activeScreen={activeScreen}
        savedCount={orders.length}
        onNavigate={(screen) => {
          if (screen === 'capture') {
            handleStartNewOrder();
          } else {
            setActiveScreen(screen);
          }
        }}
        onStartNewOrder={handleStartNewOrder}
      />

      {activeScreen === 'home' && (
        <HomeDashboard
          orders={orders}
          onStartNewOrder={handleStartNewOrder}
          onStartDemoOrder={handleStartDemoOrder}
          onOpenSavedOrders={() => setActiveScreen('orders')}
          onOpenOrderSlip={handleOpenOrderSlip}
          onRepeatCustomerOrder={handleRepeatCustomerOrder}
        />
      )}

      {activeScreen === 'capture' && (
        <VoiceCaptureScreen
          key={draftOrder.id}
          initialDraft={draftOrder}
          autoRunDemo={autoRunDemo}
          onDemoConsumed={() => setAutoRunDemo(false)}
          onSaveOrder={handleSaveOrder}
          onCancel={() => setActiveScreen('home')}
        />
      )}

      {activeScreen === 'orders' && (
        <SavedOrdersView
          orders={orders}
          onBackHome={() => setActiveScreen('home')}
          onStartNewOrder={handleStartNewOrder}
          onOpenOrderSlip={handleOpenOrderSlip}
          onRepeatCustomerOrder={handleRepeatCustomerOrder}
          onDeleteOrder={handleDeleteOrder}
        />
      )}

      {activeScreen === 'slip' && selectedOrder && (
        <OrderSlipView
          order={selectedOrder}
          onBack={() => setActiveScreen('orders')}
          onEditOrder={handleEditExistingOrder}
          onUpdateStatus={handleUpdateOrderStatus}
        />
      )}
    </div>
  );
}
