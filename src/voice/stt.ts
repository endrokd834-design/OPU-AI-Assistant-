export type SttLocale = 'bn-BD' | 'en-US';

export interface SpeechInputCallbacks {
  onInterim?: (text: string) => void;
  onFinal?: (text: string, detectedLocale: SttLocale) => void;
  onError?: (friendlyMessage: string, code: string) => void;
  onStateChange?: (listening: boolean) => void;
  onAudioLevel?: (level01: number) => void;
  onBargeInDetected?: () => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  readonly resultIndex: number;
  readonly results: {
    readonly length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  readonly error: string;
  readonly message?: string;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const STORAGE_KEY_STT_LANG = 'opu_last_stt_locale';

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function readLastSttLocale(): SttLocale {
  try {
    const val = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY_STT_LANG) : null;
    return val === 'en-US' ? 'en-US' : 'bn-BD';
  } catch {
    return 'bn-BD';
  }
}

function saveLastSttLocale(locale: SttLocale): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY_STT_LANG, locale);
    }
  } catch {
    // Ignore storage failures
  }
}

export function mapSttError(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission denied. Tap the lock icon in your browser bar to allow mic access.';
    case 'audio-capture':
      return 'No working microphone was detected on this device.';
    case 'network':
      return 'Speech recognition needs a network connection or offline language pack.';
    case 'no-speech':
      return 'I could not catch that — try speaking a little closer.';
    case 'unsupported':
      return 'Voice recognition is not supported in this browser; please type your message below.';
    default:
      return `Microphone input issue (${code}).`;
  }
}

/**
 * Dual-language (bn-BD / en-US) Web Speech STT controller with:
 * - Default bn-BD with automatic switch to en-US after 2 empty/low-confidence attempts
 * - Last-used good locale remembered in localStorage
 * - Echo guard (pauseForSpeech / resumeAfterSpeech) while OPU speaks
 * - Optional Web Audio mic level monitor & hands-free voice activity barge-in
 */
export class SpeechInputController {
  private recognition: SpeechRecognitionLike | null = null;
  private active = false;
  private pausedForSpeech = false;
  private handsFree = false;
  private currentLocale: SttLocale = readLastSttLocale();
  private consecutivePoorAttempts = 0;
  private resumeTimerId: number | null = null;
  private restartTimerId: number | null = null;

  // Optional mic RMS meter for HUD ring + hands-free barge-in
  private micStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private micBins: Uint8Array<ArrayBuffer> | null = null;
  private micRafId: number | null = null;
  private consecutiveVoiceFrames = 0;

  private readonly callbacks: SpeechInputCallbacks;

  constructor(callbacks: SpeechInputCallbacks = {}) {
    this.callbacks = callbacks;
  }

  public isSupported(): boolean {
    return getRecognitionCtor() !== null;
  }

  public isListening(): boolean {
    return this.active && !this.pausedForSpeech;
  }

  public getLocale(): SttLocale {
    return this.currentLocale;
  }

  public setLocale(locale: SttLocale): void {
    this.currentLocale = locale;
    saveLastSttLocale(locale);
    this.consecutivePoorAttempts = 0;
    if (this.active && !this.pausedForSpeech) {
      this.restartRecognition();
    }
  }

  public setHandsFree(on: boolean): void {
    this.handsFree = on;
    if (on) {
      void this.startMicMeter();
    } else if (!this.active) {
      this.stopMicMeter();
    }
  }

  public isHandsFree(): boolean {
    return this.handsFree;
  }

  public async start(): Promise<boolean> {
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      this.callbacks.onError?.(mapSttError('unsupported'), 'unsupported');
      return false;
    }

    this.active = true;
    this.pausedForSpeech = false;
    this.callbacks.onStateChange?.(true);
    void this.startMicMeter();
    this.spawnRecognition(Ctor);
    return true;
  }

  public stop(): void {
    this.active = false;
    this.pausedForSpeech = false;
    if (typeof window !== 'undefined') {
      if (this.resumeTimerId !== null) window.clearTimeout(this.resumeTimerId);
      if (this.restartTimerId !== null) window.clearTimeout(this.restartTimerId);
    }
    this.resumeTimerId = null;
    this.restartTimerId = null;

    if (this.recognition) {
      try {
        this.recognition.onresult = null;
        this.recognition.onerror = null;
        this.recognition.onend = null;
        this.recognition.abort();
      } catch {
        // Ignore abort error
      }
      this.recognition = null;
    }
    if (!this.handsFree) {
      this.stopMicMeter();
    }
    this.callbacks.onStateChange?.(false);
  }

  /**
   * Echo guard: stops mic capture immediately while OPU starts speaking.
   */
  public pauseForSpeech(): void {
    this.pausedForSpeech = true;
    if (typeof window !== 'undefined' && this.resumeTimerId !== null) {
      window.clearTimeout(this.resumeTimerId);
      this.resumeTimerId = null;
    }
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // Ignore stop errors
      }
    }
    this.callbacks.onStateChange?.(false);
  }

  /**
   * Resumes listening after OPU finishes speaking (400ms echo guard delay).
   */
  public resumeAfterSpeech(delayMs = 400): void {
    if (!this.active) return;
    if (typeof window === 'undefined') return;
    if (this.resumeTimerId !== null) {
      window.clearTimeout(this.resumeTimerId);
    }
    this.resumeTimerId = window.setTimeout(() => {
      this.resumeTimerId = null;
      if (!this.active) return;
      this.pausedForSpeech = false;
      this.callbacks.onStateChange?.(true);
      this.restartRecognition();
    }, delayMs);
  }

  private restartRecognition(): void {
    const Ctor = getRecognitionCtor();
    if (!Ctor || !this.active || this.pausedForSpeech) return;
    if (this.recognition) {
      try {
        this.recognition.onend = null;
        this.recognition.abort();
      } catch {
        // Ignore
      }
      this.recognition = null;
    }
    this.spawnRecognition(Ctor);
  }

  private spawnRecognition(Ctor: SpeechRecognitionCtor): void {
    if (!this.active || this.pausedForSpeech) return;

    const rec = new Ctor();
    rec.lang = this.currentLocale;
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    let gotResultForTurn = false;

    rec.onresult = (ev) => {
      if (!this.active || this.pausedForSpeech) return;
      let interim = '';
      let finalTranscript = '';
      let minConfidence = 1;

      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        const alt = res[0];
        if (!alt) continue;
        if (res.isFinal) {
          finalTranscript += alt.transcript;
          if (typeof alt.confidence === 'number' && alt.confidence > 0) {
            minConfidence = Math.min(minConfidence, alt.confidence);
          }
        } else {
          interim += alt.transcript;
        }
      }

      if (interim.trim()) {
        this.callbacks.onInterim?.(interim.trim());
      }

      const cleanedFinal = finalTranscript.trim();
      if (cleanedFinal) {
        gotResultForTurn = true;
        if (minConfidence < 0.42) {
          this.consecutivePoorAttempts++;
          if (this.consecutivePoorAttempts >= 2) {
            this.flipLocale();
          }
        } else {
          this.consecutivePoorAttempts = 0;
          saveLastSttLocale(this.currentLocale);
        }
        this.callbacks.onInterim?.('');
        this.callbacks.onFinal?.(cleanedFinal, this.currentLocale);
      }
    };

    rec.onerror = (ev) => {
      if (ev.error === 'aborted') return;
      if (ev.error === 'no-speech') {
        this.consecutivePoorAttempts++;
        if (this.consecutivePoorAttempts >= 2) {
          this.flipLocale();
        }
        return;
      }
      this.callbacks.onError?.(mapSttError(ev.error), ev.error);
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed' || ev.error === 'audio-capture') {
        this.stop();
      }
    };

    rec.onend = () => {
      if (!this.active || this.pausedForSpeech) return;
      if (!gotResultForTurn) {
        this.consecutivePoorAttempts++;
        if (this.consecutivePoorAttempts >= 2) {
          this.flipLocale();
        }
      }
      if (typeof window !== 'undefined') {
        this.restartTimerId = window.setTimeout(() => {
          this.restartTimerId = null;
          if (this.active && !this.pausedForSpeech) {
            this.spawnRecognition(Ctor);
          }
        }, 180);
      }
    };

    this.recognition = rec;
    try {
      rec.start();
    } catch {
      // Ignore already-started errors
    }
  }

  private flipLocale(): void {
    this.consecutivePoorAttempts = 0;
    this.currentLocale = this.currentLocale === 'bn-BD' ? 'en-US' : 'bn-BD';
  }

  private async startMicMeter(): Promise<void> {
    if (this.micStream || typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return;
    }
    try {
      this.micStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.audioCtx = new Ctx();
      const src = this.audioCtx.createMediaStreamSource(this.micStream);
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 256;
      this.micBins = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      src.connect(this.analyser);

      const tick = () => {
        if (!this.analyser || !this.micBins) return;
        this.analyser.getByteFrequencyData(this.micBins);
        let sum = 0;
        for (let i = 0; i < this.micBins.length; i++) sum += this.micBins[i];
        const level = Math.min(1, sum / (this.micBins.length * 95));
        this.callbacks.onAudioLevel?.(level);

        if (this.handsFree && this.pausedForSpeech) {
          if (level > 0.24) {
            this.consecutiveVoiceFrames++;
            if (this.consecutiveVoiceFrames >= 10) {
              this.consecutiveVoiceFrames = 0;
              this.callbacks.onBargeInDetected?.();
            }
          } else {
            this.consecutiveVoiceFrames = Math.max(0, this.consecutiveVoiceFrames - 1);
          }
        } else {
          this.consecutiveVoiceFrames = 0;
        }

        this.micRafId = window.requestAnimationFrame(tick);
      };
      this.micRafId = window.requestAnimationFrame(tick);
    } catch {
      // Non-fatal if user declines mic or meter fails
    }
  }

  private stopMicMeter(): void {
    if (this.micRafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.micRafId);
      this.micRafId = null;
    }
    if (this.micStream) {
      for (const t of this.micStream.getTracks()) t.stop();
      this.micStream = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.analyser = null;
    this.micBins = null;
  }

  public destroy(): void {
    this.handsFree = false;
    this.stop();
    this.stopMicMeter();
  }
}
