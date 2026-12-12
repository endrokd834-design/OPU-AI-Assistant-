import {
  ALL_FACE_PARAMS,
  FACE_PARAM_DEFS,
  type EmotionName,
  type FaceParamName,
  type GazeMode,
} from './params.ts';
import type { GestureName } from '../types/rig.ts';

export interface EmotionBodyHint {
  gesture?: GestureName;
  gaze: GazeMode;
  headRoll: number;
  speedMultiplier?: number;
  specialEye?: 'wink_L' | 'wink_R' | 'eyeRoll' | 'quick_glance' | 'tear_up';
  trembleHz?: number;
  jawOscHz?: number;
  freezeIdleSec?: number;
  suppressBlink?: boolean;
  triggerYawn?: boolean;
  /** Scales hologram sparkle tint intensity (e.g., love -> pink, sad -> blue) */
  tintTone?: 'neutral' | 'warmPink' | 'coolBlue' | 'warmMagenta';
}

export interface EmotionPreset {
  name: EmotionName;
  params: Partial<Record<FaceParamName, number>>;
  bodyHint: EmotionBodyHint;
}

export const ALL_EMOTION_NAMES: EmotionName[] = [
  'neutral',
  'happy',
  'big_smile',
  'laughing',
  'giggle',
  'sad',
  'crying_soft',
  'angry',
  'annoyed',
  'surprised',
  'shocked',
  'worried',
  'scared',
  'thinking',
  'confused',
  'curious',
  'shy',
  'embarrassed',
  'sleepy',
  'tired',
  'proud',
  'smug',
  'love',
  'empathy',
  'wink',
  'tease',
  'bored',
  'excited',
];

export const EMOTION_PRESETS: Record<EmotionName, EmotionPreset> = {
  neutral: {
    name: 'neutral',
    params: { cornerUp_L: 0.25, cornerUp_R: 0.25, blush: 0.25 },
    bodyHint: { gaze: 'user', headRoll: 0, tintTone: 'neutral' },
  },
  happy: {
    name: 'happy',
    params: {
      cornerUp_L: 0.7,
      cornerUp_R: 0.7,
      cheekRaise: 0.5,
      lowerLidRaise_L: 0.3,
      lowerLidRaise_R: 0.3,
      browRaise_L: 0.15,
      browRaise_R: 0.15,
      teethShow: 0.2,
    },
    bodyHint: { gesture: 'hello_nod', gaze: 'user', headRoll: 2, tintTone: 'neutral' },
  },
  big_smile: {
    name: 'big_smile',
    params: {
      cornerUp_L: 1,
      cornerUp_R: 1,
      mouthWidth: 0.5,
      teethShow: 0.7,
      cheekRaise: 0.8,
      lowerLidRaise_L: 0.5,
      lowerLidRaise_R: 0.5,
      browRaise_L: 0.2,
      browRaise_R: 0.2,
    },
    bodyHint: { gesture: 'open_arms_welcome', gaze: 'user', headRoll: 2, tintTone: 'warmPink' },
  },
  laughing: {
    name: 'laughing',
    params: {
      mouthOpen: 0.6,
      cornerUp_L: 1,
      cornerUp_R: 1,
      teethShow: 0.9,
      tongueShow: 0.3,
      cheekRaise: 1,
      lidOpen_L: 0.55,
      lidOpen_R: 0.55,
      lowerLidRaise_L: 0.7,
      lowerLidRaise_R: 0.7,
      browRaise_L: 0.3,
      browRaise_R: 0.3,
      jawDrop: 0.45,
    },
    bodyHint: { gesture: 'lean_back_laugh', gaze: 'user', headRoll: -3, jawOscHz: 6.2 },
  },
  giggle: {
    name: 'giggle',
    params: {
      mouthOpen: 0.25,
      cornerUp_L: 0.8,
      cornerUp_R: 0.8,
      teethShow: 0.45,
      cheekRaise: 0.7,
      lowerLidRaise_L: 0.45,
      lowerLidRaise_R: 0.45,
      blush: 0.45,
      browRaise_L: 0.2,
      browRaise_R: 0.2,
    },
    bodyHint: { gesture: 'shy_hands', gaze: 'user', headRoll: 5, jawOscHz: 5.5, tintTone: 'warmPink' },
  },
  sad: {
    name: 'sad',
    params: {
      browInner_L: 0.8,
      browInner_R: 0.8,
      browAngle_L: 0.3,
      browAngle_R: 0.3,
      cornerUp_L: -0.5,
      cornerUp_R: -0.5,
      lidOpen_L: 0.8,
      lidOpen_R: 0.8,
      lowerLipDrop: 0.15,
      lookY: -0.3,
      headPitch: 0.15,
    },
    bodyHint: { gaze: 'down', headRoll: -3, speedMultiplier: 0.85, tintTone: 'coolBlue' },
  },
  crying_soft: {
    name: 'crying_soft',
    params: {
      browInner_L: 0.9,
      browInner_R: 0.9,
      browAngle_L: 0.35,
      browAngle_R: 0.35,
      cornerUp_L: -0.7,
      cornerUp_R: -0.7,
      lidOpen_L: 0.7,
      lidOpen_R: 0.7,
      lowerLidRaise_L: 0.5,
      lowerLidRaise_R: 0.5,
      lowerLipDrop: 0.3,
      lookY: -0.35,
      headPitch: 0.18,
    },
    bodyHint: {
      gaze: 'down',
      headRoll: -5,
      specialEye: 'tear_up',
      trembleHz: 6,
      speedMultiplier: 0.8,
      tintTone: 'coolBlue',
    },
  },
  angry: {
    name: 'angry',
    params: {
      browAngle_L: -0.8,
      browAngle_R: -0.8,
      browRaise_L: -0.4,
      browRaise_R: -0.4,
      lidOpen_L: 0.75,
      lidOpen_R: 0.75,
      lowerLidRaise_L: 0.4,
      lowerLidRaise_R: 0.4,
      cornerUp_L: -0.4,
      cornerUp_R: -0.4,
      lipPress: 0.6,
      noseScrunch: 0.3,
      pupilSize: 0.8,
    },
    bodyHint: { gesture: 'hands_on_hips', gaze: 'user', headRoll: -2, tintTone: 'warmMagenta' },
  },
  annoyed: {
    name: 'annoyed',
    params: {
      browAngle_L: -0.4,
      browAngle_R: -0.4,
      browRaise_L: 0.3,
      browRaise_R: -0.1,
      cornerUp_L: -0.15,
      cornerUp_R: -0.28,
      lidOpen_L: 0.8,
      lidOpen_R: 0.76,
      mouthWidth: -0.15,
    },
    bodyHint: { gesture: 'cross_arms', gaze: 'away', headRoll: 3, specialEye: 'eyeRoll', tintTone: 'warmMagenta' },
  },
  surprised: {
    name: 'surprised',
    params: {
      browRaise_L: 0.8,
      browRaise_R: 0.8,
      lidOpen_L: 1.0,
      lidOpen_R: 1.0,
      upperLidCurve: 0.35,
      mouthOpen: 0.4,
      mouthWidth: -0.2,
      pupilSize: 1.2,
      headPitch: -0.1,
    },
    bodyHint: { gaze: 'user', headRoll: 0, speedMultiplier: 1.25 },
  },
  shocked: {
    name: 'shocked',
    params: {
      browRaise_L: 1.0,
      browRaise_R: 1.0,
      lidOpen_L: 1.0,
      lidOpen_R: 1.0,
      upperLidCurve: 0.5,
      mouthOpen: 0.7,
      jawDrop: 0.6,
      mouthWidth: -0.25,
      pupilSize: 1.3,
      headPitch: -0.16,
    },
    bodyHint: { gaze: 'user', headRoll: -2, freezeIdleSec: 0.6, speedMultiplier: 1.35 },
  },
  worried: {
    name: 'worried',
    params: {
      browInner_L: 0.7,
      browInner_R: 0.7,
      browAngle_L: 0.2,
      browAngle_R: 0.2,
      cornerUp_L: -0.2,
      cornerUp_R: -0.2,
      lipPress: 0.2,
      lidOpen_L: 0.95,
      lidOpen_R: 0.95,
      headRoll: 4,
    },
    bodyHint: { gesture: 'tilt_head_curious', gaze: 'user', headRoll: 4, tintTone: 'coolBlue' },
  },
  scared: {
    name: 'scared',
    params: {
      browInner_L: 0.6,
      browInner_R: 0.6,
      browRaise_L: 0.6,
      browRaise_R: 0.6,
      lidOpen_L: 1.0,
      lidOpen_R: 1.0,
      mouthOpen: 0.25,
      mouthWidth: 0.2,
      pupilSize: 1.1,
    },
    bodyHint: { gesture: 'shy_hands', gaze: 'user', headRoll: -4, speedMultiplier: 1.2 },
  },
  thinking: {
    name: 'thinking',
    params: {
      lookX: -0.5,
      lookY: 0.4,
      browRaise_L: 0.4,
      browRaise_R: -0.05,
      cornerUp_L: 0.2,
      cornerUp_R: 0.05,
      lipPress: 0.3,
      headRoll: 4,
    },
    bodyHint: { gesture: 'think_chin', gaze: 'thinking', headRoll: 4 },
  },
  confused: {
    name: 'confused',
    params: {
      browAngle_L: 0.35,
      browAngle_R: -0.35,
      browRaise_L: 0.35,
      browRaise_R: -0.15,
      cornerUp_L: -0.1,
      cornerUp_R: -0.1,
      mouthOpen: 0.1,
      lidOpen_L: 0.96,
      lidOpen_R: 0.82,
      lowerLidRaise_R: 0.2,
      headRoll: 8,
    },
    bodyHint: { gesture: 'tilt_head_curious', gaze: 'user', headRoll: 8 },
  },
  curious: {
    name: 'curious',
    params: {
      browRaise_L: 0.4,
      browRaise_R: 0.4,
      lidOpen_L: 1.0,
      lidOpen_R: 1.0,
      headRoll: 6,
      pupilSize: 1.1,
      cornerUp_L: 0.3,
      cornerUp_R: 0.3,
    },
    bodyHint: { gesture: 'lean_in', gaze: 'user', headRoll: 6 },
  },
  shy: {
    name: 'shy',
    params: {
      blush: 0.9,
      lookX: 0.38,
      lookY: -0.32,
      cornerUp_L: 0.4,
      cornerUp_R: 0.4,
      browInner_L: 0.3,
      browInner_R: 0.3,
      headPitch: 0.15,
      headRoll: 5,
    },
    bodyHint: { gesture: 'shy_hands', gaze: 'down', headRoll: 5, tintTone: 'warmPink' },
  },
  embarrassed: {
    name: 'embarrassed',
    params: {
      blush: 1.0,
      cornerUp_L: 0.5,
      cornerUp_R: 0.15,
      lidOpen_L: 0.85,
      lidOpen_R: 0.85,
      browInner_L: 0.35,
      browInner_R: 0.35,
      lookX: -0.45,
      lookY: -0.15,
      headRoll: -4,
    },
    bodyHint: {
      gesture: 'hair_tuck',
      gaze: 'away',
      headRoll: -4,
      specialEye: 'quick_glance',
      tintTone: 'warmPink',
    },
  },
  sleepy: {
    name: 'sleepy',
    params: {
      lidOpen_L: 0.45,
      lidOpen_R: 0.45,
      mouthOpen: 0.15,
      cornerUp_L: 0.05,
      cornerUp_R: 0.05,
      headPitch: 0.1,
    },
    bodyHint: { gaze: 'down', headRoll: 3, speedMultiplier: 0.72, triggerYawn: true, tintTone: 'coolBlue' },
  },
  tired: {
    name: 'tired',
    params: {
      lidOpen_L: 0.65,
      lidOpen_R: 0.65,
      browInner_L: 0.2,
      browInner_R: 0.2,
      cornerUp_L: -0.1,
      cornerUp_R: -0.1,
      headPitch: 0.06,
    },
    bodyHint: { gaze: 'user', headRoll: -2, speedMultiplier: 0.8, tintTone: 'coolBlue' },
  },
  proud: {
    name: 'proud',
    params: {
      headPitch: -0.1,
      cornerUp_L: 0.6,
      cornerUp_R: 0.6,
      browRaise_L: 0.2,
      browRaise_R: 0.2,
      lidOpen_L: 0.9,
      lidOpen_R: 0.9,
    },
    bodyHint: { gesture: 'hands_on_hips', gaze: 'user', headRoll: 2 },
  },
  smug: {
    name: 'smug',
    params: {
      cornerUp_L: 0.9,
      cornerUp_R: 0.1,
      browRaise_L: 0.5,
      browRaise_R: -0.05,
      lidOpen_L: 0.8,
      lidOpen_R: 0.8,
      headRoll: 5,
    },
    bodyHint: { gesture: 'cross_arms', gaze: 'user', headRoll: 5, specialEye: 'eyeRoll' },
  },
  love: {
    name: 'love',
    params: {
      blush: 0.8,
      cornerUp_L: 0.7,
      cornerUp_R: 0.7,
      lowerLidRaise_L: 0.3,
      lowerLidRaise_R: 0.3,
      pupilSize: 1.25,
      irisGlow: 0.8,
      headRoll: 4,
    },
    bodyHint: { gesture: 'hand_on_chest', gaze: 'user', headRoll: 4, tintTone: 'warmPink' },
  },
  empathy: {
    name: 'empathy',
    params: {
      browInner_L: 0.5,
      browInner_R: 0.5,
      cornerUp_L: 0.15,
      cornerUp_R: 0.15,
      lidOpen_L: 0.9,
      lidOpen_R: 0.9,
      headRoll: 4,
    },
    bodyHint: { gesture: 'hand_on_chest', gaze: 'user', headRoll: 4, speedMultiplier: 0.9, tintTone: 'coolBlue' },
  },
  wink: {
    name: 'wink',
    params: {
      cornerUp_L: 0.8,
      cornerUp_R: 0.6,
      cheekRaise: 0.45,
      lidOpen_L: 0.05,
      lidOpen_R: 1.0,
      browRaise_R: 0.25,
      headRoll: 6,
    },
    bodyHint: { gesture: 'thumbs_up', gaze: 'user', headRoll: 6, specialEye: 'wink_L' },
  },
  tease: {
    name: 'tease',
    params: {
      cornerUp_L: 0.85,
      cornerUp_R: 0.15,
      lidOpen_L: 0.1,
      lidOpen_R: 0.95,
      mouthOpen: 0.22,
      tongueShow: 0.4,
      browRaise_R: 0.3,
      headRoll: 6,
    },
    bodyHint: { gesture: 'shrug', gaze: 'user', headRoll: 6, specialEye: 'wink_L', tintTone: 'warmPink' },
  },
  bored: {
    name: 'bored',
    params: {
      lidOpen_L: 0.6,
      lidOpen_R: 0.6,
      cornerUp_L: -0.05,
      cornerUp_R: -0.05,
      lookX: 0.35,
      lookY: 0.12,
      headPitch: 0.05,
    },
    bodyHint: { gaze: 'away', headRoll: -3, speedMultiplier: 0.82 },
  },
  excited: {
    name: 'excited',
    params: {
      browRaise_L: 0.6,
      browRaise_R: 0.6,
      lidOpen_L: 1.0,
      lidOpen_R: 1.0,
      cornerUp_L: 0.85,
      cornerUp_R: 0.85,
      mouthWidth: 0.4,
      teethShow: 0.56,
      cheekRaise: 0.64,
      lowerLidRaise_L: 0.4,
      lowerLidRaise_R: 0.4,
      pupilSize: 1.15,
      irisGlow: 0.65,
    },
    bodyHint: { gesture: 'excited_bounce', gaze: 'user', headRoll: 3, speedMultiplier: 1.2 },
  },
};

export const EMOTION_WEIGHT_SUM_CAP = 1.3;

/**
 * Pure emotion mixing function using weighted average of deltas from neutral,
 * clamping total weight sum to 1.3 so multi-emotion mixes never explode past range.
 */
export function blendEmotionPresets(
  weights: Partial<Record<EmotionName, number>>,
  out: Float64Array
): void {
  let sum = 0;
  for (const key of Object.keys(weights) as EmotionName[]) {
    const w = weights[key];
    if (w !== undefined && w > 0 && key in EMOTION_PRESETS) {
      sum += w;
    }
  }
  const scale = sum > EMOTION_WEIGHT_SUM_CAP ? EMOTION_WEIGHT_SUM_CAP / sum : 1;

  for (let i = 0; i < ALL_FACE_PARAMS.length; i++) {
    const pName = ALL_FACE_PARAMS[i];
    const def = FACE_PARAM_DEFS[pName];
    let delta = 0;
    for (const key of Object.keys(weights) as EmotionName[]) {
      const rawW = weights[key];
      if (rawW === undefined || rawW <= 0) continue;
      const preset = EMOTION_PRESETS[key];
      if (!preset) continue;
      const targetVal = preset.params[pName];
      if (targetVal !== undefined) {
        delta += (targetVal - def.neutral) * (rawW * scale);
      }
    }
    const finalVal = def.neutral + delta;
    out[i] = finalVal < def.min ? def.min : finalVal > def.max ? def.max : finalVal;
  }
}

export interface EmotionSetOptions {
  intensity?: number;
  duration?: number;
  hold?: number;
}

export class EmotionController {
  private currentWeights: Partial<Record<EmotionName, number>> = { neutral: 1 };
  private fromWeights: Partial<Record<EmotionName, number>> = { neutral: 1 };
  private targetWeights: Partial<Record<EmotionName, number>> = { neutral: 1 };
  private transitionElapsed = 0;
  private transitionDuration = 0.35;
  private holdTimer = -1; // >0 means release back to neutral after hold
  private strongAgeSec = 0;
  private dominantEmotion: EmotionName = 'neutral';
  private dominantIntensity = 0.7;

  public readonly blendedBuffer = new Float64Array(ALL_FACE_PARAMS.length);

  constructor() {
    blendEmotionPresets(this.currentWeights, this.blendedBuffer);
  }

  public getDominantEmotion(): EmotionName {
    return this.dominantEmotion;
  }

  public getDominantIntensity(): number {
    return this.currentWeights[this.dominantEmotion] ?? this.dominantIntensity;
  }

  public getBodyHint(): EmotionBodyHint {
    return EMOTION_PRESETS[this.dominantEmotion].bodyHint;
  }

  public getCurrentWeights(): Partial<Record<EmotionName, number>> {
    return { ...this.currentWeights };
  }

  public setEmotion(name: EmotionName, opts: EmotionSetOptions = {}): void {
    const intensity = Math.max(0, Math.min(1, opts.intensity ?? 0.7));
    const duration = Math.max(0.02, opts.duration ?? 0.35);
    this.fromWeights = { ...this.currentWeights };
    this.targetWeights = name === 'neutral' || intensity <= 0.01 ? { neutral: 1 } : { [name]: intensity };
    this.dominantEmotion = name;
    this.dominantIntensity = intensity;
    this.transitionElapsed = 0;
    this.transitionDuration = duration;
    this.holdTimer = opts.hold !== undefined ? Math.max(0.1, opts.hold) : -1;
    this.strongAgeSec = 0;
  }

  public setEmotionMix(
    weights: Partial<Record<EmotionName, number>>,
    opts: { duration?: number } = {}
  ): void {
    const clean: Partial<Record<EmotionName, number>> = {};
    let bestName: EmotionName = 'neutral';
    let bestW = 0;
    for (const k of Object.keys(weights) as EmotionName[]) {
      const w = weights[k];
      if (w !== undefined && w > 0 && k in EMOTION_PRESETS) {
        clean[k] = Math.min(1, w);
        if (clean[k]! > bestW) {
          bestW = clean[k]!;
          bestName = k;
        }
      }
    }
    this.fromWeights = { ...this.currentWeights };
    this.targetWeights = Object.keys(clean).length > 0 ? clean : { neutral: 1 };
    this.dominantEmotion = bestName;
    this.dominantIntensity = bestW || 0.7;
    this.transitionElapsed = 0;
    this.transitionDuration = Math.max(0.02, opts.duration ?? 0.45);
    this.holdTimer = -1;
    this.strongAgeSec = 0;
  }

  public returnToNeutral(opts: { duration?: number } = {}): void {
    this.setEmotion('neutral', { intensity: 1, duration: opts.duration ?? 0.8 });
  }

  public step(dtSec: number): void {
    if (dtSec <= 0) return;

    if (this.holdTimer > 0) {
      this.holdTimer -= dtSec;
      if (this.holdTimer <= 0) {
        this.holdTimer = -1;
        this.returnToNeutral({ duration: 0.9 });
      }
    }

    // Advance easeInOutSine crossfade between active weight maps
    if (this.transitionElapsed < this.transitionDuration) {
      this.transitionElapsed = Math.min(this.transitionDuration, this.transitionElapsed + dtSec);
      const u = this.transitionElapsed / this.transitionDuration;
      const e = -(Math.cos(Math.PI * u) - 1) / 2;

      const next: Partial<Record<EmotionName, number>> = {};
      for (let i = 0; i < ALL_EMOTION_NAMES.length; i++) {
        const name = ALL_EMOTION_NAMES[i];
        const a = this.fromWeights[name] ?? 0;
        const b = this.targetWeights[name] ?? 0;
        const v = a + (b - a) * e;
        if (v > 0.001) next[name] = v;
      }
      this.currentWeights = next;
    }

    // Natural 25% decay toward neutral over 6s for held strong emotions
    if (this.dominantEmotion !== 'neutral') {
      this.strongAgeSec += dtSec;
      if (this.strongAgeSec > 0.4 && this.transitionElapsed >= this.transitionDuration) {
        const decayFraction = Math.min(0.25, (this.strongAgeSec / 6.0) * 0.25);
        const factor = 1 - decayFraction;
        for (const k of Object.keys(this.currentWeights) as EmotionName[]) {
          if (k === 'neutral') continue;
          const base = this.targetWeights[k];
          if (base !== undefined) {
            this.currentWeights[k] = base * factor;
          }
        }
      }
    }

    blendEmotionPresets(this.currentWeights, this.blendedBuffer);
  }
}
