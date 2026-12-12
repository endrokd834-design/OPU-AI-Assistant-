import { stepScalarSpring } from '../motion/spring.ts';

export type FaceParamName =
  | 'lidOpen_L'
  | 'lidOpen_R'
  | 'upperLidCurve'
  | 'lowerLidRaise_L'
  | 'lowerLidRaise_R'
  | 'lookX'
  | 'lookY'
  | 'pupilSize'
  | 'irisGlow'
  | 'browRaise_L'
  | 'browRaise_R'
  | 'browInner_L'
  | 'browInner_R'
  | 'browOuter_L'
  | 'browOuter_R'
  | 'browAngle_L'
  | 'browAngle_R'
  | 'mouthOpen'
  | 'mouthWidth'
  | 'cornerUp_L'
  | 'cornerUp_R'
  | 'upperLipRaise'
  | 'lowerLipDrop'
  | 'pucker'
  | 'teethShow'
  | 'tongueShow'
  | 'jawDrop'
  | 'lipPress'
  | 'lipBite'
  | 'blush'
  | 'cheekRaise'
  | 'cheekPuff'
  | 'noseScrunch'
  | 'headYaw'
  | 'headPitch'
  | 'headRoll';

export type EmotionName =
  | 'neutral'
  | 'happy'
  | 'big_smile'
  | 'laughing'
  | 'giggle'
  | 'sad'
  | 'crying_soft'
  | 'angry'
  | 'annoyed'
  | 'surprised'
  | 'shocked'
  | 'worried'
  | 'scared'
  | 'thinking'
  | 'confused'
  | 'curious'
  | 'shy'
  | 'embarrassed'
  | 'sleepy'
  | 'tired'
  | 'proud'
  | 'smug'
  | 'love'
  | 'empathy'
  | 'wink'
  | 'tease'
  | 'bored'
  | 'excited';

export type GazeMode = 'user' | 'away' | 'down' | 'up' | 'thinking';

export type FaceGroup = 'eyes' | 'brows' | 'mouth' | 'cheeks' | 'head';

export interface FaceParamDef {
  name: FaceParamName;
  min: number;
  max: number;
  neutral: number;
  stiffness: number;
  group: FaceGroup;
  mirrorPair?: FaceParamName;
  label: string;
}

export const FACE_PARAM_DEFS: Record<FaceParamName, FaceParamDef> = {
  lidOpen_L: { name: 'lidOpen_L', min: 0, max: 1, neutral: 1, stiffness: 260, group: 'eyes', mirrorPair: 'lidOpen_R', label: 'Lid Open L' },
  lidOpen_R: { name: 'lidOpen_R', min: 0, max: 1, neutral: 1, stiffness: 260, group: 'eyes', mirrorPair: 'lidOpen_L', label: 'Lid Open R' },
  upperLidCurve: { name: 'upperLidCurve', min: -1, max: 1, neutral: 0, stiffness: 180, group: 'eyes', label: 'Upper Lid Curve' },
  lowerLidRaise_L: { name: 'lowerLidRaise_L', min: 0, max: 1, neutral: 0, stiffness: 190, group: 'eyes', mirrorPair: 'lowerLidRaise_R', label: 'Lower Lid Raise L' },
  lowerLidRaise_R: { name: 'lowerLidRaise_R', min: 0, max: 1, neutral: 0, stiffness: 190, group: 'eyes', mirrorPair: 'lowerLidRaise_L', label: 'Lower Lid Raise R' },
  lookX: { name: 'lookX', min: -1, max: 1, neutral: 0, stiffness: 280, group: 'eyes', label: 'Gaze X' },
  lookY: { name: 'lookY', min: -1, max: 1, neutral: 0, stiffness: 280, group: 'eyes', label: 'Gaze Y' },
  pupilSize: { name: 'pupilSize', min: 0.6, max: 1.4, neutral: 1, stiffness: 140, group: 'eyes', label: 'Pupil Size' },
  irisGlow: { name: 'irisGlow', min: 0, max: 1, neutral: 0.3, stiffness: 160, group: 'eyes', label: 'Iris Glow' },

  browRaise_L: { name: 'browRaise_L', min: -1, max: 1, neutral: 0, stiffness: 190, group: 'brows', mirrorPair: 'browRaise_R', label: 'Brow Raise L' },
  browRaise_R: { name: 'browRaise_R', min: -1, max: 1, neutral: 0, stiffness: 190, group: 'brows', mirrorPair: 'browRaise_L', label: 'Brow Raise R' },
  browInner_L: { name: 'browInner_L', min: -1, max: 1, neutral: 0, stiffness: 190, group: 'brows', mirrorPair: 'browInner_R', label: 'Brow Inner L' },
  browInner_R: { name: 'browInner_R', min: -1, max: 1, neutral: 0, stiffness: 190, group: 'brows', mirrorPair: 'browInner_L', label: 'Brow Inner R' },
  browOuter_L: { name: 'browOuter_L', min: -1, max: 1, neutral: 0, stiffness: 190, group: 'brows', mirrorPair: 'browOuter_R', label: 'Brow Outer L' },
  browOuter_R: { name: 'browOuter_R', min: -1, max: 1, neutral: 0, stiffness: 190, group: 'brows', mirrorPair: 'browOuter_L', label: 'Brow Outer R' },
  browAngle_L: { name: 'browAngle_L', min: -1, max: 1, neutral: 0, stiffness: 190, group: 'brows', mirrorPair: 'browAngle_R', label: 'Brow Angle L' },
  browAngle_R: { name: 'browAngle_R', min: -1, max: 1, neutral: 0, stiffness: 190, group: 'brows', mirrorPair: 'browAngle_L', label: 'Brow Angle R' },

  mouthOpen: { name: 'mouthOpen', min: 0, max: 1, neutral: 0, stiffness: 380, group: 'mouth', label: 'Mouth Open' },
  mouthWidth: { name: 'mouthWidth', min: -1, max: 1, neutral: 0, stiffness: 320, group: 'mouth', label: 'Mouth Width' },
  cornerUp_L: { name: 'cornerUp_L', min: -1, max: 1, neutral: 0.25, stiffness: 220, group: 'mouth', mirrorPair: 'cornerUp_R', label: 'Corner Up L' },
  cornerUp_R: { name: 'cornerUp_R', min: -1, max: 1, neutral: 0.25, stiffness: 220, group: 'mouth', mirrorPair: 'cornerUp_L', label: 'Corner Up R' },
  upperLipRaise: { name: 'upperLipRaise', min: 0, max: 1, neutral: 0, stiffness: 300, group: 'mouth', label: 'Upper Lip Raise' },
  lowerLipDrop: { name: 'lowerLipDrop', min: 0, max: 1, neutral: 0, stiffness: 320, group: 'mouth', label: 'Lower Lip Drop' },
  pucker: { name: 'pucker', min: 0, max: 1, neutral: 0, stiffness: 320, group: 'mouth', label: 'Lip Pucker' },
  teethShow: { name: 'teethShow', min: 0, max: 1, neutral: 0, stiffness: 340, group: 'mouth', label: 'Teeth Show' },
  tongueShow: { name: 'tongueShow', min: 0, max: 1, neutral: 0, stiffness: 340, group: 'mouth', label: 'Tongue Show' },
  jawDrop: { name: 'jawDrop', min: 0, max: 1, neutral: 0, stiffness: 340, group: 'mouth', label: 'Jaw Drop' },
  lipPress: { name: 'lipPress', min: 0, max: 1, neutral: 0, stiffness: 320, group: 'mouth', label: 'Lip Press' },
  lipBite: { name: 'lipBite', min: 0, max: 1, neutral: 0, stiffness: 240, group: 'mouth', label: 'Lip Bite' },

  blush: { name: 'blush', min: 0, max: 1, neutral: 0.25, stiffness: 90, group: 'cheeks', label: 'Cheek Blush' },
  cheekRaise: { name: 'cheekRaise', min: 0, max: 1, neutral: 0, stiffness: 180, group: 'cheeks', label: 'Cheek Raise' },
  cheekPuff: { name: 'cheekPuff', min: 0, max: 1, neutral: 0, stiffness: 180, group: 'cheeks', label: 'Cheek Puff' },
  noseScrunch: { name: 'noseScrunch', min: 0, max: 1, neutral: 0, stiffness: 200, group: 'cheeks', label: 'Nose Scrunch' },

  headYaw: { name: 'headYaw', min: -1, max: 1, neutral: 0, stiffness: 130, group: 'head', label: 'Head Yaw' },
  headPitch: { name: 'headPitch', min: -1, max: 1, neutral: 0, stiffness: 130, group: 'head', label: 'Head Pitch' },
  headRoll: { name: 'headRoll', min: -15, max: 15, neutral: 0, stiffness: 130, group: 'head', label: 'Head Roll (°)' },
};

export const ALL_FACE_PARAMS = Object.keys(FACE_PARAM_DEFS) as FaceParamName[];
export const FACE_PARAM_COUNT = ALL_FACE_PARAMS.length;

export function clampFaceParam(name: FaceParamName, val: number): number {
  const def = FACE_PARAM_DEFS[name];
  if (!Number.isFinite(val)) return def.neutral;
  return val < def.min ? def.min : val > def.max ? def.max : val;
}

/**
 * Allocation-free critically damped spring bank for all 36 face parameters.
 */
export class FaceParamBank {
  public readonly values = new Float64Array(FACE_PARAM_COUNT);
  public readonly velocities = new Float64Array(FACE_PARAM_COUNT);
  public readonly targets = new Float64Array(FACE_PARAM_COUNT);
  public readonly stiffness = new Float64Array(FACE_PARAM_COUNT);
  private readonly idxByName = new Map<FaceParamName, number>();

  constructor() {
    for (let i = 0; i < FACE_PARAM_COUNT; i++) {
      const name = ALL_FACE_PARAMS[i];
      const def = FACE_PARAM_DEFS[name];
      this.idxByName.set(name, i);
      this.values[i] = def.neutral;
      this.targets[i] = def.neutral;
      this.stiffness[i] = def.stiffness;
    }
  }

  public getIndex(name: FaceParamName): number {
    return this.idxByName.get(name) ?? -1;
  }

  public get(name: FaceParamName): number {
    const idx = this.idxByName.get(name);
    return idx !== undefined ? this.values[idx] : 0;
  }

  public getTarget(name: FaceParamName): number {
    const idx = this.idxByName.get(name);
    return idx !== undefined ? this.targets[idx] : 0;
  }

  public setTarget(name: FaceParamName, val: number): void {
    const idx = this.idxByName.get(name);
    if (idx !== undefined) {
      this.targets[idx] = clampFaceParam(name, val);
    }
  }

  public snap(name: FaceParamName, val: number): void {
    const idx = this.idxByName.get(name);
    if (idx !== undefined) {
      const clamped = clampFaceParam(name, val);
      this.values[idx] = clamped;
      this.targets[idx] = clamped;
      this.velocities[idx] = 0;
    }
  }

  public resetToNeutral(): void {
    for (let i = 0; i < FACE_PARAM_COUNT; i++) {
      this.targets[i] = FACE_PARAM_DEFS[ALL_FACE_PARAMS[i]].neutral;
    }
  }

  public step(dtSec: number, speedMultiplier = 1): void {
    if (dtSec <= 0) return;
    const effectiveDt = dtSec * Math.max(0.5, Math.min(1.6, speedMultiplier));
    for (let i = 0; i < FACE_PARAM_COUNT; i++) {
      const k = this.stiffness[i];
      const tgt = this.targets[i];
      const x = this.values[i];
      const v = this.velocities[i];
      const [nextX, nextV] = stepScalarSpring(x, v, tgt, k, 1.0, effectiveDt);
      if (Math.abs(tgt - nextX) < 1e-4 && Math.abs(nextV) < 1e-4) {
        this.values[i] = tgt;
        this.velocities[i] = 0;
      } else {
        const def = FACE_PARAM_DEFS[ALL_FACE_PARAMS[i]];
        this.values[i] = nextX < def.min ? def.min : nextX > def.max ? def.max : nextX;
        this.velocities[i] = nextV;
      }
    }
  }
}
