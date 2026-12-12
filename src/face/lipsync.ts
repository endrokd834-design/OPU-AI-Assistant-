import { stepScalarSpring } from '../motion/spring.ts';
import type { VisemeMouthShape } from './rig.ts';
import {
  VISEME_SHAPES,
  textToVisemeTimeline,
  type VisemeTimeline,
} from './visemes.ts';

export interface LipSyncSample {
  mouth: VisemeMouthShape;
  speechWeight: number;
  emphasisStrength: number;
}

export interface LipSyncSource {
  readonly mode: 'A' | 'B';
  startText(text: string, rate?: number, emphasisWords?: string[]): void;
  onBoundary(charIndex: number, audioElapsedSec?: number): void;
  onEnd(): void;
  attachAudioElement?(el: HTMLMediaElement | null): void;
  step(dtSec: number): LipSyncSample;
}

const ZERO_MOUTH: VisemeMouthShape = {
  mouthOpen: 0,
  mouthWidth: 0,
  pucker: 0,
  teethShow: 0,
  tongueShow: 0,
  lowerLipDrop: 0,
  lipPress: 0,
};

function writeVisemeShape(
  out: VisemeMouthShape,
  src: VisemeMouthShape,
  override?: Partial<VisemeMouthShape>
): void {
  out.mouthOpen = override?.mouthOpen ?? src.mouthOpen;
  out.mouthWidth = override?.mouthWidth ?? src.mouthWidth;
  out.pucker = override?.pucker ?? src.pucker;
  out.teethShow = override?.teethShow ?? src.teethShow;
  out.tongueShow = override?.tongueShow ?? src.tongueShow;
  out.lowerLipDrop = override?.lowerLipDrop ?? src.lowerLipDrop;
  out.lipPress = override?.lipPress ?? src.lipPress;
}

/**
 * Hybrid Lip-Sync Engine:
 * - Mode A (Text-Driven, default for SpeechSynthesis): builds viseme timeline, adds 4-7 Hz syllable amplitude envelope,
 *   resyncs via SpeechSynthesisUtterance boundary events with 60ms blend, adapts if boundary events are missing.
 * - Mode B (Audio-Driven, for future CloudTtsProvider <audio>/AudioBuffer): Web Audio AnalyserNode (fftSize 1024, 3 frequency bands).
 */
export class HybridLipSyncEngine implements LipSyncSource {
  private currentMode: 'A' | 'B' = 'A';
  private timeline: VisemeTimeline | null = null;
  private speaking = false;
  private elapsedSec = 0;
  private timeOffsetSec = 0;
  private targetTimeOffsetSec = 0;
  private boundaryReceivedCount = 0;
  private speechWeight = 0;
  private emphasisPulse = 0;
  private lastEmittedEmphasisEventIdx = -1;

  // Low-pass / critically damped smoothed mouth buffer (zero allocations in step)
  private readonly targetMouth: VisemeMouthShape = { ...ZERO_MOUTH };
  private readonly smoothedMouth: VisemeMouthShape = { ...ZERO_MOUTH };
  private readonly velMouth = new Float64Array(7);
  private readonly curVisemeShape: VisemeMouthShape = { ...ZERO_MOUTH };
  private readonly nextVisemeShape: VisemeMouthShape = { ...ZERO_MOUTH };

  // Mode B AudioContext & AnalyserNode (lazy initialized on user gesture)
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBins: Uint8Array<ArrayBuffer> | null = null;
  private connectedMediaEl: HTMLMediaElement | null = null;

  private readonly onEmphasisTrigger?: (strength: number) => void;

  public readonly sample: LipSyncSample = {
    mouth: this.smoothedMouth,
    speechWeight: 0,
    emphasisStrength: 0,
  };

  constructor(onEmphasisTrigger?: (strength: number) => void) {
    this.onEmphasisTrigger = onEmphasisTrigger;
  }

  public get mode(): 'A' | 'B' {
    return this.currentMode;
  }

  public setMode(mode: 'A' | 'B'): void {
    this.currentMode = mode;
  }

  public hasBoundarySupport(): boolean {
    return this.boundaryReceivedCount > 0;
  }

  public startText(text: string, rate = 1, emphasisWords: string[] = []): void {
    this.timeline = textToVisemeTimeline(text, rate, emphasisWords);
    this.speaking = true;
    this.elapsedSec = 0;
    this.timeOffsetSec = 0;
    this.targetTimeOffsetSec = 0;
    this.lastEmittedEmphasisEventIdx = -1;
  }

  /**
   * Re-syncs upcoming timeline cleanly when Web Speech fires 'boundary' (60ms smooth blend).
   */
  public onBoundary(charIndex: number, audioElapsedSec?: number): void {
    if (!this.timeline || !this.speaking) return;
    this.boundaryReceivedCount++;
    const events = this.timeline.events;
    for (let i = 0; i < events.length; i++) {
      if (events[i].charIndex >= charIndex) {
        const curClock = audioElapsedSec ?? this.elapsedSec;
        this.targetTimeOffsetSec = events[i].startSec - curClock;
        break;
      }
    }
  }

  public onEnd(): void {
    this.speaking = false;
    this.timeline = null;
  }

  public attachAudioElement(el: HTMLMediaElement | null): void {
    if (!el || this.connectedMediaEl === el) return;
    if (typeof window === 'undefined') return;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      if (!this.audioCtx) {
        this.audioCtx = new Ctx();
      }
      if (!this.analyser) {
        this.analyser = this.audioCtx.createAnalyser();
        this.analyser.fftSize = 1024;
        this.analyser.smoothingTimeConstant = 0.6;
        this.freqBins = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      }
      const source = this.audioCtx.createMediaElementSource(el);
      source.connect(this.analyser);
      this.analyser.connect(this.audioCtx.destination);
      this.connectedMediaEl = el;
      this.currentMode = 'B';
    } catch (err) {
      console.warn('[OPU LipSync Mode B] AudioContext attach failed:', err);
    }
  }

  public step(dtSec: number): LipSyncSample {
    if (dtSec <= 0) return this.sample;

    if (this.speaking) {
      this.elapsedSec += dtSec;
      this.speechWeight = Math.min(1, this.speechWeight + dtSec * 14);
      // 60ms resync blend
      const blendAlpha = Math.min(1, dtSec / 0.06);
      this.timeOffsetSec += (this.targetTimeOffsetSec - this.timeOffsetSec) * blendAlpha;
    } else {
      this.speechWeight = Math.max(0, this.speechWeight - dtSec * 8);
    }

    this.emphasisPulse = Math.max(0, this.emphasisPulse - dtSec * 3.5);

    // Zero out targets
    this.targetMouth.mouthOpen = 0;
    this.targetMouth.mouthWidth = 0;
    this.targetMouth.pucker = 0;
    this.targetMouth.teethShow = 0;
    this.targetMouth.tongueShow = 0;
    this.targetMouth.lowerLipDrop = 0;
    this.targetMouth.lipPress = 0;

    // Mode A: Text timeline + anticipatory co-articulation + 4-7 Hz syllable amplitude envelope
    if (this.speaking && this.timeline && this.timeline.events.length > 0) {
      const events = this.timeline.events;
      const clock = Math.max(0, this.elapsedSec + this.timeOffsetSec);

      let evIdx = events.length - 1;
      for (let i = 0; i < events.length; i++) {
        if (clock <= events[i].endSec) {
          evIdx = i;
          break;
        }
      }

      const ev = events[evIdx];
      const nextEv = evIdx + 1 < events.length ? events[evIdx + 1] : null;
      writeVisemeShape(this.curVisemeShape, VISEME_SHAPES[ev.viseme], ev.shapeOverride);

      // Trigger emphasis hook once per emphasized event
      if (ev.isEmphasis && evIdx !== this.lastEmittedEmphasisEventIdx) {
        this.lastEmittedEmphasisEventIdx = evIdx;
        this.emphasisPulse = 1;
        this.onEmphasisTrigger?.(0.85);
      }

      // Anticipatory co-articulation starting 40% before onset of next viseme
      const localProgress = Math.max(
        0,
        Math.min(1, (clock - ev.startSec) / Math.max(0.05, ev.durationSec))
      );
      let coArtic = 0;
      if (nextEv && localProgress > 0.6) {
        coArtic = (localProgress - 0.6) / 0.4;
        writeVisemeShape(
          this.nextVisemeShape,
          VISEME_SHAPES[nextEv.viseme],
          nextEv.shapeOverride
        );
      }

      // Synthetic syllable-rate amplitude pulse (5.5 Hz, stronger on vowels, silent on MBP/rest)
      const sylEnv =
        ev.viseme === 'rest' || ev.viseme === 'MBP'
          ? 1
          : 0.78 + 0.22 * Math.sin(clock * Math.PI * 2 * 5.5);

      const mix = (a: number, b: number) => a + (b - a) * coArtic;
      let mOpen = (nextEv ? mix(this.curVisemeShape.mouthOpen, this.nextVisemeShape.mouthOpen) : this.curVisemeShape.mouthOpen) * sylEnv;
      if (ev.isEmphasis) mOpen = Math.min(1, mOpen * 1.2);
      if (ev.viseme === 'MBP') mOpen = 0;

      // Early lip rounding before O / U
      let puckerVal = nextEv ? mix(this.curVisemeShape.pucker, this.nextVisemeShape.pucker) : this.curVisemeShape.pucker;
      if (nextEv && (nextEv.viseme === 'O' || nextEv.viseme === 'U') && localProgress > 0.45) {
        puckerVal = Math.max(puckerVal, VISEME_SHAPES[nextEv.viseme].pucker * 0.45);
      }

      this.targetMouth.mouthOpen = mOpen;
      this.targetMouth.mouthWidth = nextEv ? mix(this.curVisemeShape.mouthWidth, this.nextVisemeShape.mouthWidth) : this.curVisemeShape.mouthWidth;
      this.targetMouth.pucker = puckerVal;
      this.targetMouth.teethShow = nextEv ? mix(this.curVisemeShape.teethShow, this.nextVisemeShape.teethShow) : this.curVisemeShape.teethShow;
      this.targetMouth.tongueShow = nextEv ? mix(this.curVisemeShape.tongueShow, this.nextVisemeShape.tongueShow) : this.curVisemeShape.tongueShow;
      this.targetMouth.lowerLipDrop = nextEv ? mix(this.curVisemeShape.lowerLipDrop, this.nextVisemeShape.lowerLipDrop) : this.curVisemeShape.lowerLipDrop;
      this.targetMouth.lipPress = nextEv ? mix(this.curVisemeShape.lipPress, this.nextVisemeShape.lipPress) : this.curVisemeShape.lipPress;
    }

    // Mode B: Web Audio 3-band analyser modulation blended cleanly on top
    if (this.currentMode === 'B' && this.analyser && this.freqBins && this.audioCtx) {
      this.analyser.getByteFrequencyData(this.freqBins);
      const nyquist = this.audioCtx.sampleRate / 2;
      const binHz = nyquist / this.freqBins.length;
      const lowEnd = Math.max(1, Math.floor(500 / binHz));
      const midEnd = Math.max(lowEnd + 1, Math.floor(2000 / binHz));
      const highEnd = Math.min(this.freqBins.length, Math.floor(6000 / binHz));
      const lowStart = Math.max(1, Math.floor(100 / binHz));

      let lowSum = 0;
      let midSum = 0;
      let highSum = 0;
      for (let i = lowStart; i < lowEnd; i++) lowSum += this.freqBins[i];
      for (let i = lowEnd; i < midEnd; i++) midSum += this.freqBins[i];
      for (let i = midEnd; i < highEnd; i++) highSum += this.freqBins[i];

      const lowAvg = lowSum / Math.max(1, (lowEnd - lowStart) * 255);
      const midAvg = midSum / Math.max(1, (midEnd - lowEnd) * 255);
      const highAvg = highSum / Math.max(1, (highEnd - midEnd) * 255);
      const rms = (lowAvg + midAvg + highAvg) / 3;

      if (rms > 0.02) {
        this.speechWeight = Math.max(this.speechWeight, Math.min(1, rms * 3.5));
        const audioOpen = Math.min(1, lowAvg * 2.2);
        const audioWidth = (midAvg - lowAvg) * 1.4;
        const audioTeeth = Math.min(1, highAvg * 2.5);
        this.targetMouth.mouthOpen = this.targetMouth.mouthOpen * 0.4 + audioOpen * 0.6;
        this.targetMouth.mouthWidth = this.targetMouth.mouthWidth * 0.5 + audioWidth * 0.5;
        this.targetMouth.teethShow = Math.max(this.targetMouth.teethShow, audioTeeth);
      }
    }

    // Critically damped high-stiffness spring smoothing (prevents any flicker)
    const keys: Array<keyof VisemeMouthShape> = [
      'mouthOpen',
      'mouthWidth',
      'pucker',
      'teethShow',
      'tongueShow',
      'lowerLipDrop',
      'lipPress',
    ];
    for (let i = 0; i < 7; i++) {
      const k = keys[i];
      const [nx, nv] = stepScalarSpring(
        this.smoothedMouth[k],
        this.velMouth[i],
        this.targetMouth[k],
        420,
        1.0,
        dtSec
      );
      this.smoothedMouth[k] = nx;
      this.velMouth[i] = nv;
    }

    this.sample.speechWeight = this.speechWeight;
    this.sample.emphasisStrength = this.emphasisPulse;
    return this.sample;
  }
}
