import type { BoneName, ZOrderPreset } from '../types/rig';

export interface ZOrderState {
  L: ZOrderPreset;
  R: ZOrderPreset;
  offsetL: number;
  targetOffsetL: number;
  offsetR: number;
  targetOffsetR: number;
}

const PRESET_OFFSETS: Record<ZOrderPreset, number> = {
  arm_default: 0,
  arm_front: 60,
  arm_back: -52,
};

const ARM_L_BONES = new Set<BoneName>([
  'clavicle_L',
  'upper_arm_L',
  'lower_arm_L',
  'hand_L',
  'wrist_band',
  'thumb_L_1',
  'thumb_L_2',
  'index_L_1',
  'index_L_2',
  'index_L_3',
  'middle_L_1',
  'middle_L_2',
  'middle_L_3',
  'ring_L_1',
  'ring_L_2',
  'ring_L_3',
  'little_L_1',
  'little_L_2',
  'little_L_3',
]);

const ARM_R_BONES = new Set<BoneName>([
  'clavicle_R',
  'upper_arm_R',
  'lower_arm_R',
  'hand_R',
  'thumb_R_1',
  'thumb_R_2',
  'index_R_1',
  'index_R_2',
  'index_R_3',
  'middle_R_1',
  'middle_R_2',
  'middle_R_3',
  'ring_R_1',
  'ring_R_2',
  'ring_R_3',
  'little_R_1',
  'little_R_2',
  'little_R_3',
]);

export function createZOrderState(): ZOrderState {
  return {
    L: 'arm_default',
    R: 'arm_default',
    offsetL: 0,
    targetOffsetL: 0,
    offsetR: 0,
    targetOffsetR: 0,
  };
}

export function getArmSideForBone(bone: BoneName): 'L' | 'R' | null {
  if (ARM_L_BONES.has(bone)) return 'L';
  if (ARM_R_BONES.has(bone)) return 'R';
  return null;
}

export function setZOrderPreset(
  state: ZOrderState,
  bone: BoneName,
  preset: ZOrderPreset
): boolean {
  const side = getArmSideForBone(bone);
  if (!side) return false;
  const target = PRESET_OFFSETS[preset] ?? 0;
  if (side === 'L') {
    state.L = preset;
    state.targetOffsetL = target;
  } else {
    state.R = preset;
    state.targetOffsetR = target;
  }
  return true;
}

export function stepZOrderState(state: ZOrderState, dtSec: number): boolean {
  const rate = Math.min(1, dtSec * 12);
  let changed = false;

  const diffL = state.targetOffsetL - state.offsetL;
  if (Math.abs(diffL) > 0.05) {
    state.offsetL += diffL * rate;
    changed = true;
  } else if (state.offsetL !== state.targetOffsetL) {
    state.offsetL = state.targetOffsetL;
    changed = true;
  }

  const diffR = state.targetOffsetR - state.offsetR;
  if (Math.abs(diffR) > 0.05) {
    state.offsetR += diffR * rate;
    changed = true;
  } else if (state.offsetR !== state.targetOffsetR) {
    state.offsetR = state.targetOffsetR;
    changed = true;
  }

  return changed;
}

export function getZOffsetForBone(state: ZOrderState, bone: BoneName): number {
  const side = getArmSideForBone(bone);
  if (side === 'L') return state.offsetL;
  if (side === 'R') return state.offsetR;
  return 0;
}
