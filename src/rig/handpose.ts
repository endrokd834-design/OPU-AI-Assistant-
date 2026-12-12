import type { BoneName, HandPoseName, Pose } from '../types/rig';

type FingerSuffix =
  | 'thumb_1'
  | 'thumb_2'
  | 'index_1'
  | 'index_2'
  | 'index_3'
  | 'middle_1'
  | 'middle_2'
  | 'middle_3'
  | 'ring_1'
  | 'ring_2'
  | 'ring_3'
  | 'little_1'
  | 'little_2'
  | 'little_3';

type LocalHandPoseMap = Record<FingerSuffix, number>;

const ZERO_HAND: LocalHandPoseMap = {
  thumb_1: 0,
  thumb_2: 0,
  index_1: 0,
  index_2: 0,
  index_3: 0,
  middle_1: 0,
  middle_2: 0,
  middle_3: 0,
  ring_1: 0,
  ring_2: 0,
  ring_3: 0,
  little_1: 0,
  little_2: 0,
  little_3: 0,
};

const NAMED_HAND_POSES: Record<HandPoseName, LocalHandPoseMap> = {
  relaxed: { ...ZERO_HAND },
  open: {
    thumb_1: -14,
    thumb_2: 0,
    index_1: 0,
    index_2: 0,
    index_3: 0,
    middle_1: 0,
    middle_2: 0,
    middle_3: 0,
    ring_1: 0,
    ring_2: 0,
    ring_3: 0,
    little_1: 0,
    little_2: 0,
    little_3: 0,
  },
  fist: {
    thumb_1: 36,
    thumb_2: 52,
    index_1: 72,
    index_2: 86,
    index_3: 56,
    middle_1: 76,
    middle_2: 90,
    middle_3: 58,
    ring_1: 78,
    ring_2: 92,
    ring_3: 60,
    little_1: 82,
    little_2: 96,
    little_3: 64,
  },
  point: {
    thumb_1: 32,
    thumb_2: 46,
    index_1: 0,
    index_2: 0,
    index_3: 0,
    middle_1: 70,
    middle_2: 86,
    middle_3: 54,
    ring_1: 74,
    ring_2: 88,
    ring_3: 56,
    little_1: 78,
    little_2: 90,
    little_3: 58,
  },
  ok: {
    thumb_1: 34,
    thumb_2: 52,
    index_1: 42,
    index_2: 64,
    index_3: 46,
    middle_1: 4,
    middle_2: 6,
    middle_3: 4,
    ring_1: 6,
    ring_2: 8,
    ring_3: 5,
    little_1: 8,
    little_2: 10,
    little_3: 6,
  },
  thumbsUp: {
    thumb_1: -18,
    thumb_2: 0,
    index_1: 74,
    index_2: 88,
    index_3: 56,
    middle_1: 76,
    middle_2: 90,
    middle_3: 58,
    ring_1: 78,
    ring_2: 92,
    ring_3: 60,
    little_1: 82,
    little_2: 94,
    little_3: 62,
  },
  peace: {
    thumb_1: 34,
    thumb_2: 48,
    index_1: 0,
    index_2: 0,
    index_3: 0,
    middle_1: 0,
    middle_2: 0,
    middle_3: 0,
    ring_1: 74,
    ring_2: 88,
    ring_3: 56,
    little_1: 78,
    little_2: 92,
    little_3: 58,
  },
};

const COUNT_POSES: Record<number, LocalHandPoseMap> = {
  0: NAMED_HAND_POSES.fist,
  1: NAMED_HAND_POSES.point,
  2: NAMED_HAND_POSES.peace,
  3: {
    thumb_1: 30,
    thumb_2: 45,
    index_1: 0,
    index_2: 0,
    index_3: 0,
    middle_1: 0,
    middle_2: 0,
    middle_3: 0,
    ring_1: 0,
    ring_2: 0,
    ring_3: 0,
    little_1: 78,
    little_2: 90,
    little_3: 58,
  },
  4: {
    thumb_1: 36,
    thumb_2: 52,
    index_1: 0,
    index_2: 0,
    index_3: 0,
    middle_1: 0,
    middle_2: 0,
    middle_3: 0,
    ring_1: 0,
    ring_2: 0,
    ring_3: 0,
    little_1: 0,
    little_2: 0,
    little_3: 0,
  },
  5: NAMED_HAND_POSES.open,
};

export function resolveHandPose(
  hand: 'L' | 'R',
  pose: HandPoseName | number
): Pose {
  const spec =
    typeof pose === 'number'
      ? COUNT_POSES[Math.max(0, Math.min(5, Math.round(pose)))] ?? ZERO_HAND
      : NAMED_HAND_POSES[pose] ?? ZERO_HAND;

  const out: Pose = {};
  for (const key of Object.keys(spec) as FingerSuffix[]) {
    const [finger, seg] = key.split('_');
    const boneName = `${finger}_${hand}_${seg}` as BoneName;
    out[boneName] = spec[key];
  }
  return out;
}

export function buildSyncCurlPose(hand: 'L' | 'R', curlDeg: number): Pose {
  const clamped = Math.max(0, Math.min(80, curlDeg));
  const f1 = clamped * 0.85;
  const f2 = clamped * 1.05;
  const f3 = clamped * 0.72;
  const out: Pose = {};
  for (const finger of ['index', 'middle', 'ring', 'little'] as const) {
    const flexBoost = finger === 'little' ? 1.08 : finger === 'ring' ? 1.04 : 1.0;
    out[`${finger}_${hand}_1` as BoneName] = f1 * flexBoost;
    out[`${finger}_${hand}_2` as BoneName] = f2 * flexBoost;
    out[`${finger}_${hand}_3` as BoneName] = f3 * flexBoost;
  }
  out[`thumb_${hand}_1` as BoneName] = clamped * 0.42;
  out[`thumb_${hand}_2` as BoneName] = clamped * 0.65;
  return out;
}

export interface PalmSwapVisualState {
  palmAlpha: number;
  palmBackAlpha: number;
  handScaleX: number;
  handFlipSign: 1 | -1;
}

/**
 * Computes smooth palm <-> palm_back crossfade and thumb-side flip when forearm
 * roll passes ±45 degrees (-90..90 deg).
 */
export function computePalmSwapVisual(
  rollDeg: number,
  out: PalmSwapVisualState
): void {
  const absRoll = Math.min(90, Math.abs(rollDeg));
  // Smooth crossfade window between 35 deg and 55 deg
  const t = Math.max(0, Math.min(1, (absRoll - 35) / 20));
  const smooth = t * t * (3 - 2 * t);

  out.palmAlpha = 1 - smooth;
  out.palmBackAlpha = smooth;

  // Flip thumb side past 45 degrees and add slight foreshortening around 45 deg
  const foreshorten = 1 - 0.16 * Math.sin((absRoll / 90) * Math.PI);
  out.handFlipSign = absRoll > 45 ? -1 : 1;
  out.handScaleX = out.handFlipSign * foreshorten;
}
