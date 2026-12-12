import type { HybridLipSyncEngine } from '../face/lipsync.ts';
import type { EmotionName } from '../face/params.ts';
import type { CaptionManager } from './captions.ts';
import { splitIntoLangSegments, type OpuLang } from './langDetect.ts';
import { computeEmotionProsody, prepareSpokenText, splitSpeechChunks } from './textPrep.ts';
import { loadSpeechVoices, type SelectedVoices } from './voiceSelect.ts';

export interface SpeakOpts {
  lang?: OpuLang;
  emotion?: EmotionName;
  intensity?: number;
  speed?: number;
  emphasisWords?: string[];
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (reason: string) => void;
}

export interface SpeechHandle {
  readonly id: string;
  cancel: () => Promise<void>;
  finished: Promise<void>;
}

export interface TtsProvider {
  readonly mode: 'A' | 'B';
  speak(text: string, opts?: SpeakOpts): Promise<SpeechHandle>;
  cancel(): Promise<void>;
  unlock(): Promise<void>;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  getSelectedVoices(): SelectedVoices;
  isMissingBengaliNoticeNeeded(): boolean;
  isBoundarySupported(): boolean;
}

export const MISSING_BENGALI_INSTRUCTIONS =
  'Bengali voice is missing on this device. Install or enable "Speech Recognition & Synthesis from Google" with Bangla (Bangladesh) in Android Settings > System > Languages > Text-to-speech.';

interface PlaybackJob {
  id: string;
  cancelled: boolean;
  resolveFinished: () => void;
  finished: Promise<void>;
}

function emptyVoices(): SelectedVoices {
  return {
    bn: null,
    en: null,
    bnName: null,
    enName: null,
    hasBengaliVoice: false,
    allVoices: [],
  };
}

/**
 * Mode A TtsProvider using browser Web Speech Synthesis API with:
 * - Silent wake utterance unlock on first tap
 * - 10s Chrome Android watchdog resume()
 * - <180 char sentence/clause chunking with natural pauses
 * - Boundary-event lip-sync resync + duration rate adaptation
 * - Graceful missing-Bengali fallback with one-time English spoken tip + captions
 */
export class SpeechSynthesisProvider implements TtsProvider {
  public readonly mode = 'A' as const;
  private voices: SelectedVoices = emptyVoices();
  private voicesLoaded = false;
  private unlocked = false;
  private muted = false;
  private activeJob: PlaybackJob | null = null;
  private watchdogId: number | null = null;
  private pauseTimerId: number | null = null;
  private nextId = 1;
  private deviceRateCorrection = 1.0;
  private missingBnNoticeSpoken = false;
  private boundarySeen = false;

  private readonly lipSync: HybridLipSyncEngine | null;
  private readonly captions: CaptionManager | null;
  private readonly onAudioLevelCb?: (speaking: boolean) => void;

  constructor(deps?: {
    lipSync?: HybridLipSyncEngine;
    captions?: CaptionManager;
    onSpeakingStateChange?: (speaking: boolean) => void;
  }) {
    this.lipSync = deps?.lipSync ?? null;
    this.captions = deps?.captions ?? null;
    this.onAudioLevelCb = deps?.onSpeakingStateChange;
  }

  public async ensureVoices(): Promise<SelectedVoices> {
    if (!this.voicesLoaded) {
      this.voices = await loadSpeechVoices(2000);
      this.voicesLoaded = true;
      this.captions?.syncAutoDefault(this.voices.hasBengaliVoice);
      if (!this.voices.hasBengaliVoice) {
        this.captions?.showMissingVoiceNotice(MISSING_BENGALI_INSTRUCTIONS);
      }
    }
    return this.voices;
  }

  public getSelectedVoices(): SelectedVoices {
    return this.voices;
  }

  public isMissingBengaliNoticeNeeded(): boolean {
    return this.voicesLoaded && !this.voices.hasBengaliVoice;
  }

  public isBoundarySupported(): boolean {
    return this.boundarySeen || Boolean(this.lipSync?.hasBoundarySupport());
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      void this.cancel();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /**
   * Unlocks Web Speech Synthesis on mobile Chrome/Safari via a zero-volume silent utterance.
   */
  public async unlock(): Promise<void> {
    await this.ensureVoices();
    if (this.unlocked || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.unlocked = true;
      return;
    }

    try {
      const synth = window.speechSynthesis;
      const wake = new SpeechSynthesisUtterance(' ');
      wake.volume = 0;
      wake.rate = 1;
      wake.lang = this.voices.en?.lang ?? 'en-US';
      if (this.voices.en) wake.voice = this.voices.en;
      synth.speak(wake);
      this.unlocked = true;
    } catch {
      this.unlocked = true;
    }
  }

  private clearTimers(): void {
    if (typeof window === 'undefined') return;
    if (this.watchdogId !== null) {
      window.clearInterval(this.watchdogId);
      this.watchdogId = null;
    }
    if (this.pauseTimerId !== null) {
      window.clearTimeout(this.pauseTimerId);
      this.pauseTimerId = null;
    }
  }

  public async cancel(): Promise<void> {
    const job = this.activeJob;
    if (!job) {
      this.lipSync?.onEnd();
      this.onAudioLevelCb?.(false);
      return;
    }

    job.cancelled = true;
    this.clearTimers();

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      // Smooth 150ms micro-fade window before cutting engine cleanly
      await new Promise<void>((r) => window.setTimeout(r, 150));
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore synth cancel errors on restricted browsers
      }
    }

    this.lipSync?.onEnd();
    this.onAudioLevelCb?.(false);
    if (this.activeJob?.id === job.id) {
      this.activeJob = null;
    }
    job.resolveFinished();
  }

  public async speak(rawText: string, opts: SpeakOpts = {}): Promise<SpeechHandle> {
    await this.ensureVoices();
    await this.cancel();

    let resolveFinished!: () => void;
    const finished = new Promise<void>((res) => {
      resolveFinished = res;
    });

    const job: PlaybackJob = {
      id: `utt_${this.nextId++}`,
      cancelled: false,
      resolveFinished,
      finished,
    };
    this.activeJob = job;

    const handle: SpeechHandle = {
      id: job.id,
      finished,
      cancel: async () => {
        if (this.activeJob?.id === job.id) {
          await this.cancel();
        } else {
          job.cancelled = true;
          job.resolveFinished();
        }
      },
    };

    const trimmed = rawText.trim();
    if (!trimmed) {
      resolveFinished();
      this.activeJob = null;
      return handle;
    }

    const langSegments = splitIntoLangSegments(trimmed, opts.lang);
    const firstLang: OpuLang = langSegments[0]?.lang ?? opts.lang ?? 'en';
    this.captions?.setOpuCaption(trimmed, firstLang, 6500);

    // If muted, run mouth animation silently using estimated timeline so captions + face stay alive
    if (this.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.runSilentTimeline(trimmed, opts, job);
      return handle;
    }

    // Start speech pipeline asynchronously so caller receives SpeechHandle immediately
    void this.executeJob(trimmed, langSegments, opts, job);
    return handle;
  }

  private runSilentTimeline(rawText: string, opts: SpeakOpts, job: PlaybackJob): void {
    const emotion = opts.emotion ?? 'neutral';
    const prosody = computeEmotionProsody(emotion, opts.intensity ?? 0.7, opts.speed ?? 1);
    const cleaned = prepareSpokenText(rawText, opts.lang ?? 'en') || rawText;
    const estMs = Math.max(500, Math.min(9000, Math.round((cleaned.length / 13) * 1000 / prosody.rate)));

    opts.onStart?.();
    this.onAudioLevelCb?.(true);
    this.lipSync?.setMode('A');
    this.lipSync?.startText(cleaned, prosody.rate, opts.emphasisWords ?? []);

    if (typeof window !== 'undefined') {
      this.pauseTimerId = window.setTimeout(() => {
        if (job.cancelled) return;
        this.lipSync?.onEnd();
        this.onAudioLevelCb?.(false);
        if (this.activeJob?.id === job.id) this.activeJob = null;
        opts.onEnd?.();
        job.resolveFinished();
      }, estMs);
    } else {
      this.lipSync?.onEnd();
      this.onAudioLevelCb?.(false);
      if (this.activeJob?.id === job.id) this.activeJob = null;
      opts.onEnd?.();
      job.resolveFinished();
    }
  }

  private async executeJob(
    _rawText: string,
    langSegments: ReturnType<typeof splitIntoLangSegments>,
    opts: SpeakOpts,
    job: PlaybackJob
  ): Promise<void> {
    const synth = window.speechSynthesis;
    const emotion = opts.emotion ?? 'neutral';
    const intensity = opts.intensity ?? 0.75;
    const aiSpeed = opts.speed ?? 1.0;

    // 10s watchdog prevents Chrome long-speech silent pause bug
    this.watchdogId = window.setInterval(() => {
      if (job.cancelled) return;
      try {
        if (synth.speaking && synth.paused) {
          synth.resume();
        }
      } catch {
        // Ignore resume errors
      }
    }, 10_000);

    let notifiedStart = false;

    try {
      for (let s = 0; s < langSegments.length; s++) {
        if (job.cancelled) break;
        const seg = langSegments[s];

        if (seg.lang === 'bn' && !this.voices.hasBengaliVoice) {
          console.warn(
            `[OPU TTS] No Bengali voice available on device; skipping spoken audio for "${seg.text}" and displaying caption.`
          );
          this.captions?.syncAutoDefault(false);
          this.captions?.showMissingVoiceNotice(MISSING_BENGALI_INSTRUCTIONS);

          if (!this.missingBnNoticeSpoken && this.voices.en) {
            this.missingBnNoticeSpoken = true;
            await this.speakSingleChunk(
              'Bengali voice is not installed on this device yet. Showing Bangla captions for you. Check Android text to speech settings to enable Bangla voice.',
              'en',
              'empathy',
              0.7,
              1.0,
              150,
              opts.emphasisWords ?? [],
              job,
              () => {
                if (!notifiedStart) {
                  notifiedStart = true;
                  opts.onStart?.();
                  this.onAudioLevelCb?.(true);
                }
              }
            );
          } else {
            // Animate silent lip-sync briefly while caption shows
            await new Promise<void>((res) => {
              const estMs = Math.max(700, Math.min(4500, seg.text.length * 65));
              this.lipSync?.startText(seg.text, 1, opts.emphasisWords ?? []);
              if (!notifiedStart) {
                notifiedStart = true;
                opts.onStart?.();
                this.onAudioLevelCb?.(true);
              }
              this.pauseTimerId = window.setTimeout(res, estMs);
            });
          }
          continue;
        }

        const prepared = prepareSpokenText(seg.text, seg.lang);
        if (!prepared) continue;
        const chunks = splitSpeechChunks(prepared, 176);

        for (let c = 0; c < chunks.length; c++) {
          if (job.cancelled) break;
          const chunk = chunks[c];
          const isLastChunkInSeg = c === chunks.length - 1;
          const pauseMs = isLastChunkInSeg ? seg.pauseAfterMs : chunk.pauseAfterMs;

          await this.speakSingleChunk(
            chunk.text,
            seg.lang,
            emotion,
            intensity,
            aiSpeed,
            pauseMs,
            opts.emphasisWords ?? [],
            job,
            () => {
              if (!notifiedStart) {
                notifiedStart = true;
                opts.onStart?.();
                this.onAudioLevelCb?.(true);
              }
            }
          );
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Speech playback error';
      opts.onError?.(msg);
    } finally {
      this.clearTimers();
      this.lipSync?.onEnd();
      this.onAudioLevelCb?.(false);
      if (this.activeJob?.id === job.id) {
        this.activeJob = null;
      }
      if (!job.cancelled) {
        opts.onEnd?.();
      }
      job.resolveFinished();
    }
  }

  private speakSingleChunk(
    text: string,
    lang: OpuLang,
    emotion: EmotionName,
    intensity: number,
    aiSpeed: number,
    pauseAfterMs: number,
    emphasisWords: string[],
    job: PlaybackJob,
    onChunkStarted: () => void
  ): Promise<void> {
    if (job.cancelled) return Promise.resolve();

    const jitter = (Math.random() - 0.5) * 0.06; // +-3% natural variance
    const prosody = computeEmotionProsody(emotion, intensity, aiSpeed, jitter);
    const chosenVoice = lang === 'bn' ? this.voices.bn : this.voices.en;

    return new Promise<void>((resolve) => {
      const synth = window.speechSynthesis;
      const utt = new SpeechSynthesisUtterance(text);
      if (chosenVoice) {
        utt.voice = chosenVoice;
        utt.lang = chosenVoice.lang;
      } else {
        utt.lang = lang === 'bn' ? 'bn-BD' : 'en-US';
      }

      utt.rate = prosody.rate;
      utt.pitch = prosody.pitch;
      utt.volume = 1;

      const lipRate = prosody.rate * this.deviceRateCorrection;
      const startedAt = performance.now();
      let settled = false;

      const finishChunk = () => {
        if (settled) return;
        settled = true;
        this.lipSync?.onEnd();
        if (job.cancelled || pauseAfterMs <= 0) {
          resolve();
          return;
        }
        this.pauseTimerId = window.setTimeout(resolve, pauseAfterMs);
      };

      utt.onstart = () => {
        if (job.cancelled) return;
        onChunkStarted();
        this.lipSync?.setMode('A');
        this.lipSync?.startText(text, lipRate, emphasisWords);
      };

      utt.onboundary = (ev) => {
        if (job.cancelled) return;
        this.boundarySeen = true;
        const elapsed =
          typeof ev.elapsedTime === 'number' && Number.isFinite(ev.elapsedTime) && ev.elapsedTime > 0
            ? ev.elapsedTime > 100
              ? ev.elapsedTime / 1000
              : ev.elapsedTime
            : undefined;
        this.lipSync?.onBoundary(ev.charIndex, elapsed);
      };

      utt.onend = () => {
        const actualSec = Math.max(0.2, (performance.now() - startedAt) / 1000);
        const estSec = Math.max(0.2, text.length / (13 * Math.max(0.5, lipRate)));
        if (text.length > 18) {
          const ratio = Math.max(0.75, Math.min(1.35, estSec / actualSec));
          this.deviceRateCorrection = this.deviceRateCorrection * 0.75 + ratio * 0.25;
        }
        finishChunk();
      };

      utt.onerror = () => {
        finishChunk();
      };

      // Safety timeout in case mobile Chrome drops onend silently
      const maxWaitMs = Math.max(5000, Math.min(25_000, text.length * 220));
      const fallbackId = window.setTimeout(() => {
        finishChunk();
      }, maxWaitMs);

      const originalResolve = finishChunk;
      utt.onend = () => {
        window.clearTimeout(fallbackId);
        const actualSec = Math.max(0.2, (performance.now() - startedAt) / 1000);
        const estSec = Math.max(0.2, text.length / (13 * Math.max(0.5, lipRate)));
        if (text.length > 18) {
          const ratio = Math.max(0.75, Math.min(1.35, estSec / actualSec));
          this.deviceRateCorrection = this.deviceRateCorrection * 0.75 + ratio * 0.25;
        }
        originalResolve();
      };
      utt.onerror = () => {
        window.clearTimeout(fallbackId);
        originalResolve();
      };

      synth.speak(utt);
    });
  }
}

/**
 * Mode B Hook Provider for future Neural/Cloud TTS backends (Google Cloud TTS / ElevenLabs / Edge TTS).
 * Streams audio into an HTMLAudioElement and connects directly to HybridLipSyncEngine Mode B
 * Web Audio AnalyserNode for sample-accurate FFT lip sync.
 */
export class CloudTtsProvider implements TtsProvider {
  public readonly mode = 'B' as const;
  private muted = false;
  private activeAudio: HTMLAudioElement | null = null;
  private activeUrl: string | null = null;
  private readonly endpointUrl: string;
  private readonly lipSync: HybridLipSyncEngine;
  private readonly captions: CaptionManager | null;

  constructor(options: {
    endpointUrl: string;
    lipSync: HybridLipSyncEngine;
    captions?: CaptionManager;
  }) {
    this.endpointUrl = options.endpointUrl;
    this.lipSync = options.lipSync;
    this.captions = options.captions ?? null;
  }

  public getSelectedVoices(): SelectedVoices {
    return emptyVoices();
  }

  public isMissingBengaliNoticeNeeded(): boolean {
    return false;
  }

  public isBoundarySupported(): boolean {
    return true;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.activeAudio) {
      this.activeAudio.muted = muted;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public async unlock(): Promise<void> {
    if (!this.activeAudio && typeof Audio !== 'undefined') {
      this.activeAudio = new Audio();
      this.activeAudio.crossOrigin = 'anonymous';
      this.lipSync.attachAudioElement(this.activeAudio);
    }
  }

  public async cancel(): Promise<void> {
    if (this.activeAudio) {
      this.activeAudio.pause();
      this.activeAudio.currentTime = 0;
    }
    if (this.activeUrl) {
      URL.revokeObjectURL(this.activeUrl);
      this.activeUrl = null;
    }
    this.lipSync.onEnd();
  }

  public async speak(text: string, opts: SpeakOpts = {}): Promise<SpeechHandle> {
    await this.unlock();
    await this.cancel();
    const lang = opts.lang ?? 'en';
    this.captions?.setOpuCaption(text, lang, 6500);

    let resolveFinished!: () => void;
    const finished = new Promise<void>((res) => {
      resolveFinished = res;
    });

    const audio = this.activeAudio;
    const handle: SpeechHandle = {
      id: `cloud_${Date.now()}`,
      finished,
      cancel: async () => {
        await this.cancel();
        resolveFinished();
      },
    };

    try {
      const resp = await fetch(this.endpointUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          lang,
          emotion: opts.emotion ?? 'neutral',
          speed: opts.speed ?? 1,
        }),
      });
      if (!resp.ok || !audio) {
        throw new Error(`Cloud TTS endpoint error (${resp.status})`);
      }

      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      this.activeUrl = url;
      audio.src = url;
      audio.muted = this.muted;

      audio.onended = () => {
        this.lipSync.onEnd();
        opts.onEnd?.();
        resolveFinished();
      };
      audio.onerror = () => {
        this.lipSync.onEnd();
        opts.onError?.('Audio playback failed');
        resolveFinished();
      };

      opts.onStart?.();
      this.lipSync.setMode('B');
      this.lipSync.startText(text, opts.speed ?? 1, opts.emphasisWords ?? []);
      await audio.play();
    } catch (err) {
      this.lipSync.onEnd();
      opts.onError?.(err instanceof Error ? err.message : 'Cloud TTS unavailable');
      resolveFinished();
    }

    return handle;
  }
}
