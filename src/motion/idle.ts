import { BONE_DEFS, IDLE_MICRO_NOISE_DEG } from '../rig/constants';
import { stepScalarSpring } from './spring';
import type { BoneName } from '../types/rig';

export type IdleLifeEventName =
  | 'soft_sigh'
  | 'shoulder_roll'
  | 'hair_tuck'
  | 'stretch_micro';

export interface IdleOutput {
  hoverX: number;
  hoverY: number;
  hipShiftX: number;
  floorGlowScale: number;
  chestScaleY: number;
  chestCoreIntensity: number;
  bustOffsetX: number;
  bustOffsetY: number;
  eyeSaccadeX: number;
  eyeSaccadeY: number;
  lifeEventTriggered: IdleLifeEventName | null;
  angles: Partial<Record<BoneName, number>>;
}

/** Deterministic Mulberry32 PRNG for reproducible tests */
export function createSeededRng(seed = 1337): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth 1D value noise in [-1, 1] */
function noise1D(x: number, seedOffset: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  const hash = (n: number) => {
    const h = Math.sin(n * 127.1 + seedOffset * 311.7) * 43758.5453123;
    return (h - Math.floor(h)) * 2 - 1;
  };
  return hash(i) * (1 - u) + hash(i + 1) * u;
}

const FINGER_BONES_L: BoneName[] = [
  'thumb_L_1', 'index_L_1', 'middle_L_1', 'ring_L_1', 'little_L_1',
];
const FINGER_BONES_R: BoneName[] = [
  'thumb_R_1', 'index_R_1', 'middle_R_1', 'ring_R_1', 'little_R_1',
];

export class IdleController {
  private rng: () => number;
  private enabled = true;
  private fadeWeight = 1;
  private gestureAttenuation = 1;
  private timeSec = 0;
  private idleSinceGestureSec = 0;

  // Weight shift state
  private nextShiftTimer = 7.5;
  private shiftSide: 1 | -1 = 1;
  private shiftElapsed = 2.5;
  private shiftDuration = 2.5;
  private shiftFromX = 0;
  private shiftToX = 0;
  private currentHipShiftX = 0;
  private currentPelvisTilt = 0;

  // Eye saccade state
  private nextSaccadeTimer = 1.2;
  private saccadeTargetX = 0;
  private saccadeTargetY = 0;
  private saccadeX = 0;
  private saccadeY = 0;

  // Random life events state
  private nextLifeEventTimer = 18;
  private lastLifeEvent: IdleLifeEventName | null = null;
  private activeLifeEvent: IdleLifeEventName | null = null;
  private lifeEventTime = 0;
  private lifeEventDuration = 0;

  // Blink hook impulse
  private blinkDipDeg = 0;
  private blinkDipVel = 0;

  // Bust shade follow-spring (max ~1.5 px)
  private bustX = 0;
  private bustVx = 0;
  private bustY = 0;
  private bustVy = 0;
  private prevChestY = 1;

  public readonly output: IdleOutput = {
    hoverX: 0,
    hoverY: 0,
    hipShiftX: 0,
    floorGlowScale: 1,
    chestScaleY: 1,
    chestCoreIntensity: 0.92,
    bustOffsetX: 0,
    bustOffsetY: 0,
    eyeSaccadeX: 0,
    eyeSaccadeY: 0,
    lifeEventTriggered: null,
    angles: {},
  };

  constructor(seed = 2026) {
    this.rng = createSeededRng(seed);
  }

  public setSeed(seed: number): void {
    this.rng = createSeededRng(seed);
  }

  public setEnabled(on: boolean): void {
    this.enabled = on;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public onBlink(): void {
    this.blinkDipVel += 4.5;
  }

  public notifyActiveGesture(): void {
    this.idleSinceGestureSec = 0;
  }

  public step(
    dtSec: number,
    isGesturing: boolean,
    isTalking: boolean,
    lookAtOffsetX = 0,
    lookAtOffsetY = 0
  ): IdleOutput {
    this.timeSec += dtSec;
    this.output.lifeEventTriggered = null;

    if (isGesturing || isTalking) {
      this.idleSinceGestureSec = 0;
    } else {
      this.idleSinceGestureSec += dtSec;
    }

    // Smooth 0.5s enable/disable fade
    const targetFade = this.enabled ? 1 : 0;
    const fadeDelta = dtSec / 0.5;
    if (Math.abs(targetFade - this.fadeWeight) <= fadeDelta) {
      this.fadeWeight = targetFade;
    } else {
      this.fadeWeight += Math.sign(targetFade - this.fadeWeight) * fadeDelta;
    }

    // Gesture attenuation (softly dampens arm/spine idle while gesturing)
    const targetAtten = isGesturing ? 0.35 : 1.0;
    this.gestureAttenuation += (targetAtten - this.gestureAttenuation) * Math.min(1, dtSec * 5);

    const w = this.fadeWeight;
    const armW = w * this.gestureAttenuation;
    const t = this.timeSec;

    // 1. Breathing (0.22 Hz ~ 13.2 breaths/min)
    const breathWave = Math.sin(2 * Math.PI * 0.22 * t);
    const breath01 = (breathWave + 1) * 0.5;
    this.output.chestScaleY = 1 + 0.008 * breath01 * w;
    this.output.chestCoreIntensity = 0.85 + 0.15 * breath01;

    // Bust shade damped follow-spring (max 1.5 px)
    const chestDeltaY = (this.output.chestScaleY - this.prevChestY) * 260;
    this.prevChestY = this.output.chestScaleY;
    [this.bustY, this.bustVy] = stepScalarSpring(
      this.bustY,
      this.bustVy,
      Math.max(-1.5, Math.min(1.5, chestDeltaY * 1.4)),
      85,
      0.72,
      dtSec
    );
    [this.bustX, this.bustVx] = stepScalarSpring(
      this.bustX,
      this.bustVx,
      Math.max(-1.2, Math.min(1.2, this.currentPelvisTilt * 0.14)),
      85,
      0.72,
      dtSec
    );
    this.output.bustOffsetX = Math.max(-1.5, Math.min(1.5, this.bustX));
    this.output.bustOffsetY = Math.max(-1.5, Math.min(1.5, this.bustY));

    // 2. Hover (0.15 Hz, amplitude 8 px + 1 px X drift; glow ring inverse scale)
    const hoverSine = Math.sin(2 * Math.PI * 0.15 * t);
    this.output.hoverY = hoverSine * 8 * w;
    this.output.hoverX = Math.sin(2 * Math.PI * 0.08 * t + 0.7) * 1.0 * w;
    this.output.floorGlowScale = 1 - 0.04 * hoverSine * w;

    // 3. Weight Shift (slows by 30% when talking)
    const shiftRate = isTalking ? 0.7 : 1.0;
    this.nextShiftTimer -= dtSec * shiftRate;
    if (this.nextShiftTimer <= 0 && !isGesturing) {
      this.nextShiftTimer = 6 + this.rng() * 6; // 6-12s
      this.shiftSide = this.shiftSide === 1 ? -1 : 1;
      this.shiftFromX = this.currentHipShiftX;
      this.shiftToX = this.shiftSide * (6 + this.rng() * 4); // 6-10 px
      this.shiftElapsed = 0;
      this.shiftDuration = 2.5;
    }

    if (this.shiftElapsed < this.shiftDuration) {
      this.shiftElapsed = Math.min(this.shiftDuration, this.shiftElapsed + dtSec);
      const u = this.shiftElapsed / this.shiftDuration;
      const ease = -(Math.cos(Math.PI * u) - 1) / 2;
      this.currentHipShiftX = this.shiftFromX + (this.shiftToX - this.shiftFromX) * ease;
    }
    this.currentPelvisTilt = (this.currentHipShiftX / 10) * 4.0 * armW;
    this.output.hipShiftX = this.currentHipShiftX * armW;

    // 4. Head drift (+-2 deg slow 1D noise) & Blink dip
    const headNoiseX = noise1D(t * 0.28, 11) * 2.0;
    const headNoiseNeck = noise1D(t * 0.22 + 4.2, 23) * 1.2;
    [this.blinkDipDeg, this.blinkDipVel] = stepScalarSpring(
      this.blinkDipDeg,
      this.blinkDipVel,
      0,
      140,
      0.85,
      dtSec
    );

    // 5. Eye saccades every 0.8-3.5s (60% toward user center, 40% random 1-4 deg)
    this.nextSaccadeTimer -= dtSec;
    if (this.nextSaccadeTimer <= 0) {
      this.nextSaccadeTimer = 0.8 + this.rng() * 2.7;
      if (this.rng() < 0.6) {
        this.saccadeTargetX = (this.rng() - 0.5) * 0.08;
        this.saccadeTargetY = (this.rng() - 0.5) * 0.06;
      } else {
        this.saccadeTargetX = (this.rng() - 0.5) * 0.35;
        this.saccadeTargetY = (this.rng() - 0.5) * 0.25;
      }
    }
    this.saccadeX += (this.saccadeTargetX - this.saccadeX) * Math.min(1, dtSec * 16);
    this.saccadeY += (this.saccadeTargetY - this.saccadeY) * Math.min(1, dtSec * 16);
    this.output.eyeSaccadeX = this.saccadeX * w;
    this.output.eyeSaccadeY = this.saccadeY * w;

    // 6. Random Life Events every 15-40s (never repeat twice in a row)
    if (this.enabled && !isGesturing && !isTalking) {
      if (this.activeLifeEvent) {
        this.lifeEventTime += dtSec;
        if (this.lifeEventTime >= this.lifeEventDuration) {
          this.activeLifeEvent = null;
        }
      } else {
        this.nextLifeEventTimer -= dtSec;
        if (this.nextLifeEventTimer <= 0) {
          this.nextLifeEventTimer = 15 + this.rng() * 25;
          const candidates: IdleLifeEventName[] =
            this.idleSinceGestureSec > 20
              ? ['soft_sigh', 'shoulder_roll', 'hair_tuck', 'stretch_micro']
              : ['soft_sigh', 'shoulder_roll', 'stretch_micro'];
          const filtered = candidates.filter((c) => c !== this.lastLifeEvent);
          const pick = filtered[Math.floor(this.rng() * filtered.length)] ?? candidates[0];
          this.lastLifeEvent = pick;
          this.activeLifeEvent = pick;
          this.lifeEventTime = 0;
          this.lifeEventDuration = pick === 'hair_tuck' ? 1.2 : 1.6;
          this.output.lifeEventTriggered = pick;
        }
      }
    } else {
      this.activeLifeEvent = null;
    }

    // Compute life event overlay deltas
    let sighChest = 0;
    let rollClav = 0;
    let stretchArm = 0;
    let tuckShoulder = 0;
    let tuckElbow = 0;
    if (this.activeLifeEvent && this.lifeEventDuration > 0) {
      const p = Math.sin((this.lifeEventTime / this.lifeEventDuration) * Math.PI);
      if (this.activeLifeEvent === 'soft_sigh') {
        sighChest = -2.2 * p;
      } else if (this.activeLifeEvent === 'shoulder_roll') {
        rollClav = 6.5 * p;
      } else if (this.activeLifeEvent === 'stretch_micro') {
        stretchArm = -10 * p;
        sighChest = 2.5 * p;
      } else if (this.activeLifeEvent === 'hair_tuck') {
        tuckShoulder = -32 * p;
        tuckElbow = 96 * p;
      }
    }

    // 7. Write per-bone idle angles (including minimum ±0.4° organic micro-noise)
    const a = this.output.angles;
    a.pelvis = this.currentPelvisTilt;
    a.spine = (-this.currentPelvisTilt * 0.55 + breathWave * 1.0 + sighChest * 0.4) * armW;
    a.chest = (-this.currentPelvisTilt * 0.45 + sighChest * 0.6) * armW;
    a.clavicle_L = (breath01 * 1.5 + rollClav + noise1D(t * 0.35, 3) * IDLE_MICRO_NOISE_DEG) * w;
    a.clavicle_R = (breath01 * 1.5 + rollClav + noise1D(t * 0.35, 7) * IDLE_MICRO_NOISE_DEG) * w;

    a.neck = (headNoiseNeck + this.blinkDipDeg * 0.4 + lookAtOffsetX * 3) * w;
    a.head = (3.0 + headNoiseX + this.blinkDipDeg * 0.5 + lookAtOffsetY * 2) * w;

    // Arms with 0.3s lag from shoulder -> elbow -> wrist + ±1.5 deg sway
    const swayL0 = Math.sin(t * 0.9) * 1.5 + noise1D(t * 0.4, 31) * IDLE_MICRO_NOISE_DEG;
    const swayL1 = Math.sin((t - 0.3) * 0.9) * 1.5;
    const swayL2 = Math.sin((t - 0.6) * 0.9) * 1.8;

    const swayR0 = Math.sin(t * 0.9 + 0.5) * 1.5 + noise1D(t * 0.4, 41) * IDLE_MICRO_NOISE_DEG;
    const swayR1 = Math.sin((t - 0.3) * 0.9 + 0.5) * 1.5;
    const swayR2 = Math.sin((t - 0.6) * 0.9 + 0.5) * 1.8;

    a.upper_arm_L = (swayL0 + stretchArm + tuckShoulder) * armW;
    a.lower_arm_L = (Math.max(0, 2.0 + swayL1) + tuckElbow) * armW;
    a.hand_L = swayL2 * armW;

    a.upper_arm_R = (swayR0 + stretchArm) * armW;
    a.lower_arm_R = Math.max(0, 2.0 + swayR1) * armW;
    a.hand_R = swayR2 * armW;

    // Uncorrelated micro-curls on fingers (+-2 deg)
    for (let i = 0; i < FINGER_BONES_L.length; i++) {
      a[FINGER_BONES_L[i]] = (2.0 + noise1D(t * 0.55 + i * 1.9, 60 + i) * 2.0) * w;
      a[FINGER_BONES_R[i]] = (2.0 + noise1D(t * 0.55 + i * 2.3, 80 + i) * 2.0) * w;
    }

    // Counter-tilt thigh slightly during weight shift
    a.thigh_L = -this.currentPelvisTilt * 0.5;
    a.thigh_R = -this.currentPelvisTilt * 0.5;
    a.calf_L = 0;
    a.calf_R = 0;
    a.foot_L = 0;
    a.foot_R = 0;

    return this.output;
  }
}

export function getBoneGroupRestSign(bone: BoneName): number {
  return BONE_DEFS[bone]?.screenSign ?? 1;
}
