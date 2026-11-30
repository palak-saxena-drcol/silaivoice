/**
 * Plays a soft, warm two-note harmonic bell chime using the Web Audio API
 * when an order is saved. Fails silently if AudioContext is unavailable.
 */
export function playSaveChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [523.25, 659.25]; // C5 -> E5 gentle chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.42);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.45);
    });

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1000);
  } catch {
    // No-op in headless or restricted browsers
  }
}

/**
 * Plays a subtle single soft acknowledgement tone whenever a measurement
 * is captured or updated by voice so tailors know it saved without looking.
 */
export function playMeasurementChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(698.46, now); // F5 crisp gentle ping

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.24);

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 500);
  } catch {
    // No-op in headless or restricted browsers
  }
}

function selectVoiceForLanguage(
  voices: SpeechSynthesisVoice[],
  targetLang: 'hi-IN' | 'en-IN'
): SpeechSynthesisVoice | undefined {
  if (targetLang === 'hi-IN') {
    const hiVoices = voices.filter((v) => {
      const lang = v.lang.toLowerCase().replace('_', '-');
      const name = v.name.toLowerCase();
      return lang === 'hi-in' || lang.startsWith('hi') || name.includes('hindi');
    });

    if (hiVoices.length > 0) {
      return (
        hiVoices.find((v) =>
          /google|natural|swara|madhur|lekha|hemant|kalpana/i.test(v.name)
        ) || hiVoices[0]
      );
    }

    return undefined;
  }

  const enInVoices = voices.filter((v) => {
    const lang = v.lang.toLowerCase().replace('_', '-');
    const name = v.name.toLowerCase();
    return lang === 'en-in' || lang.startsWith('en-in') || name.includes('india');
  });

  if (enInVoices.length > 0) {
    return (
      enInVoices.find((v) => /google|natural|neerja|heera|rishi|veena/i.test(v.name)) ||
      enInVoices[0]
    );
  }

  return voices.find((v) => v.lang.toLowerCase().startsWith('en'));
}

/**
 * Calmly reads back text via the browser's speechSynthesis API,
 * preferring Hindi (hi-IN) or Indian English (en-IN) voices.
 */
export function speakCalmly(
  text: string,
  onEnd?: () => void,
  options?: { rate?: number; volume?: number; lang?: 'hi-IN' | 'en-IN' }
): boolean {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onEnd?.();
      return false;
    }

    const targetLang = options?.lang ?? 'hi-IN';
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);

    const voices = window.speechSynthesis.getVoices();
    const preferred = selectVoiceForLanguage(voices, targetLang);

    if (preferred) {
      utterance.voice = preferred;
      utterance.lang = preferred.lang;
    } else {
      utterance.lang = targetLang;
    }

    utterance.rate = options?.rate ?? 0.96;
    utterance.pitch = 1.0;
    utterance.volume = options?.volume ?? 1.0;

    if (onEnd) {
      utterance.onend = onEnd;
      utterance.onerror = onEnd;
    }

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}

export function stopSpeaking(): void {
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore
  }
}
