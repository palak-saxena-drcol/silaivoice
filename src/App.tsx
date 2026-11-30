import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AppScreen, TailorOrder, VoiceLanguage } from './types/order';
import {
  clearActiveDraft,
  generateOrderId,
  loadActiveDraft,
  loadOrders,
  saveOrders,
} from './utils/orderStorage';
import { findMatchingOrderByVoiceQuery } from './utils/voiceParser';
import { playMeasurementChime, speakCalmly } from './utils/audioFeedback';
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
  const [initialRecoveredDraft] = useState<TailorOrder | null>(() =>
    typeof window !== 'undefined' ? loadActiveDraft() : null
  );
  const [isRecoveredDraft, setIsRecoveredDraft] = useState<boolean>(() =>
    Boolean(initialRecoveredDraft)
  );
  const [activeScreen, setActiveScreen] = useState<AppScreen>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1' || initialRecoveredDraft) {
        return 'capture';
      }
    }
    return 'home';
  });
  const [draftOrder, setDraftOrder] = useState<TailorOrder>(() =>
    initialRecoveredDraft || createBlankDraft(loadOrders())
  );
  const [draftResetSeq, setDraftResetSeq] = useState(0);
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
    clearActiveDraft();
    setIsRecoveredDraft(false);
    setAutoRunDemo(false);
    setDraftOrder(createBlankDraft(orders));
    setDraftResetSeq((s) => s + 1);
    setActiveScreen('capture');
  }, [orders]);

  const handleStartFreshDraft = useCallback(() => {
    clearActiveDraft();
    setIsRecoveredDraft(false);
    setAutoRunDemo(false);
    setDraftOrder(createBlankDraft(orders));
    setDraftResetSeq((s) => s + 1);
  }, [orders]);

  const handleStartDemoOrder = useCallback(() => {
    clearActiveDraft();
    setIsRecoveredDraft(false);
    setDraftOrder(createBlankDraft(orders));
    setDraftResetSeq((s) => s + 1);
    setAutoRunDemo(true);
    setActiveScreen('capture');
  }, [orders]);

  const handleRepeatCustomerOrder = useCallback(
    (sourceOrder: TailorOrder) => {
      const now = new Date().toISOString();
      clearActiveDraft();
      setIsRecoveredDraft(false);
      setAutoRunDemo(false);
      setDraftOrder({
        ...sourceOrder,
        id: generateOrderId(orders),
        status: 'Active',
        deliveryDay: 'Tuesday',
        createdAt: now,
        updatedAt: now,
      });
      setDraftResetSeq((s) => s + 1);
      setActiveScreen('capture');
    },
    [orders]
  );

  const handleEditExistingOrder = useCallback((order: TailorOrder) => {
    clearActiveDraft();
    setIsRecoveredDraft(false);
    setAutoRunDemo(false);
    setDraftOrder(order);
    setDraftResetSeq((s) => s + 1);
    setActiveScreen('capture');
  }, []);

  const handleSaveOrder = useCallback((saved: TailorOrder) => {
    clearActiveDraft();
    setIsRecoveredDraft(false);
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

  const handleVoiceNavigateDashboard = useCallback(() => {
    setActiveScreen('home');
    playMeasurementChime();
    speakCalmly('Dashboard par wapas aa gaye', undefined, { lang: 'hi-IN' });
  }, []);

  const handleVoiceOpenCustomerOrder = useCallback(
    (query: string, lang: VoiceLanguage = 'hi'): TailorOrder | null => {
      const ttsLang = lang === 'en' ? 'en-IN' : 'hi-IN';
      const matched = findMatchingOrderByVoiceQuery(orders, query);
      if (matched) {
        setSelectedOrderId(matched.id);
        setActiveScreen('slip');
        playMeasurementChime();
        const msg =
          lang === 'en'
            ? `Opened ${matched.customerName}'s order`
            : `${matched.customerName} ka order khol diya hai`;
        speakCalmly(msg, undefined, { lang: ttsLang });
        return matched;
      }
      const notFoundMsg =
        lang === 'en'
          ? `No order found for ${query}`
          : `${query} ka koi order nahi mila`;
      speakCalmly(notFoundMsg, undefined, { lang: ttsLang });
      return null;
    },
    [orders]
  );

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
          onVoiceOpenCustomerOrder={handleVoiceOpenCustomerOrder}
        />
      )}

      {activeScreen === 'capture' && (
        <VoiceCaptureScreen
          key={`${draftOrder.id}-${draftResetSeq}`}
          initialDraft={draftOrder}
          isRecoveredDraft={isRecoveredDraft}
          autoRunDemo={autoRunDemo}
          onDemoConsumed={() => setAutoRunDemo(false)}
          onStartFreshDraft={handleStartFreshDraft}
          onSaveOrder={handleSaveOrder}
          onCancel={() => setActiveScreen('home')}
          onVoiceNavigateDashboard={handleVoiceNavigateDashboard}
          onVoiceOpenCustomerOrder={handleVoiceOpenCustomerOrder}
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
