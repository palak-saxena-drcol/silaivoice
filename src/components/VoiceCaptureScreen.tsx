import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  Mic,
  MicOff,
  Minus,
  Pause,
  Play,
  Plus,
  Send,
  Undo2,
  Volume2,
  X,
} from 'lucide-react';
import type { MeasurementKey, TailorOrder, VoiceLanguage } from '../types/order';
import {
  checkMeasurementAnomaly,
  formatAnomalyQuestion,
  formatShortFieldConfirmation,
  getAllAnomalies,
  MEASUREMENT_FIELDS,
  parseVoiceInput,
  shouldAcceptTranscript,
} from '../utils/voiceParser';
import { buildSpokenConfirmation } from '../utils/orderFormatting';
import {
  clearActiveDraft,
  SAMPLE_FABRIC_SWATCHES,
  saveActiveDraft,
} from '../utils/orderStorage';
import {
  playMeasurementChime,
  playSaveChime,
  speakCalmly,
  stopSpeaking,
} from '../utils/audioFeedback';

interface VoiceCaptureScreenProps {
  initialDraft: TailorOrder;
  isRecoveredDraft?: boolean;
  autoRunDemo?: boolean;
  onDemoConsumed?: () => void;
  onStartFreshDraft?: () => void;
  onSaveOrder: (order: TailorOrder) => void;
  onCancel: () => void;
  onVoiceNavigateDashboard?: () => void;
  onVoiceOpenCustomerOrder?: (query: string) => TailorOrder | null;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence?: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort?: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export function VoiceCaptureScreen({
  initialDraft,
  isRecoveredDraft = false,
  autoRunDemo = false,
  onDemoConsumed,
  onStartFreshDraft,
  onSaveOrder,
  onCancel,
  onVoiceNavigateDashboard,
  onVoiceOpenCustomerOrder,
}: VoiceCaptureScreenProps) {
  const [draft, setDraft] = useState<TailorOrder>(initialDraft);
  const [history, setHistory] = useState<TailorOrder[]>([]);
  const [flashedKeys, setFlashedKeys] = useState<Record<string, boolean>>({});
  const [editingKey, setEditingKey] = useState<MeasurementKey | null>(null);
  const [activeCardKey, setActiveCardKey] = useState<MeasurementKey | null>(null);
  const [manualInput, setManualInput] = useState('');

  // Speech recognition & live ticker state
  const [isListening, setIsListening] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [micStatusNote, setMicStatusNote] = useState<string | null>(null);
  const [liveTicker, setLiveTicker] = useState(
    'Tap Start Mic Listening or any measurement card to begin speaking...'
  );
  const [lastSpokenSummary, setLastSpokenSummary] = useState<string | null>(null);
  const [isSpeakingBack, setIsSpeakingBack] = useState(false);
  const [speakLanguage, setSpeakLanguage] = useState<VoiceLanguage>('hi');

  // Demo mode animation state
  const [isDemoRunning, setIsDemoRunning] = useState(false);
  const [demoStepLabel, setDemoStepLabel] = useState<string | null>(null);

  // Fabric photo modal state
  const [showPhotoPicker, setShowPhotoPicker] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const restartTimerRef = useRef<number | null>(null);
  const isListeningRef = useRef(false);
  const isPausedRef = useRef(false);
  const lastWakeTimestampRef = useRef(0);
  const pauseTimerRef = useRef<number | null>(null);
  const demoTimersRef = useRef<number[]>([]);
  const draftRef = useRef<TailorOrder>(draft);
  const historyRef = useRef<TailorOrder[]>(history);
  const activeCardKeyRef = useRef<MeasurementKey | null>(activeCardKey);
  const speakLanguageRef = useRef<VoiceLanguage>(speakLanguage);
  const suppressUnmountStopSpeakingRef = useRef(false);
  const applyUtteranceRef = useRef<
    ((phrase: string, options?: { scheduleReadback?: boolean; instantConfirm?: boolean }) => void) | null
  >(null);
  const handleVoiceStartMicRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    draftRef.current = draft;
    saveActiveDraft(draft);
  }, [draft]);

  useEffect(() => {
    historyRef.current = history;
  }, [history]);

  useEffect(() => {
    activeCardKeyRef.current = activeCardKey;
  }, [activeCardKey]);

  useEffect(() => {
    speakLanguageRef.current = speakLanguage;
  }, [speakLanguage]);

  // Warm up browser voices so Hindi (hi-IN) and Indian English (en-IN) voices are ready
  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }
  }, []);

  const clearDemoTimers = useCallback(() => {
    demoTimersRef.current.forEach((id) => window.clearTimeout(id));
    demoTimersRef.current = [];
  }, []);

  const clearPauseTimer = useCallback(() => {
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
  }, []);

  const clearRestartTimer = useCallback(() => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const stopMediaStream = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore
        }
      });
      mediaStreamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearDemoTimers();
      clearPauseTimer();
      clearRestartTimer();
      stopMediaStream();
      if (!suppressUnmountStopSpeakingRef.current) {
        stopSpeaking();
      }
      isListeningRef.current = false;
      isPausedRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
        recognitionRef.current = null;
      }
    };
  }, [clearDemoTimers, clearPauseTimer, clearRestartTimer, stopMediaStream]);

  const triggerGreenFlash = useCallback((keys: MeasurementKey[]) => {
    if (keys.length === 0) return;
    setFlashedKeys((prev) => {
      const next = { ...prev };
      keys.forEach((k) => {
        next[k] = true;
      });
      return next;
    });
    window.setTimeout(() => {
      setFlashedKeys((prev) => {
        const next = { ...prev };
        keys.forEach((k) => {
          delete next[k];
        });
        return next;
      });
    }, 1000);
  }, []);

  const pushHistory = useCallback((snapshot: TailorOrder) => {
    setHistory((prev) => [...prev.slice(-19), snapshot]);
  }, []);

  const handleUndo = useCallback((options?: { speakFeedback?: boolean }) => {
    const currentHistory = historyRef.current;
    const lang = speakLanguageRef.current;
    const ttsLang = lang === 'hi' ? 'hi-IN' : 'en-IN';

    if (currentHistory.length === 0) {
      setLiveTicker('Nothing to undo.');
      if (options?.speakFeedback) {
        const emptyMsg = lang === 'hi' ? 'Koi pichla badlav nahi hai' : 'Nothing to undo';
        setLastSpokenSummary(emptyMsg);
        setIsSpeakingBack(true);
        speakCalmly(emptyMsg, () => setIsSpeakingBack(false), { lang: ttsLang });
      }
      return;
    }

    const previous = currentHistory[currentHistory.length - 1];
    const nextHistory = currentHistory.slice(0, -1);
    historyRef.current = nextHistory;
    draftRef.current = previous;
    setHistory(nextHistory);
    setDraft(previous);
    setLiveTicker('Undid last change.');

    if (options?.speakFeedback) {
      playMeasurementChime();
      const undoMsg = lang === 'hi' ? 'Pichla badlav hata diya' : 'Undid last change';
      setLastSpokenSummary(undoMsg);
      setIsSpeakingBack(true);
      speakCalmly(undoMsg, () => setIsSpeakingBack(false), { lang: ttsLang });
    }
  }, []);

  const speakOrderSummary = useCallback((orderToSpeak: TailorOrder) => {
    const lang = speakLanguageRef.current;
    const ttsLang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    const summary = buildSpokenConfirmation(orderToSpeak, lang);
    setLastSpokenSummary(summary);
    setIsSpeakingBack(true);
    speakCalmly(
      summary,
      () => {
        setIsSpeakingBack(false);
      },
      { lang: ttsLang }
    );
  }, []);

  const schedulePauseReadback = useCallback(
    (updatedOrder: TailorOrder) => {
      clearPauseTimer();
      pauseTimerRef.current = window.setTimeout(() => {
        const hasAnyMeasurement = Object.keys(updatedOrder.measurements).length > 0;
        if (hasAnyMeasurement && getAllAnomalies(updatedOrder.measurements).length === 0) {
          speakOrderSummary(updatedOrder);
        }
      }, 2000);
    },
    [clearPauseTimer, speakOrderSummary]
  );

  const disconnectMicrophone = useCallback(
    (customTicker?: string) => {
      isListeningRef.current = false;
      isPausedRef.current = false;
      setIsListening(false);
      setIsPaused(false);
      clearPauseTimer();
      clearRestartTimer();
      stopMediaStream();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
        recognitionRef.current = null;
      }
      if (customTicker !== undefined) {
        setLiveTicker(customTicker);
      }
    },
    [clearPauseTimer, clearRestartTimer, stopMediaStream]
  );

  const requestNoiseSuppressedMicStream = useCallback(async () => {
    if (
      mediaStreamRef.current ||
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          noiseSuppression: true,
          echoCancellation: true,
          autoGainControl: true,
        },
      });
      if (!isListeningRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      mediaStreamRef.current = stream;
    } catch (err) {
      const errName = (err as { name?: string })?.name;
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        disconnectMicrophone();
        setMicStatusNote(
          'Microphone permission was denied. You can still test everything using "Try Sample Voice Demo" or the voice command input below.'
        );
      }
    }
  }, [disconnectMicrophone]);

  const startOrResumeMicrophone = useCallback(
    (options?: { customTicker?: string; skipStopSpeaking?: boolean }) => {
      if (!options?.skipStopSpeaking) {
        stopSpeaking();
      }

      // If recognition is already running (e.g. Standby / Paused), immediately unpause without restarting
      if (recognitionRef.current && isListeningRef.current) {
        isPausedRef.current = false;
        setIsPaused(false);
        setMicStatusNote(null);
        setLiveTicker(
          options?.customTicker || 'Listening continuously... speak measurements naturally.'
        );
        return true;
      }

      const SpeechRec =
        (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike })
          .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
          .webkitSpeechRecognition;

      if (!SpeechRec) {
        setMicStatusNote(
          'Live SpeechRecognition is not available in this browser. Use "Try Sample Voice Demo" or type a spoken phrase below.'
        );
        return false;
      }

      try {
        const recognition = new SpeechRec();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-IN';

        const scheduleWatchdogRestart = (delayMs = 220) => {
          clearRestartTimer();
          restartTimerRef.current = window.setTimeout(() => {
            restartTimerRef.current = null;
            if (!isListeningRef.current || !recognitionRef.current) return;
            try {
              recognitionRef.current.start();
            } catch (err) {
              const errName = (err as { name?: string })?.name;
              if (errName === 'InvalidStateError') return;
              try {
                recognitionRef.current.abort?.();
              } catch {
                // Ignore
              }
              window.setTimeout(() => {
                if (!isListeningRef.current || !recognitionRef.current) return;
                try {
                  recognitionRef.current.start();
                } catch {
                  // Ignore if browser refuses restart
                }
              }, 60);
            }
          }, delayMs);
        };

        recognition.onresult = (event: SpeechRecognitionEventLike) => {
          let interim = '';
          const finalSegments: Array<{ transcript: string; confidence?: number }> = [];

          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const res = event.results[i];
            const transcript = res[0]?.transcript ?? '';
            const confidence = res[0]?.confidence;
            if (res.isFinal) {
              if (transcript.trim()) {
                finalSegments.push({ transcript: transcript.trim(), confidence });
              }
            } else {
              interim += transcript;
            }
          }

          // Never execute commands or commit measurements on interim results; only commit on isFinal === true.
          // While in Standby (isPaused === true), ignore all measurements/numbers and ONLY listen for final wake phrases.
          if (isPausedRef.current) {
            for (const seg of finalSegments) {
              if (
                shouldAcceptTranscript(seg.transcript, seg.confidence) &&
                parseVoiceInput(seg.transcript).action === 'start_mic'
              ) {
                handleVoiceStartMicRef.current?.();
                break;
              }
            }
            return;
          }

          if (interim.trim()) {
            clearPauseTimer();
            setLiveTicker(`Listening: ${interim.trim()}`);
          }

          for (const seg of finalSegments) {
            if (!shouldAcceptTranscript(seg.transcript, seg.confidence)) {
              continue;
            }
            clearPauseTimer();
            setMicStatusNote(null);
            setLiveTicker(`Heard: "${seg.transcript}"`);
            applyUtteranceRef.current?.(seg.transcript, { scheduleReadback: true });
          }
        };

        recognition.onerror = (event: { error: string }) => {
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            clearRestartTimer();
            stopMediaStream();
            isListeningRef.current = false;
            isPausedRef.current = false;
            setIsListening(false);
            setIsPaused(false);
            recognitionRef.current = null;
            setMicStatusNote(
              'Microphone permission was denied. You can still test everything using "Try Sample Voice Demo" or the voice command input below.'
            );
            return;
          }

          if (event.error === 'no-speech' || event.error === 'network' || event.error === 'aborted') {
            if (event.error === 'network') {
              setMicStatusNote('Network hiccup — reconnecting voice recognition...');
            }
            if (isListeningRef.current) {
              if (event.error === 'network') {
                try {
                  recognition.abort?.();
                } catch {
                  // Ignore
                }
              }
              scheduleWatchdogRestart(220);
            }
            return;
          }

          setMicStatusNote(`Voice recognition status: ${event.error}`);
        };

        recognition.onend = () => {
          if (isListeningRef.current) {
            scheduleWatchdogRestart(220);
          }
        };

        recognitionRef.current = recognition;
        isListeningRef.current = true;
        isPausedRef.current = false;
        setIsListening(true);
        setIsPaused(false);
        setMicStatusNote(null);
        setLiveTicker(
          options?.customTicker || 'Listening continuously... speak measurements naturally.'
        );

        // Engage hardware noise suppression, echo cancellation, and AGC alongside SpeechRecognition
        void requestNoiseSuppressedMicStream();
        recognition.start();
        return true;
      } catch {
        clearRestartTimer();
        stopMediaStream();
        isListeningRef.current = false;
        isPausedRef.current = false;
        setIsListening(false);
        setIsPaused(false);
        recognitionRef.current = null;
        setMicStatusNote(
          'Could not start browser microphone. Use "Try Sample Voice Demo" or type a command below.'
        );
        return false;
      }
    },
    [clearPauseTimer, clearRestartTimer, requestNoiseSuppressedMicStream, stopMediaStream]
  );

  // Put active SpeechRecognition into Standby (isListening = true, isPaused = true) WITHOUT calling recognition.stop()
  const pauseMicrophoneToStandby = useCallback(
    (options?: { customTicker?: string }) => {
      clearPauseTimer();
      if (!isListeningRef.current || !recognitionRef.current) {
        // Start SpeechRecognition directly in Standby if not running yet
        const started = startOrResumeMicrophone({
          skipStopSpeaking: true,
          customTicker:
            options?.customTicker || 'Standby — Say "Mic chalu karo" to resume.',
        });
        if (started) {
          isPausedRef.current = true;
          setIsPaused(true);
          setLiveTicker(
            options?.customTicker || 'Standby — Say "Mic chalu karo" to resume.'
          );
        }
        return;
      }

      isPausedRef.current = true;
      setIsPaused(true);
      setLiveTicker(
        options?.customTicker || 'Standby — Say "Mic chalu karo" to resume.'
      );
    },
    [clearPauseTimer, startOrResumeMicrophone]
  );

  const handleSave = useCallback(
    (options?: { speakConfirmation?: boolean }) => {
      clearPauseTimer();
      clearDemoTimers();
      disconnectMicrophone();
      playSaveChime();

      if (options?.speakConfirmation) {
        const lang = speakLanguageRef.current;
        const ttsLang = lang === 'hi' ? 'hi-IN' : 'en-IN';
        const saveMsg = lang === 'hi' ? 'Order save ho gaya hai' : 'Order saved';
        suppressUnmountStopSpeakingRef.current = true;
        speakCalmly(saveMsg, undefined, { lang: ttsLang });
      } else {
        suppressUnmountStopSpeakingRef.current = false;
        stopSpeaking();
      }

      const currentDraft = draftRef.current;
      const finalized: TailorOrder = {
        ...currentDraft,
        customerName: currentDraft.customerName.trim() || 'Walk-in Customer',
        garmentType: currentDraft.garmentType.trim() || 'Custom Garment',
        deliveryDay: currentDraft.deliveryDay.trim() || 'To be confirmed',
        updatedAt: new Date().toISOString(),
      };
      onSaveOrder(finalized);
    },
    [clearDemoTimers, clearPauseTimer, disconnectMicrophone, onSaveOrder]
  );

  const handleVoiceStartMic = useCallback(() => {
    const now = Date.now();
    // Deduplicate interim + final wake triggers firing back-to-back within 1.5s
    if (!isPausedRef.current && isListeningRef.current && now - lastWakeTimestampRef.current < 1500) {
      return;
    }
    lastWakeTimestampRef.current = now;

    const lang = speakLanguageRef.current;
    const ttsLang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    const startMsg = lang === 'hi' ? 'Mic chalu ho gaya hai' : 'Microphone started';

    startOrResumeMicrophone({
      skipStopSpeaking: true,
      customTicker: `${startMsg} — listening for measurements...`,
    });

    playMeasurementChime();
    setLastSpokenSummary(startMsg);
    setIsSpeakingBack(true);
    speakCalmly(startMsg, () => setIsSpeakingBack(false), { lang: ttsLang });
  }, [startOrResumeMicrophone]);

  useEffect(() => {
    handleVoiceStartMicRef.current = handleVoiceStartMic;
  }, [handleVoiceStartMic]);

  const applyUtterance = useCallback(
    (
      phrase: string,
      options?: { scheduleReadback?: boolean; instantConfirm?: boolean; preserveCardFocus?: boolean }
    ) => {
      const parsed = parseVoiceInput(phrase);
      const instantConfirm = options?.instantConfirm ?? true;
      const lang = speakLanguageRef.current;
      const ttsLang = lang === 'hi' ? 'hi-IN' : 'en-IN';

      if (parsed.action === 'navigate_dashboard') {
        clearPauseTimer();
        clearDemoTimers();
        suppressUnmountStopSpeakingRef.current = true;
        disconnectMicrophone();
        if (onVoiceNavigateDashboard) {
          onVoiceNavigateDashboard();
        } else {
          playMeasurementChime();
          speakCalmly('Dashboard par wapas aa gaye', undefined, { lang: 'hi-IN' });
          onCancel();
        }
        return;
      }

      if (parsed.action === 'open_customer' && parsed.targetCustomerQuery) {
        const query = parsed.targetCustomerQuery;
        const matched = onVoiceOpenCustomerOrder?.(query) ?? null;
        if (matched) {
          clearPauseTimer();
          clearDemoTimers();
          suppressUnmountStopSpeakingRef.current = true;
          disconnectMicrophone();
        } else {
          const notFoundMsg = `${query} ka koi order nahi mila`;
          setLastSpokenSummary(notFoundMsg);
          setLiveTicker(notFoundMsg);
        }
        return;
      }

      if (parsed.action === 'set_language_en') {
        speakLanguageRef.current = 'en';
        setSpeakLanguage('en');
        const msg = 'Switched to English';
        playMeasurementChime();
        setLastSpokenSummary(msg);
        setLiveTicker(`${msg} — Speak Back set to English.`);
        setIsSpeakingBack(true);
        speakCalmly(msg, () => setIsSpeakingBack(false), { lang: 'en-IN' });
        return;
      }

      if (parsed.action === 'set_language_hi') {
        speakLanguageRef.current = 'hi';
        setSpeakLanguage('hi');
        const msg = 'Hindi mein bolunga';
        playMeasurementChime();
        setLastSpokenSummary(msg);
        setLiveTicker(`${msg} — Speak Back set to हिंदी.`);
        setIsSpeakingBack(true);
        speakCalmly(msg, () => setIsSpeakingBack(false), { lang: 'hi-IN' });
        return;
      }

      if (parsed.action === 'start_mic') {
        handleVoiceStartMic();
        return;
      }

      if (parsed.action === 'stop_mic') {
        const stopMsg = lang === 'hi' ? 'Mic band kar diya hai' : 'Microphone paused';
        pauseMicrophoneToStandby({
          customTicker: `${stopMsg} — Standby: say "Mic chalu karo" to resume.`,
        });
        setLastSpokenSummary(stopMsg);
        setIsSpeakingBack(true);
        speakCalmly(stopMsg, () => setIsSpeakingBack(false), { lang: ttsLang });
        return;
      }

      if (parsed.action === 'save_order') {
        handleSave({ speakConfirmation: true });
        return;
      }

      if (parsed.action === 'undo') {
        handleUndo({ speakFeedback: true });
        return;
      }

      if (parsed.action === 'take_photo') {
        const camMsg = lang === 'hi' ? 'Camera khol raha hoon' : 'Opening camera';
        setShowPhotoPicker(true);
        fileInputRef.current?.click();
        playMeasurementChime();
        setLastSpokenSummary(camMsg);
        setLiveTicker(`${camMsg} — camera & fabric photo ready.`);
        setIsSpeakingBack(true);
        speakCalmly(camMsg, () => setIsSpeakingBack(false), { lang: ttsLang });
        return;
      }

      if (parsed.action === 'confirm') {
        speakOrderSummary(draftRef.current);
        return;
      }

      const hasNamedUpdates =
        Boolean(parsed.customerName) ||
        Boolean(parsed.garmentType) ||
        Boolean(parsed.fabricNote) ||
        Boolean(parsed.neckStyle) ||
        Boolean(parsed.deliveryDay) ||
        parsed.priceInr !== undefined ||
        parsed.changedKeys.length > 0;

      // Only fill the currently clicked/focused card when speech contains ONLY a number without any field name
      if (!hasNamedUpdates && parsed.standaloneNumber !== undefined && parsed.standaloneNumber !== null) {
        const focusedKey = activeCardKeyRef.current;
        const num = parsed.standaloneNumber;
        if (focusedKey) {
          const prevDraft = draftRef.current;
          pushHistory(prevDraft);
          const nextDraft: TailorOrder = {
            ...prevDraft,
            measurements: {
              ...prevDraft.measurements,
              [focusedKey]: num,
            },
            updatedAt: new Date().toISOString(),
          };
          draftRef.current = nextDraft;
          saveActiveDraft(nextDraft);
          setDraft(nextDraft);
          setEditingKey(null);
          triggerGreenFlash([focusedKey]);

          const anomaly = checkMeasurementAnomaly(focusedKey, num);
          const confirmPhrase = anomaly
            ? formatAnomalyQuestion(anomaly, lang)
            : formatShortFieldConfirmation(focusedKey, num, lang);

          setLastSpokenSummary(confirmPhrase);
          setLiveTicker(`Filled ${confirmPhrase}`);
          if (instantConfirm) {
            playMeasurementChime();
            setIsSpeakingBack(true);
            speakCalmly(confirmPhrase, () => setIsSpeakingBack(false), { lang: ttsLang });
          }
          return;
        }

        // Number heard without field name and no card focused
        const guidance =
          lang === 'hi'
            ? 'नाप का नाम बोलें, जैसे सीना 32'
            : 'Say field name, like chest 32';
        setLastSpokenSummary(guidance);
        setLiveTicker(`Heard ${num} without field name — ${guidance}.`);
        if (instantConfirm) {
          setIsSpeakingBack(true);
          speakCalmly(guidance, () => setIsSpeakingBack(false), {
            volume: 0.78,
            lang: ttsLang,
          });
        }
        return;
      }

      if (!hasNamedUpdates) {
        setLiveTicker(`Heard: "${phrase}" (no measurement keywords matched)`);
        return;
      }

      const prevDraft = draftRef.current;
      pushHistory(prevDraft);
      const nextOrderSnapshot: TailorOrder = {
        ...prevDraft,
        customerName: parsed.customerName ?? prevDraft.customerName,
        garmentType: parsed.garmentType ?? prevDraft.garmentType,
        fabricNote: parsed.fabricNote ?? prevDraft.fabricNote,
        neckStyle: parsed.neckStyle ?? prevDraft.neckStyle,
        deliveryDay: parsed.deliveryDay ?? prevDraft.deliveryDay,
        priceInr: parsed.priceInr ?? prevDraft.priceInr,
        measurements: {
          ...prevDraft.measurements,
          ...parsed.measurementUpdates,
        },
        updatedAt: new Date().toISOString(),
      };
      draftRef.current = nextOrderSnapshot;
      saveActiveDraft(nextOrderSnapshot);
      setDraft(nextOrderSnapshot);

      // Named field always overrides any previously clicked/focused card and clears/moves active focus
      if (!options?.preserveCardFocus) {
        setEditingKey(null);
        if (parsed.changedKeys.length > 0) {
          const nextFocusedKey = parsed.changedKeys[parsed.changedKeys.length - 1];
          setActiveCardKey(nextFocusedKey);
          activeCardKeyRef.current = nextFocusedKey;
        } else {
          setActiveCardKey(null);
          activeCardKeyRef.current = null;
        }
      }

      if (parsed.changedKeys.length > 0) {
        triggerGreenFlash(parsed.changedKeys);

        // Eyes-free instant audio confirmation for captured/updated measurements
        const firstAnomaly = parsed.changedKeys
          .map((k) => checkMeasurementAnomaly(k, parsed.measurementUpdates[k]))
          .find((w) => w !== null);

        const shortSpoken = firstAnomaly
          ? formatAnomalyQuestion(firstAnomaly, lang)
          : parsed.changedKeys
              .map((k) => formatShortFieldConfirmation(k, parsed.measurementUpdates[k]!, lang))
              .join(', ');

        setLastSpokenSummary(shortSpoken);

        if (instantConfirm) {
          playMeasurementChime();
          setIsSpeakingBack(true);
          speakCalmly(shortSpoken, () => setIsSpeakingBack(false), { lang: ttsLang });
        }
      }

      if (options?.scheduleReadback && nextOrderSnapshot) {
        schedulePauseReadback(nextOrderSnapshot);
      }
    },
    [
      clearDemoTimers,
      clearPauseTimer,
      disconnectMicrophone,
      handleSave,
      handleUndo,
      handleVoiceStartMic,
      onCancel,
      onVoiceNavigateDashboard,
      onVoiceOpenCustomerOrder,
      pauseMicrophoneToStandby,
      pushHistory,
      schedulePauseReadback,
      speakOrderSummary,
      triggerGreenFlash,
    ]
  );

  useEffect(() => {
    applyUtteranceRef.current = applyUtterance;
  }, [applyUtterance]);

  const handlePrimaryMicToggle = useCallback(() => {
    if (!isListeningRef.current) {
      startOrResumeMicrophone();
      return;
    }
    if (!isPausedRef.current) {
      pauseMicrophoneToStandby();
      return;
    }
    startOrResumeMicrophone();
  }, [pauseMicrophoneToStandby, startOrResumeMicrophone]);

  const handleCardTap = useCallback(
    (key: MeasurementKey, label: string, openNumericInput: boolean) => {
      setActiveCardKey(key);
      activeCardKeyRef.current = key;
      if (openNumericInput) {
        setEditingKey(key);
      }
      startOrResumeMicrophone({
        customTicker: `Listening for ${label}... speak a number or any field.`,
      });
    },
    [startOrResumeMicrophone]
  );

  // 1-Click Judge Demo Animator
  const runSampleVoiceDemo = useCallback(() => {
    clearDemoTimers();
    clearPauseTimer();
    stopSpeaking();
    disconnectMicrophone();

    setIsDemoRunning(true);
    setDemoStepLabel('Step 1 of 3 · Capturing full spoken order...');
    setHistory([]);
    setLastSpokenSummary(null);

    const freshDemoDraft: TailorOrder = {
      ...initialDraft,
      customerName: 'New Customer',
      garmentType: 'Custom Garment',
      fabricNote: '',
      neckStyle: '',
      deliveryDay: '',
      measurements: {},
      fabricPhotoUrl: undefined,
      fabricPhotoLabel: undefined,
    };
    setDraft(freshDemoDraft);
    setLiveTicker('Listening: "Customer X, cotton kurta..."');

    const step1 =
      'Customer X, cotton kurta, length 42, shoulder 15, sleeve 22, collar neck, delivery Tuesday';
    const step2 = 'Change sleeve to 23';

    // Stream step 1 phrase visually
    const t1 = window.setTimeout(() => {
      setLiveTicker(`Heard: "${step1}"`);
      applyUtterance(step1, {
        scheduleReadback: false,
        instantConfirm: false,
        preserveCardFocus: true,
      });
    }, 450);

    // Pause then run step 2 mid-order edit ("Change sleeve to 23")
    const t2 = window.setTimeout(() => {
      setDemoStepLabel('Step 2 of 3 · Mid-order voice edit ("Change sleeve to 23")...');
      setLiveTicker('Listening: "Change sleeve to 23"');
    }, 1850);

    const t3 = window.setTimeout(() => {
      setLiveTicker(`Heard: "${step2}"`);
      applyUtterance(step2, {
        scheduleReadback: false,
        preserveCardFocus: true,
      });
    }, 2350);

    // Step 3: Calm spoken confirmation after pause
    const t4 = window.setTimeout(() => {
      setDemoStepLabel('Step 3 of 3 · Calm voice confirmation after pause');
      speakOrderSummary(draftRef.current);
      setIsDemoRunning(false);
    }, 3650);

    demoTimersRef.current = [t1, t2, t3, t4];
  }, [applyUtterance, clearDemoTimers, clearPauseTimer, initialDraft, speakOrderSummary]);

  useEffect(() => {
    if (autoRunDemo) {
      runSampleVoiceDemo();
      onDemoConsumed?.();
    }
  }, [autoRunDemo, onDemoConsumed, runSampleVoiceDemo]);

  const updateSingleMeasurement = (key: MeasurementKey, nextValue: number | undefined) => {
    pushHistory(draft);
    setDraft((prev) => {
      const nextMeasurements = { ...prev.measurements };
      if (nextValue === undefined || Number.isNaN(nextValue) || nextValue <= 0) {
        delete nextMeasurements[key];
      } else {
        nextMeasurements[key] = Number(nextValue.toFixed(2));
      }
      return {
        ...prev,
        measurements: nextMeasurements,
        updatedAt: new Date().toISOString(),
      };
    });
    if (nextValue !== undefined && !checkMeasurementAnomaly(key, nextValue)) {
      triggerGreenFlash([key]);
    }
  };

  const handleConfirmAnomaly = (key: MeasurementKey, suggestedValue: number) => {
    pushHistory(draft);
    setDraft((prev) => ({
      ...prev,
      measurements: {
        ...prev.measurements,
        [key]: suggestedValue,
      },
      updatedAt: new Date().toISOString(),
    }));
    triggerGreenFlash([key]);
    setLiveTicker(`Fixed ${key} to ${suggestedValue}".`);
  };

  const handleManualCommandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = manualInput.trim();
    if (!trimmed) return;
    clearDemoTimers();
    setIsDemoRunning(false);
    setDemoStepLabel(null);
    setLiveTicker(`Command: "${trimmed}"`);
    applyUtterance(trimmed, { scheduleReadback: true });
    setManualInput('');
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        pushHistory(draft);
        setDraft((prev) => ({
          ...prev,
          fabricPhotoUrl: reader.result as string,
          fabricPhotoLabel: file.name.replace(/\.[^.]+$/, ''),
          updatedAt: new Date().toISOString(),
        }));
        setShowPhotoPicker(false);
        setLiveTicker('Attached fabric photo to order.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAttachSampleSwatch = (url: string, label: string) => {
    pushHistory(draft);
    setDraft((prev) => ({
      ...prev,
      fabricPhotoUrl: url,
      fabricPhotoLabel: label,
      updatedAt: new Date().toISOString(),
    }));
    setShowPhotoPicker(false);
    setLiveTicker(`Attached cloth swatch: ${label}.`);
  };

  const anomalies = useMemo(() => getAllAnomalies(draft.measurements), [draft.measurements]);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-28 space-y-5">
      {/* Top Action & Judge Demo Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#CFCBC0] hover:bg-[#F1EFE7] text-[#141413] text-sm font-bold flex items-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back</span>
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#141413]">
              Voice Measurement Capture
            </h1>
            <p className="text-xs sm:text-sm text-[#57564F]">
              Supports fractions (“22 and a half”), edits (“Change sleeve to 23”), &amp; “Undo last”.
            </p>
          </div>
        </div>

        {/* CRITICAL FOR JUDGES: Prominent 1-Click Sample Voice Demo Button */}
        <button
          type="button"
          onClick={runSampleVoiceDemo}
          className="min-h-[48px] px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 border-2 border-[#141413] text-[#141413] text-sm sm:text-base font-extrabold flex items-center justify-center gap-2 transition-colors shadow-sm shrink-0"
        >
          <Play className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
          <span>{isDemoRunning ? 'Running Voice Demo...' : 'Try Sample Voice Demo'}</span>
        </button>
      </div>

      {/* Unsaved Draft Recovery Notice */}
      {isRecoveredDraft && (
        <div
          role="status"
          data-testid="recovered-draft-banner"
          className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-950"
        >
          <span className="font-semibold">
            Unsaved draft recovered — your in-progress measurements and notes were restored automatically.
          </span>
          <button
            type="button"
            data-testid="clear-recovered-draft"
            onClick={() => {
              clearActiveDraft();
              setHistory([]);
              onStartFreshDraft?.();
            }}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-white hover:bg-amber-100 border border-amber-400 text-xs sm:text-sm font-bold text-[#141413] transition-colors shrink-0"
          >
            Start Fresh / Clear
          </button>
        </div>
      )}

      {/* Demo progress or mic notice */}
      {demoStepLabel && (
        <div
          role="status"
          className="rounded-xl bg-indigo-50 border border-indigo-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-indigo-950"
        >
          <span className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-indigo-700 shrink-0" aria-hidden="true" />
            <span>{demoStepLabel}</span>
          </span>
          {lastSpokenSummary && (
            <span className="text-xs font-mono text-indigo-800">
              {isSpeakingBack ? 'Speaking summary...' : 'Summary read aloud'}
            </span>
          )}
        </div>
      )}

      {micStatusNote && (
        <div
          role="status"
          className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 text-sm font-medium text-amber-950"
        >
          {micStatusNote}
        </div>
      )}

      {/* Voice Controls + Spoken Command Bar */}
      <section
        aria-label="Voice controls"
        className="bg-white border border-[#E2E0D8] rounded-2xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center gap-3">
          {/* Primary Mic Button: Start -> Pause (Standby) -> Resume Listening */}
          <button
            type="button"
            onClick={handlePrimaryMicToggle}
            aria-pressed={isListening && !isPaused}
            data-testid="primary-mic-button"
            className={`min-h-[52px] px-5 py-2.5 rounded-xl font-bold text-base flex items-center gap-2.5 ${
              isListening && !isPaused
                ? 'bg-red-600 hover:bg-red-700 text-white ring-4 ring-red-500/25'
                : isListening && isPaused
                  ? 'bg-amber-400 hover:bg-amber-300 border-2 border-[#141413] text-[#141413]'
                  : 'bg-[#1D4ED8] hover:bg-[#1E40AF] text-white mic-glow'
            }`}
          >
            {!isListening ? (
              <>
                <Mic className="w-5 h-5" aria-hidden="true" />
                <span>Start Mic Listening</span>
              </>
            ) : isPaused ? (
              <>
                <Mic className="w-5 h-5" aria-hidden="true" />
                <span>Resume Listening</span>
              </>
            ) : (
              <>
                <Pause className="w-5 h-5" aria-hidden="true" />
                <span>Pause</span>
              </>
            )}
          </button>

          {/* Full Mic Off Button to completely disconnect the microphone */}
          {isListening && (
            <button
              type="button"
              onClick={() => disconnectMicrophone('Microphone turned off completely.')}
              data-testid="mic-off-button"
              className="min-h-[52px] px-4 py-2.5 rounded-xl bg-[#141413] hover:bg-[#2C2C2A] text-white text-sm font-bold flex items-center gap-2 transition-colors"
            >
              <MicOff className="w-4 h-4" aria-hidden="true" />
              <span>Mic Off</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => speakOrderSummary(draft)}
            className="min-h-[52px] px-4 py-2.5 rounded-xl bg-[#FAFAF7] hover:bg-[#F1EFE7] border border-[#CFCBC0] text-[#141413] text-sm font-bold flex items-center gap-2 transition-colors"
          >
            <Volume2 className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
            <span>{isSpeakingBack ? 'Speaking...' : 'Confirm & Speak Back'}</span>
          </button>

          {/* Hindi (default) / English Voice Readback Toggle */}
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              setIsSpeakingBack(false);
              setSpeakLanguage((prev) => (prev === 'hi' ? 'en' : 'hi'));
            }}
            aria-pressed={speakLanguage === 'hi'}
            data-testid="speak-language-toggle"
            className="min-h-[52px] px-4 py-2.5 rounded-xl bg-[#FAFAF7] hover:bg-[#F1EFE7] border border-[#CFCBC0] text-[#141413] text-sm font-bold flex items-center gap-2 transition-colors"
          >
            <Volume2 className="w-4 h-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
            <span>
              Speak Back:{' '}
              <span
                className={
                  speakLanguage === 'hi'
                    ? 'text-[#1D4ED8] underline underline-offset-4 font-extrabold'
                    : 'text-[#6B6A62] font-medium'
                }
              >
                हिंदी
              </span>
              <span className="text-[#8C8A80] mx-1">/</span>
              <span
                className={
                  speakLanguage === 'en'
                    ? 'text-[#1D4ED8] underline underline-offset-4 font-extrabold'
                    : 'text-[#6B6A62] font-medium'
                }
              >
                English
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleUndo()}
            disabled={history.length === 0}
            className="min-h-[52px] px-4 py-2.5 rounded-xl bg-[#FAFAF7] hover:bg-[#F1EFE7] disabled:opacity-45 border border-[#CFCBC0] text-[#141413] text-sm font-bold flex items-center gap-2 transition-colors"
          >
            <Undo2 className="w-4 h-4" aria-hidden="true" />
            <span>Undo last</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPhotoPicker(true)}
            className="min-h-[52px] px-4 py-2.5 rounded-xl bg-[#FAFAF7] hover:bg-[#F1EFE7] border border-[#CFCBC0] text-[#141413] text-sm font-bold flex items-center gap-2 transition-colors"
          >
            <Camera className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
            <span>{draft.fabricPhotoUrl ? 'Change Fabric Photo' : 'Take Fabric Photo'}</span>
          </button>
        </div>

        {/* Clear Yellow/Amber Standby Badge when isListening = true && isPaused = true */}
        {isListening && isPaused && (
          <div
            role="status"
            data-testid="standby-badge"
            className="rounded-xl bg-amber-100 border-2 border-amber-400 px-4 py-2.5 flex items-center gap-2.5 text-sm sm:text-base font-extrabold text-amber-950"
          >
            <Pause className="w-4 h-4 text-amber-800 shrink-0" aria-hidden="true" />
            <span>Standby — Say &apos;Mic chalu karo&apos; to resume</span>
          </div>
        )}

        {/* Hands-Free Voice Control Helper Strip */}
        <p
          data-testid="voice-commands-helper"
          className="text-xs sm:text-sm text-[#4A4942] bg-[#FAFAF7] border border-[#E2E0D8] rounded-xl px-3.5 py-2 font-medium"
        >
          <span className="font-bold text-[#141413]">Voice commands:</span>{' '}
          &ldquo;Mic chalu karo&rdquo; &bull; &ldquo;Saara naap batao&rdquo; &bull; &ldquo;Undo&rdquo; &bull; &ldquo;Camera kholo&rdquo; &bull; &ldquo;English / Hindi karo&rdquo; &bull; &ldquo;Mic band karo&rdquo; &bull; &ldquo;Order save karo&rdquo;
        </p>

        {/* Manual / Simulated Voice Phrase Bar + Quick Voice Test Chips */}
        <form onSubmit={handleManualCommandSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <label htmlFor="voice-phrase-input" className="sr-only">
            Type or test a voice phrase
          </label>
          <input
            id="voice-phrase-input"
            type="text"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder='Type a voice phrase (e.g. "sleeve change karke 23 karo", "seena 38", "gala sadhe saat")...'
            className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl border border-[#CFCBC0] bg-[#FAFAF7] text-[#141413] placeholder:text-[#6B6A62] text-sm sm:text-base font-medium focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
          />
          <button
            type="submit"
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#141413] hover:bg-[#2C2C2A] text-white text-sm font-bold flex items-center justify-center gap-2 shrink-0"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>Apply Voice Phrase</span>
          </button>
        </form>

        {/* Quick Voice Command Buttons for Instant Testing */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-[#57564F]">Quick test phrases:</span>
          {[
            'seena 38',
            'gala sadhe saat',
            'gala 72',
            'sleeve change karke 23 karo',
            '32',
            'Undo last',
          ].map((phrase) => (
            <button
              key={phrase}
              type="button"
              onClick={() => {
                clearDemoTimers();
                setIsDemoRunning(false);
                setDemoStepLabel(null);
                setLiveTicker(`Heard: "${phrase}"`);
                applyUtterance(phrase, {
                  scheduleReadback: phrase !== 'gala 72' && phrase !== 'Undo last' && phrase !== '32',
                  instantConfirm: true,
                });
              }}
              className="min-h-[36px] px-3 py-1 rounded-lg bg-[#FAFAF7] hover:bg-[#EDEAE0] border border-[#CFCBC0] text-[#141413] font-semibold transition-colors"
            >
              “{phrase}”
            </button>
          ))}
        </div>
      </section>

      {/* Spoken Confirmation Banner */}
      {lastSpokenSummary && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl bg-emerald-50 border border-emerald-300 p-4 flex items-start gap-3 text-emerald-950"
        >
          <Volume2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-xs font-bold text-emerald-800">Voice Readback</p>
            <p className="text-base font-semibold">{lastSpokenSummary}</p>
          </div>
        </div>
      )}

      {/* Anomaly Guardrail Summary Alert if any measurement > hardMax */}
      {anomalies.length > 0 && (
        <div
          role="alert"
          className="rounded-2xl bg-amber-50 border-2 border-amber-500 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-base font-extrabold text-amber-950">
                Unusual measurement spotted — {anomalies[0].question}
              </p>
              <p className="text-sm text-amber-900">
                Entered {anomalies[0].enteredValue}&quot;. Tap Confirm {anomalies[0].suggestedValue}&quot; or Fix on the amber card below.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              handleConfirmAnomaly(anomalies[0].key, anomalies[0].suggestedValue)
            }
            className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold shrink-0"
          >
            Confirm {anomalies[0].suggestedValue}&quot;
          </button>
        </div>
      )}

      {/* Order Details + Attached Fabric Swatch Card */}
      <section
        aria-label="Order details"
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
      >
        <div className="lg:col-span-8 bg-white border border-[#E2E0D8] rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="order-customer-name"
              className="block text-xs font-bold text-[#57564F] mb-1.5"
            >
              Customer Name
            </label>
            <input
              id="order-customer-name"
              type="text"
              value={draft.customerName}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, customerName: e.target.value }))
              }
              className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-[#CFCBC0] bg-[#FAFAF7] text-lg font-bold text-[#141413] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
          </div>

          <div>
            <label
              htmlFor="order-garment-type"
              className="block text-xs font-bold text-[#57564F] mb-1.5"
            >
              Garment Type
            </label>
            <input
              id="order-garment-type"
              type="text"
              value={draft.garmentType}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, garmentType: e.target.value }))
              }
              className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-[#CFCBC0] bg-[#FAFAF7] text-lg font-bold text-[#141413] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
          </div>

          <div>
            <label
              htmlFor="order-neck-style"
              className="block text-xs font-bold text-[#57564F] mb-1.5"
            >
              Neck Style
            </label>
            <input
              id="order-neck-style"
              type="text"
              placeholder="e.g. Collar Neck, Boat Neck"
              value={draft.neckStyle || ''}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, neckStyle: e.target.value }))
              }
              className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-[#CFCBC0] bg-[#FAFAF7] text-base font-semibold text-[#141413] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="order-delivery-day"
                className="block text-xs font-bold text-[#57564F] mb-1.5"
              >
                Delivery Day
              </label>
              <input
                id="order-delivery-day"
                type="text"
                placeholder="e.g. Tuesday"
                value={draft.deliveryDay}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, deliveryDay: e.target.value }))
                }
                className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-[#CFCBC0] bg-[#FAFAF7] text-base font-semibold text-[#141413] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </div>

            <div>
              <label
                htmlFor="order-price-inr"
                className="block text-xs font-bold text-[#57564F] mb-1.5"
              >
                Charge (₹)
              </label>
              <input
                id="order-price-inr"
                type="number"
                placeholder="700"
                value={draft.priceInr ?? ''}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    priceInr: e.target.value ? Number(e.target.value) : undefined,
                  }))
                }
                className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-[#CFCBC0] bg-[#FAFAF7] text-lg font-mono font-bold tabular-nums text-[#141413] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </div>
          </div>
        </div>

        {/* Fabric Photo Card */}
        <div className="lg:col-span-4 bg-white border border-[#E2E0D8] rounded-2xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-extrabold text-[#141413]">Fabric Swatch Photo</span>
            {draft.fabricPhotoUrl && (
              <button
                type="button"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    fabricPhotoUrl: undefined,
                    fabricPhotoLabel: undefined,
                  }))
                }
                className="text-xs font-bold text-[#57564F] hover:text-red-700 min-h-[32px] px-2"
              >
                Remove
              </button>
            )}
          </div>

          {draft.fabricPhotoUrl ? (
            <div className="relative rounded-xl overflow-hidden border border-[#CFCBC0] h-32 bg-[#FAFAF7]">
              <img
                src={draft.fabricPhotoUrl}
                alt={draft.fabricPhotoLabel || 'Attached fabric swatch'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-3 py-2">
                <p className="text-xs font-semibold text-white truncate">
                  {draft.fabricPhotoLabel || 'Fabric Photo Attached'}
                </p>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowPhotoPicker(true)}
              className="w-full h-32 rounded-xl border-2 border-dashed border-[#CFCBC0] hover:border-[#1D4ED8] bg-[#FAFAF7] flex flex-col items-center justify-center gap-2 text-[#4A4942] hover:text-[#1D4ED8] transition-colors"
            >
              <Camera className="w-6 h-6" aria-hidden="true" />
              <span className="text-sm font-bold">Tap to Attach Cloth Photo</span>
            </button>
          )}
        </div>
      </section>

      {/* High-Contrast Measurement Cards Grid (>= 18px Measurement Numbers) */}
      <section aria-label="Measurements grid" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-[#141413]">
            Measurements (Inches)
          </h2>
          <div className="flex items-center gap-3">
            {activeCardKey && (
              <button
                type="button"
                onClick={() => {
                  setActiveCardKey(null);
                  setEditingKey(null);
                }}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-xs font-bold text-indigo-900 hover:bg-indigo-100"
              >
                Active card: {MEASUREMENT_FIELDS.find((f) => f.key === activeCardKey)?.label} · Clear
              </button>
            )}
            <span className="text-xs sm:text-sm font-semibold text-[#57564F]">
              Tap any card to speak just a number (e.g. “32”)
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {MEASUREMENT_FIELDS.map((field) => {
            const val = draft.measurements[field.key];
            const anomaly = checkMeasurementAnomaly(field.key, val);
            const isFlashed = Boolean(flashedKeys[field.key]);
            const isEditing = editingKey === field.key;
            const isActiveCard = activeCardKey === field.key;

            let cardClasses = 'bg-white border-[#E2E0D8]';
            if (anomaly) {
              cardClasses = 'bg-amber-50 border-amber-500 ring-2 ring-amber-500/40';
            } else if (isFlashed) {
              cardClasses = 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-500/40';
            } else if (isActiveCard) {
              cardClasses = 'bg-indigo-50/40 border-[#1D4ED8] ring-2 ring-[#1D4ED8]/25';
            }

            return (
              <div
                key={field.key}
                data-testid={`measurement-card-${field.key}`}
                onClick={(e) => {
                  const target = e.target as HTMLElement;
                  if (target.closest('button, input')) return;
                  handleCardTap(field.key, field.label, false);
                }}
                className={`rounded-2xl border-2 p-4 transition-all duration-300 flex flex-col justify-between gap-3 cursor-pointer ${cardClasses}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-extrabold text-[#141413]">
                        {field.label}
                      </span>
                      <span className="text-xs font-semibold text-[#57564F]">
                        ({field.hindiLabel})
                      </span>
                    </div>
                    {isFlashed && !anomaly ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 mt-0.5">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        Updated
                      </span>
                    ) : isActiveCard ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] mt-0.5">
                        <Mic className="w-3 h-3" aria-hidden="true" />
                        Listening for number
                      </span>
                    ) : null}
                  </div>

                  {/* Quick Stepper Controls */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`Decrease ${field.label}`}
                      onClick={() =>
                        updateSingleMeasurement(field.key, Math.max(1, (val ?? 15) - 0.5))
                      }
                      className="min-h-[44px] min-w-[44px] rounded-xl bg-[#FAFAF7] hover:bg-[#EDEAE0] border border-[#CFCBC0] flex items-center justify-center text-[#141413]"
                    >
                      <Minus className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Increase ${field.label}`}
                      onClick={() =>
                        updateSingleMeasurement(field.key, (val ?? 14.5) + 0.5)
                      }
                      className="min-h-[44px] min-w-[44px] rounded-xl bg-[#FAFAF7] hover:bg-[#EDEAE0] border border-[#CFCBC0] flex items-center justify-center text-[#141413]"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Large High-Contrast Measurement Number (>= 18px) */}
                <div>
                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="0.25"
                        autoFocus
                        aria-label={`${field.label} value in inches`}
                        value={val ?? ''}
                        onChange={(e) => {
                          const raw = e.target.value;
                          updateSingleMeasurement(
                            field.key,
                            raw === '' ? undefined : parseFloat(raw)
                          );
                        }}
                        onBlur={() => setEditingKey(null)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === 'Escape') {
                            setEditingKey(null);
                            setActiveCardKey(null);
                          }
                        }}
                        className="w-28 min-h-[44px] px-3 py-1.5 rounded-xl border-2 border-[#1D4ED8] bg-white text-[22px] font-mono font-bold tabular-nums text-[#141413]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setEditingKey(null);
                          setActiveCardKey(null);
                        }}
                        className="min-h-[44px] px-3 rounded-xl bg-[#141413] text-white text-xs font-bold"
                      >
                        Done
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleCardTap(field.key, field.label, true)}
                      aria-label={`Edit ${field.label}: ${val !== undefined ? `${val} inches` : 'not set'}`}
                      className="w-full text-left min-h-[44px] flex items-baseline gap-1.5 rounded-xl px-1 hover:bg-black/5 transition-colors"
                    >
                      <span
                        className={`text-[28px] leading-none font-mono font-bold tabular-nums ${
                          val !== undefined ? 'text-[#141413]' : 'text-[#8C8A80]'
                        }`}
                      >
                        {val !== undefined ? val : '—'}
                      </span>
                      <span className="text-lg font-semibold text-[#57564F]">
                        {val !== undefined ? 'inches' : 'tap or speak'}
                      </span>
                    </button>
                  )}
                </div>

                {/* Guardrail Prompt when Value is Unrealistic */}
                {anomaly && (
                  <div className="rounded-xl bg-white border border-amber-400 p-3 space-y-2">
                    <p className="text-sm font-extrabold text-amber-950 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                      <span>{anomaly.question}</span>
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleConfirmAnomaly(field.key, anomaly.suggestedValue)
                        }
                        className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
                      >
                        Confirm {anomaly.suggestedValue}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingKey(field.key)}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#FAFAF7] hover:bg-[#EDEAE0] border border-[#CFCBC0] text-[#141413] text-xs font-bold"
                      >
                        Fix
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Stitching Notes */}
      <section className="bg-white border border-[#E2E0D8] rounded-2xl p-4 sm:p-5">
        <label
          htmlFor="stitching-notes"
          className="block text-sm font-extrabold text-[#141413] mb-2"
        >
          Karigar Stitching &amp; Cutting Notes
        </label>
        <textarea
          id="stitching-notes"
          rows={2}
          value={draft.stitchingNotes || ''}
          onChange={(e) =>
            setDraft((prev) => ({ ...prev, stitchingNotes: e.target.value }))
          }
          placeholder="e.g. Cotton lining inside, side slits 18 inches, wooden buttons..."
          className="w-full px-3.5 py-2.5 rounded-xl border border-[#CFCBC0] bg-[#FAFAF7] text-base text-[#141413] placeholder:text-[#6B6A62] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
        />
      </section>

      {/* Persistent Hidden Camera / File Capture Input (always mounted so voice commands can trigger it directly) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileSelected}
        data-testid="fabric-camera-input"
        className="hidden"
      />

      {/* Fabric Photo Modal (Camera Upload + Sample Swatch Picker) */}
      {showPhotoPicker && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="fabric-photo-dialog-title"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-[#E2E0D8] p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 id="fabric-photo-dialog-title" className="text-xl font-extrabold text-[#141413]">
                Attach Fabric Photo
              </h2>
              <button
                type="button"
                aria-label="Close fabric photo dialog"
                onClick={() => setShowPhotoPicker(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#FAFAF7] flex items-center justify-center text-[#57564F]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[52px] px-4 py-3 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-base flex items-center justify-center gap-2.5"
            >
              <Camera className="w-5 h-5" aria-hidden="true" />
              <span>Open Camera / Upload Cloth Photo</span>
            </button>

            <div className="space-y-2.5">
              <p className="text-xs font-bold text-[#57564F]">
                Or pick a sample cloth swatch for instant preview:
              </p>
              <div className="grid grid-cols-3 gap-3">
                {SAMPLE_FABRIC_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.id}
                    type="button"
                    onClick={() => handleAttachSampleSwatch(swatch.url, swatch.label)}
                    className="rounded-xl border border-[#CFCBC0] hover:border-[#1D4ED8] overflow-hidden bg-[#FAFAF7] text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
                  >
                    <img
                      src={swatch.url}
                      alt={swatch.label}
                      referrerPolicy="no-referrer"
                      className="w-full h-20 object-cover"
                    />
                    <span className="block p-2 text-xs font-bold text-[#141413] line-clamp-2">
                      {swatch.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sticky Bottom Live Transcript Ticker + Save Order CTA */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-[#141413] text-white border-t border-white/15 px-4 py-2.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                isListening && !isPaused
                  ? 'bg-red-600'
                  : isListening && isPaused
                    ? 'bg-amber-400 text-[#141413]'
                    : 'bg-white/10'
              }`}
            >
              <Mic
                className={`w-4 h-4 ${isListening && isPaused ? 'text-[#141413]' : 'text-white'}`}
                aria-hidden="true"
              />
            </span>
            <p
              data-testid="live-transcript-ticker"
              className="text-sm sm:text-base font-medium text-stone-100 truncate"
            >
              {liveTicker}
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleSave()}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#141413] font-extrabold text-sm sm:text-base flex items-center gap-2 shrink-0 transition-colors"
          >
            <Check className="w-4 h-4 stroke-[3]" aria-hidden="true" />
            <span>Save Order</span>
          </button>
        </div>
      </div>
    </main>
  );
}
