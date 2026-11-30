import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Scissors,
  Search,
  Volume2,
  X,
} from 'lucide-react';
import type { TailorOrder, VoiceLanguage } from '../types/order';
import {
  buildDeliveryDaySpokenSummary,
  buildPriceLookupSpokenSummary,
  doesOrderMatchSearchQuery,
  findMatchingOrderByVoiceQuery,
  findOrdersByDeliveryDay,
  findOrdersByGarmentQuery,
  findOrdersByPrice,
  MEASUREMENT_FIELDS,
  parseDashboardVoiceCommand,
  parseNavigationCommand,
  shouldAcceptTranscript,
} from '../utils/voiceParser';
import { playMeasurementChime, speakCalmly, stopSpeaking } from '../utils/audioFeedback';

interface HomeDashboardProps {
  orders: TailorOrder[];
  onStartNewOrder: () => void;
  onStartDemoOrder: () => void;
  onOpenSavedOrders: () => void;
  onOpenOrderSlip: (orderId: string) => void;
  onRepeatCustomerOrder: (order: TailorOrder) => void;
  onVoiceOpenCustomerOrder?: (query: string) => TailorOrder | null;
}

interface DashboardSpeechRecAlternative {
  transcript: string;
  confidence?: number;
}

interface DashboardSpeechRecResult {
  isFinal: boolean;
  0: DashboardSpeechRecAlternative;
}

interface DashboardSpeechRecEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: DashboardSpeechRecResult;
  };
}

interface DashboardSpeechRec {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((event: DashboardSpeechRecEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export function HomeDashboard({
  orders,
  onStartNewOrder,
  onStartDemoOrder,
  onOpenSavedOrders,
  onOpenOrderSlip,
  onRepeatCustomerOrder,
  onVoiceOpenCustomerOrder,
}: HomeDashboardProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeVoiceMode, setActiveVoiceMode] = useState<'search' | 'global' | null>(null);
  const [voiceLanguage, setVoiceLanguage] = useState<VoiceLanguage>('hi');
  const [voiceSearchStatus, setVoiceSearchStatus] = useState<string | null>(null);
  const [globalVoiceStatus, setGlobalVoiceStatus] = useState<string | null>(null);
  const recognitionRef = useRef<DashboardSpeechRec | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const voiceModeRef = useRef<'search' | 'global' | null>(null);
  const voiceLanguageRef = useRef<VoiceLanguage>('hi');

  const isVoiceSearching = activeVoiceMode === 'search';
  const isGlobalVoiceListening = activeVoiceMode === 'global';

  const stopDashboardVoice = useCallback(() => {
    voiceModeRef.current = null;
    setActiveVoiceMode(null);
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // Ignore
        }
      });
      mediaStreamRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopDashboardVoice();
    };
  }, [stopDashboardVoice]);

  const handleGlobalDashboardUtterance = useCallback(
    (cleanFinal: string, confidence?: number) => {
      const intent = parseDashboardVoiceCommand(cleanFinal);
      if (!intent) return;

      if (intent.type === 'search_fallback' && !shouldAcceptTranscript(cleanFinal, confidence)) {
        return;
      }

      stopDashboardVoice();

      const lang = voiceLanguageRef.current;
      const ttsLang = lang === 'hi' ? 'hi-IN' : 'en-IN';

      if (intent.type === 'delivery_day') {
        const matching = findOrdersByDeliveryDay(orders, intent.deliveryDay);
        const summary = buildDeliveryDaySpokenSummary(intent.deliveryDay, matching, lang);
        playMeasurementChime();
        speakCalmly(summary, undefined, { lang: ttsLang });
        setGlobalVoiceStatus(summary);

        if (matching.length === 1 || (matching.length > 1 && intent.wantsOpen)) {
          onOpenOrderSlip(matching[0].id);
        } else if (matching.length > 1) {
          setSearchQuery(intent.deliveryDay);
        }
        return;
      }

      if (intent.type === 'price') {
        const matching = findOrdersByPrice(orders, intent.amount);
        const summary = buildPriceLookupSpokenSummary(intent.amount, matching, lang);
        playMeasurementChime();
        speakCalmly(summary, undefined, { lang: ttsLang });
        setGlobalVoiceStatus(summary);

        if (matching.length === 1 || (matching.length > 1 && intent.wantsOpen)) {
          onOpenOrderSlip(matching[0].id);
        } else if (matching.length > 1) {
          setSearchQuery(String(intent.amount));
        }
        return;
      }

      if (intent.type === 'garment') {
        const matching = findOrdersByGarmentQuery(orders, intent.garmentQuery);
        if (matching.length === 0) {
          const msg =
            lang === 'en'
              ? `No ${intent.garmentQuery} order found`
              : `${intent.garmentQuery} ka koi order nahi mila`;
          setGlobalVoiceStatus(msg);
          speakCalmly(msg, undefined, { lang: ttsLang });
          return;
        }
        if (matching.length === 1) {
          const order = matching[0];
          const msg =
            lang === 'en'
              ? `Opened ${order.customerName}'s ${order.garmentType} order`
              : `${order.customerName} ka ${order.garmentType} order khol diya hai`;
          playMeasurementChime();
          speakCalmly(msg, undefined, { lang: ttsLang });
          setGlobalVoiceStatus(msg);
          onOpenOrderSlip(order.id);
          return;
        }
        setSearchQuery(intent.garmentQuery);
        const msg =
          lang === 'en'
            ? `Found ${matching.length} ${intent.garmentQuery} orders`
            : `${intent.garmentQuery} ke ${matching.length} orders mile hain`;
        setGlobalVoiceStatus(msg);
        playMeasurementChime();
        speakCalmly(msg, undefined, { lang: ttsLang });
        return;
      }

      if (intent.type === 'open_customer') {
        const matched = findMatchingOrderByVoiceQuery(orders, intent.customerQuery);
        if (matched) {
          const msg =
            lang === 'en'
              ? `Opened ${matched.customerName}'s order`
              : `${matched.customerName} ka order khol diya hai`;
          playMeasurementChime();
          speakCalmly(msg, undefined, { lang: ttsLang });
          setGlobalVoiceStatus(msg);
          onOpenOrderSlip(matched.id);
        } else {
          const msg =
            lang === 'en'
              ? `No order found for ${intent.customerQuery}`
              : `${intent.customerQuery} ka koi order nahi mila`;
          setGlobalVoiceStatus(msg);
          speakCalmly(msg, undefined, { lang: ttsLang });
        }
        return;
      }

      if (intent.type === 'navigate_dashboard') {
        setSearchQuery('');
        const msg =
          lang === 'en' ? 'Back on Dashboard' : 'Dashboard par wapas aa gaye';
        setGlobalVoiceStatus(msg);
        playMeasurementChime();
        speakCalmly(msg, undefined, { lang: ttsLang });
        return;
      }

      // Search fallback
      const matches = orders.filter((o) => doesOrderMatchSearchQuery(o, intent.query));
      setSearchQuery(intent.query);
      const msg =
        matches.length === 0
          ? lang === 'en'
            ? `No orders found for ${intent.query}`
            : `${intent.query} ka koi order nahi mila`
          : lang === 'en'
            ? `Found ${matches.length} ${matches.length === 1 ? 'order' : 'orders'} for ${intent.query}`
            : `${intent.query} ke ${matches.length} ${matches.length === 1 ? 'order mila' : 'orders mile'}`;
      setGlobalVoiceStatus(msg);
      playMeasurementChime();
      speakCalmly(msg, undefined, { lang: ttsLang });
    },
    [onOpenOrderSlip, orders, stopDashboardVoice]
  );

  const startDashboardVoice = useCallback(
    (mode: 'search' | 'global') => {
      const setStatus = mode === 'global' ? setGlobalVoiceStatus : setVoiceSearchStatus;

      if (activeVoiceMode === mode) {
        stopDashboardVoice();
        setStatus(null);
        return;
      }

      if (activeVoiceMode) {
        stopDashboardVoice();
      }

      const SpeechRec =
        (window as unknown as { SpeechRecognition?: new () => DashboardSpeechRec })
          .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => DashboardSpeechRec })
          .webkitSpeechRecognition;

      if (!SpeechRec) {
        setStatus('Voice recognition is unavailable in this browser.');
        return;
      }

      try {
        const recognition = new SpeechRec();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = voiceLanguageRef.current === 'hi' ? 'hi-IN' : 'en-IN';

        recognition.onresult = (event: DashboardSpeechRecEvent) => {
          let interim = '';
          let finalTranscript = '';
          let finalConfidence: number | undefined;

          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const res = event.results[i];
            const text = res[0]?.transcript ?? '';
            if (res.isFinal) {
              finalTranscript += `${text} `;
              finalConfidence = res[0]?.confidence;
            } else {
              interim += text;
            }
          }

          if (interim.trim()) {
            setStatus(`Listening: "${interim.trim()}"`);
          }

          const cleanFinal = finalTranscript.trim().replace(/[.,!?]+$/g, '');
          if (!cleanFinal) return;

          if (voiceModeRef.current === 'global') {
            handleGlobalDashboardUtterance(cleanFinal, finalConfidence);
            return;
          }

          if (!shouldAcceptTranscript(cleanFinal, finalConfidence)) {
            return;
          }

          // Check navigation commands BEFORE treating search speech as search text
          const ttsLang = voiceLanguageRef.current === 'hi' ? 'hi-IN' : 'en-IN';
          const navCmd = parseNavigationCommand(cleanFinal);
          if (navCmd?.action === 'navigate_dashboard') {
            stopDashboardVoice();
            setSearchQuery('');
            setVoiceSearchStatus('Dashboard par wapas aa gaye.');
            playMeasurementChime();
            speakCalmly('Dashboard par wapas aa gaye', undefined, { lang: ttsLang });
            return;
          }
          if (navCmd?.action === 'open_customer' && navCmd.targetCustomerQuery) {
            stopDashboardVoice();
            const matched = onVoiceOpenCustomerOrder?.(navCmd.targetCustomerQuery);
            if (!matched) {
              setSearchQuery(navCmd.targetCustomerQuery);
              setVoiceSearchStatus(`"${navCmd.targetCustomerQuery}" ka koi order nahi mila.`);
            }
            return;
          }

          setSearchQuery(cleanFinal);
          setVoiceSearchStatus(`Filtered by voice: "${cleanFinal}"`);
          stopDashboardVoice();
        };

        recognition.onerror = (event: { error: string }) => {
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            setStatus('Microphone permission denied.');
          } else if (event.error !== 'no-speech') {
            setStatus(`Voice notice: ${event.error}`);
          }
          stopDashboardVoice();
        };

        recognition.onend = () => {
          voiceModeRef.current = null;
          setActiveVoiceMode(null);
          recognitionRef.current = null;
          if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach((t) => {
              try {
                t.stop();
              } catch {
                // Ignore
              }
            });
            mediaStreamRef.current = null;
          }
        };

        recognitionRef.current = recognition;
        voiceModeRef.current = mode;
        setActiveVoiceMode(mode);
        setStatus(
          mode === 'global'
            ? 'Listening... speak customer name, garment, or delivery day'
            : 'Listening... say customer name, garment, or "Customer A open karo"'
        );

        if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
          void navigator.mediaDevices
            .getUserMedia({
              audio: {
                noiseSuppression: true,
                echoCancellation: true,
                autoGainControl: true,
              },
            })
            .then((stream) => {
              mediaStreamRef.current = stream;
            })
            .catch(() => {
              // Fall back cleanly to SpeechRecognition audio capture
            });
        }

        recognition.start();
      } catch {
        stopDashboardVoice();
        setStatus('Could not start voice recognition.');
      }
    },
    [
      activeVoiceMode,
      handleGlobalDashboardUtterance,
      onVoiceOpenCustomerOrder,
      stopDashboardVoice,
    ]
  );

  const handleToggleVoiceSearch = useCallback(() => {
    startDashboardVoice('search');
  }, [startDashboardVoice]);

  const handleToggleGlobalVoice = useCallback(() => {
    startDashboardVoice('global');
  }, [startDashboardVoice]);

  const filteredOrders = useMemo(() => {
    if (!searchQuery.trim()) return orders;
    return orders.filter((order) => doesOrderMatchSearchQuery(order, searchQuery));
  }, [orders, searchQuery]);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-6">
      {/* Top Status Bar, Quick Search & Global Dashboard Voice Assistant */}
      <section
        aria-label="Status and quick customer lookup"
        className="bg-white border border-[#E2E0D8] rounded-2xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>Offline Ready (Local Cache)</span>
            </div>
            <span className="text-sm text-[#57564F]">
              Zero internet or API keys needed · Instant device save
            </span>
          </div>

          {/* Quick Search Bar with Voice Search Mic */}
          <div className="w-full lg:w-96 space-y-1.5">
            <div className="relative w-full">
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
                className={`w-full min-h-[46px] pl-11 ${
                  searchQuery ? 'pr-20' : 'pr-12'
                } py-2.5 rounded-xl border border-[#CFCBC0] bg-[#FAFAF7] text-[#141413] placeholder:text-[#6B6A62] text-base font-medium focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] focus:border-[#1D4ED8]`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setVoiceSearchStatus(null);
                    setGlobalVoiceStatus(null);
                  }}
                  aria-label="Clear search"
                  className="absolute right-12 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#57564F] hover:text-[#141413]"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={handleToggleVoiceSearch}
                aria-label={isVoiceSearching ? 'Stop voice search' : 'Search by voice'}
                aria-pressed={isVoiceSearching}
                data-testid="dashboard-voice-search-btn"
                className={`absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg transition-colors ${
                  isVoiceSearching
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'bg-[#EDEAE0] hover:bg-[#E2DFD3] text-[#1D4ED8]'
                }`}
              >
                {isVoiceSearching ? (
                  <MicOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Mic className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {voiceSearchStatus && (
              <p
                role="status"
                data-testid="dashboard-voice-search-status"
                className="text-xs font-semibold text-[#1D4ED8] px-1"
              >
                {voiceSearchStatus}
              </p>
            )}
          </div>
        </div>

        {/* Dedicated Global Voice Assistant Mic Button + Hindi/English Toggle + Hint Line */}
        <div className="border-t border-[#E2E0D8] pt-3.5 space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleToggleGlobalVoice}
              aria-pressed={isGlobalVoiceListening}
              data-testid="dashboard-global-voice-btn"
              className={`min-h-[48px] px-4 py-2.5 rounded-xl font-bold text-sm sm:text-base inline-flex items-center gap-2.5 transition-colors shadow-sm ${
                isGlobalVoiceListening
                  ? 'bg-red-600 hover:bg-red-700 text-white'
                  : 'bg-[#141413] hover:bg-[#2C2C2A] text-white'
              }`}
            >
              {isGlobalVoiceListening ? (
                <MicOff className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Mic className="w-4 h-4 shrink-0 text-amber-300" aria-hidden="true" />
              )}
              <span>
                {isGlobalVoiceListening
                  ? 'Listening... (Tap to Stop)'
                  : 'Voice Command (Ask Dashboard)'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setVoiceLanguage((prev) => {
                  const next = prev === 'hi' ? 'en' : 'hi';
                  voiceLanguageRef.current = next;
                  return next;
                });
              }}
              aria-pressed={voiceLanguage === 'hi'}
              data-testid="dashboard-voice-language-toggle"
              className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#FAFAF7] hover:bg-[#F1EFE7] border border-[#CFCBC0] text-[#141413] text-sm font-bold inline-flex items-center gap-2 transition-colors"
            >
              <Volume2 className="w-4 h-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
              <span>
                Voice:{' '}
                <span
                  className={
                    voiceLanguage === 'hi'
                      ? 'text-[#1D4ED8] underline underline-offset-4 font-extrabold'
                      : 'text-[#6B6A62] font-medium'
                  }
                >
                  हिंदी
                </span>
                <span className="text-[#8C8A80] mx-1">/</span>
                <span
                  className={
                    voiceLanguage === 'en'
                      ? 'text-[#1D4ED8] underline underline-offset-4 font-extrabold'
                      : 'text-[#6B6A62] font-medium'
                  }
                >
                  English
                </span>
              </span>
            </button>

            {globalVoiceStatus && (
              <p
                role="status"
                data-testid="dashboard-global-voice-status"
                className="text-xs sm:text-sm font-semibold text-[#1D4ED8]"
              >
                {globalVoiceStatus}
              </p>
            )}
          </div>

          <p
            data-testid="dashboard-global-voice-hint"
            className="text-xs text-[#57564F] leading-relaxed"
          >
            Try saying: “Customer B open karo” • “Festive suit wala open karo” • “Tuesday ki delivery aur price batao” • “1450 rupees kiska hai”
          </p>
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
