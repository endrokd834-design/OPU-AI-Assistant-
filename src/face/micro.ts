import { createSeededRng } from '../motion/idle.ts';

export type MicroExpressionName =
  | 'eyebrow_flash'
  | 'quick_smile'
  | 'lip_bite'
  | 'small_sigh'
  | 'nose_wrinkle'
  | 'cheek_twitch'
  | 'eyebrow_dip';

export const ALL_MICRO_EXPRESSIONS: MicroExpressionName[] = [
  'eyebrow_flash',
  'quick_smile',
  'lip_bite',
  'small_sigh',
  'nose_wrinkle',
  'cheek_twitch',
  'eyebrow_dip',
];

const MICRO_DURATIONS: Record<MicroExpressionName, number> = {
  eyebrow_flash: 0.3,
  quick_smile: 0.6,
  lip_bite: 0.8,
  small_sigh: 1.4,
  nose_wrinkle: 0.45,
  cheek_twitch: 0.35,
  eyebrow_dip: 0.55,
};

/** Fast 1D deterministic smooth noise (value/cosine noise) avoiding allocations */
function smoothNoise1D(x: number, seedOffset: number): number {
  const xi = Math.floor(x + seedOffset);
  const xf = x + seedOffset - xi;
  const u = xf * xf * (3 - 2 * xf);
  const h0 = Math.sin(xi * 127.1 + 311.7) * 43758.5453;
  const h1 = Math.sin((xi + 1) * 127.1 + 311.7) * 43758.5453;
  const n0 = (h0 - Math.floor(h0)) * 2 - 1;
  const n1 = (h1 - Math.floor(h1)) * 2 - 1;
  return n0 + (n1 - n0) * u;
}

export interface MicroFrameOutput {
  browRaiseLDelta: number;
  browRaiseRDelta: number;
  browInnerDelta: number;
  cornerUpLDelta: number;
  cornerUpRDelta: number;
  lidOpenLDelta: number;
  lidOpenRDelta: number;
  mouthOpenDelta: number;
  lipBiteDelta: number;
  noseScrunchDelta: number;
  cheekRaiseLDelta: number;
  /** Non-zero chest sigh drop requested for body on small_sigh */
  triggerSighOnBody: boolean;
}

export class MicroExpressionController {
  private readonly rng: () => number;
  private timeSec = 0;
  private autoAsymmetry = true;

  // Constant tiny session asymmetry
  private readonly sessionBrowBiasL: number;
  private readonly sessionCornerBiasR: number;

  // Scheduler state
  private nextScheduledTimer = 14;
  private lastTriggered: MicroExpressionName | null = null;
  private activeName: MicroExpressionName | null = null;
  private activeElapsed = 0;
  private activeDuration = 0;
  private pendingBodySigh = false;

  public readonly output: MicroFrameOutput = {
    browRaiseLDelta: 0,
    browRaiseRDelta: 0,
    browInnerDelta: 0,
    cornerUpLDelta: 0,
    cornerUpRDelta: 0,
    lidOpenLDelta: 0,
    lidOpenRDelta: 0,
    mouthOpenDelta: 0,
    lipBiteDelta: 0,
    noseScrunchDelta: 0,
    cheekRaiseLDelta: 0,
    triggerSighOnBody: false,
  };

  constructor(seed = 2026) {
    this.rng = createSeededRng(seed + 421);
    this.sessionBrowBiasL = 0.015 + this.rng() * 0.025;
    this.sessionCornerBiasR = (this.rng() - 0.5) * 0.025;
    this.nextScheduledTimer = 10 + this.rng() * 12;
  }

  public setAutoAsymmetry(on: boolean): void {
    this.autoAsymmetry = on;
  }

  public isAutoAsymmetryEnabled(): boolean {
    return this.autoAsymmetry;
  }

  public trigger(name: MicroExpressionName): void {
    this.activeName = name;
    this.activeElapsed = 0;
    this.activeDuration = MICRO_DURATIONS[name];
    this.lastTriggered = name;
    this.pendingBodySigh = name === 'small_sigh';
  }

  public step(
    dtSec: number,
    isListening: boolean,
    isIdle: boolean,
    emotionIntensity: number
  ): void {
    if (dtSec <= 0) return;
    this.timeSec += dtSec;

    const out = this.output;
    out.browRaiseLDelta = 0;
    out.browRaiseRDelta = 0;
    out.browInnerDelta = 0;
    out.cornerUpLDelta = 0;
    out.cornerUpRDelta = 0;
    out.lidOpenLDelta = 0;
    out.lidOpenRDelta = 0;
    out.mouthOpenDelta = 0;
    out.lipBiteDelta = 0;
    out.noseScrunchDelta = 0;
    out.cheekRaiseLDelta = 0;
    out.triggerSighOnBody = false;

    if (this.pendingBodySigh) {
      this.pendingBodySigh = false;
      out.triggerSighOnBody = true;
    }

    // 1. Slow organic anti-robot micro-asymmetry (0.05-0.2 Hz)
    if (this.autoAsymmetry) {
      const browN = smoothNoise1D(this.timeSec * 0.12, 11);
      const browRN = smoothNoise1D(this.timeSec * 0.09, 37);
      const cornerLN = smoothNoise1D(this.timeSec * 0.08, 73);
      const cornerRN = smoothNoise1D(this.timeSec * 0.14, 109);
      const lidLN = smoothNoise1D(this.timeSec * 0.17, 151);
      const lidRN = smoothNoise1D(this.timeSec * 0.15, 199);

      out.browRaiseLDelta += browN * 0.04 + this.sessionBrowBiasL;
      out.browRaiseRDelta += browRN * 0.04;
      out.cornerUpLDelta += cornerLN * 0.03;
      out.cornerUpRDelta += cornerRN * 0.03 + this.sessionCornerBiasR;
      out.lidOpenLDelta += lidLN * 0.02;
      out.lidOpenRDelta += lidRN * 0.02;
    }

    // 2. Micro-expression scheduler (suppressed when strong emotion > 0.8)
    if (!this.activeName && emotionIntensity <= 0.8 && (isListening || isIdle)) {
      this.nextScheduledTimer -= dtSec;
      if (this.nextScheduledTimer <= 0) {
        const minGap = isListening ? 3 : 12;
        const maxGap = isListening ? 7 : 30;
        this.nextScheduledTimer = minGap + this.rng() * (maxGap - minGap);

        // Pick a non-repeating micro-expression appropriate to state
        let pickIdx = Math.floor(this.rng() * ALL_MICRO_EXPRESSIONS.length);
        let candidate = ALL_MICRO_EXPRESSIONS[pickIdx];
        if (candidate === this.lastTriggered) {
          pickIdx = (pickIdx + 1) % ALL_MICRO_EXPRESSIONS.length;
          candidate = ALL_MICRO_EXPRESSIONS[pickIdx];
        }
        this.trigger(candidate);
      }
    }

    // 3. Evaluate active micro-expression envelope
    if (this.activeName) {
      this.activeElapsed += dtSec;
      if (this.activeElapsed >= this.activeDuration) {
        this.activeName = null;
      } else {
        const u = this.activeElapsed / this.activeDuration;
        // Smooth bell curve sin(pi * u)
        const env = Math.sin(Math.PI * u);

        switch (this.activeName) {
          case 'eyebrow_flash':
            out.browRaiseLDelta += 0.5 * env;
            out.browRaiseRDelta += 0.5 * env;
            break;
          case 'quick_smile':
            out.cornerUpLDelta += 0.4 * env;
            out.cornerUpRDelta += 0.42 * env;
            out.cheekRaiseLDelta += 0.25 * env;
            break;
          case 'lip_bite':
            out.lipBiteDelta += 0.65 * env;
            break;
          case 'small_sigh':
            out.mouthOpenDelta += 0.18 * env;
            out.lidOpenLDelta -= 0.14 * env;
            out.lidOpenRDelta -= 0.14 * env;
            break;
          case 'nose_wrinkle':
            out.noseScrunchDelta += 0.42 * env;
            out.browInnerDelta += 0.15 * env;
            break;
          case 'cheek_twitch':
            out.cheekRaiseLDelta += 0.35 * env;
            out.cornerUpLDelta += 0.18 * env;
            break;
          case 'eyebrow_dip':
            out.browRaiseLDelta -= 0.28 * env;
            out.browRaiseRDelta -= 0.28 * env;
            out.browInnerDelta += 0.22 * env;
            break;
        }
      }
    }
  }
}
