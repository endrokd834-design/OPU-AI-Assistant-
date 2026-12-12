import { BONE_DEFS, DEG_TO_RAD, RAD_TO_DEG, clampBoneAngleHard } from '../rig/constants';
import type { SkeletonKinematics } from '../rig/bones';
import type { BoneName } from '../types/rig';

export interface TwoBoneIKResult {
  upperAngleDeg: number;
  lowerAngleDeg: number;
  footAngleDeg?: number;
  clampedTargetX: number;
  clampedTargetY: number;
  reachableDistance: number;
  wasClamped: boolean;
}

const ARM_L1 = Math.hypot(
  BONE_DEFS.lower_arm_L.worldX - BONE_DEFS.upper_arm_L.worldX,
  BONE_DEFS.lower_arm_L.worldY - BONE_DEFS.upper_arm_L.worldY
); // 607.22
const ARM_L2 = Math.hypot(
  BONE_DEFS.hand_L.worldX - BONE_DEFS.lower_arm_L.worldX,
  BONE_DEFS.hand_L.worldY - BONE_DEFS.lower_arm_L.worldY
); // 387.39

const LEG_L1 = Math.hypot(
  BONE_DEFS.calf_L.worldX - BONE_DEFS.thigh_L.worldX,
  BONE_DEFS.calf_L.worldY - BONE_DEFS.thigh_L.worldY
); // 700.41
const LEG_L2 = Math.hypot(
  BONE_DEFS.foot_L.worldX - BONE_DEFS.calf_L.worldX,
  BONE_DEFS.foot_L.worldY - BONE_DEFS.calf_L.worldY
); // 704.05

function clampUnit(v: number): number {
  return v < -1 ? -1 : v > 1 ? 1 : v;
}

function normalizeRad(rad: number): number {
  let r = rad;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function restWorldAngleRad(parent: BoneName, child: BoneName): number {
  const p = BONE_DEFS[parent];
  const c = BONE_DEFS[child];
  return Math.atan2(-(c.worldX - p.worldX), c.worldY - p.worldY);
}

const REST_ARM_W1_L = restWorldAngleRad('upper_arm_L', 'lower_arm_L');
const REST_ARM_W2_L = restWorldAngleRad('lower_arm_L', 'hand_L');
const REST_ARM_W1_R = restWorldAngleRad('upper_arm_R', 'lower_arm_R');
const REST_ARM_W2_R = restWorldAngleRad('lower_arm_R', 'hand_R');

const REST_LEG_W1_L = restWorldAngleRad('thigh_L', 'calf_L');
const REST_LEG_W2_L = restWorldAngleRad('calf_L', 'foot_L');
const REST_LEG_W1_R = restWorldAngleRad('thigh_R', 'calf_R');
const REST_LEG_W2_R = restWorldAngleRad('calf_R', 'foot_R');

/**
 * Pure law-of-cosines 2-bone analytic IK solver with [0.15, 0.999] reach clamping.
 */
export function solveTwoBoneChain(
  rootX: number,
  rootY: number,
  targetX: number,
  targetY: number,
  L1: number,
  L2: number,
  parentWorldRotRad: number,
  restW1: number,
  restW2: number,
  upperBone: BoneName,
  lowerBone: BoneName,
  hint: 'out' | 'in' | 'up' = 'out',
  side: 'L' | 'R' = 'L',
  out?: TwoBoneIKResult
): TwoBoneIKResult {
  const res: TwoBoneIKResult = out ?? {
    upperAngleDeg: 0,
    lowerAngleDeg: 0,
    clampedTargetX: targetX,
    clampedTargetY: targetY,
    reachableDistance: 0,
    wasClamped: false,
  };

  const dx = targetX - rootX;
  const dy = targetY - rootY;
  const rawDist = Math.hypot(dx, dy);

  const totalLen = L1 + L2;
  const minDist = Math.max(Math.abs(L1 - L2) + 2, 0.15 * totalLen);
  const maxDist = 0.999 * totalLen;

  let dist = rawDist;
  let wasClamped = false;
  if (dist < minDist) {
    dist = minDist;
    wasClamped = true;
  } else if (dist > maxDist) {
    dist = maxDist;
    wasClamped = true;
  }

  const baseRot = rawDist > 1e-4 ? Math.atan2(-dx, dy) : restW1;
  const clampedX = rootX - Math.sin(baseRot) * dist;
  const clampedY = rootY + Math.cos(baseRot) * dist;

  const cosAlpha = clampUnit((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist));
  const alpha = Math.acos(cosAlpha);

  const uDef = BONE_DEFS[upperBone];
  const lDef = BONE_DEFS[lowerBone];

  let bestUpperDeg = 0;
  let bestLowerDeg = 0;
  let bestScore = -1e9;

  for (const dir of [1, -1] as const) {
    const w1 = baseRot + dir * alpha;
    const ex = rootX - Math.sin(w1) * L1;
    const ey = rootY + Math.cos(w1) * L1;
    const w2 = Math.atan2(-(clampedX - ex), clampedY - ey);

    const upperDeltaRad = normalizeRad(w1 - parentWorldRotRad - restW1);
    const lowerDeltaRad = normalizeRad(w2 - w1 - (restW2 - restW1));

    const upperDegRaw = upperDeltaRad * RAD_TO_DEG * uDef.screenSign;
    const lowerDegRaw = lowerDeltaRad * RAD_TO_DEG * lDef.screenSign;

    const validLower = lowerDegRaw >= lDef.min - 2 && lowerDegRaw <= lDef.max + 2;
    const validUpper = upperDegRaw >= uDef.min - 8 && upperDegRaw <= uDef.max + 8;

    let score = (validLower ? 1000 : -Math.abs(lowerDegRaw)) + (validUpper ? 200 : -Math.abs(upperDegRaw));
    if (hint === 'out') {
      score += side === 'L' ? ex * 0.05 : -ex * 0.05;
    } else if (hint === 'in') {
      score += side === 'L' ? -ex * 0.05 : ex * 0.05;
    } else if (hint === 'up') {
      score += -ey * 0.05;
    }

    if (score > bestScore) {
      bestScore = score;
      bestUpperDeg = upperDegRaw;
      bestLowerDeg = lowerDegRaw;
    }
  }

  res.upperAngleDeg = clampBoneAngleHard(upperBone, bestUpperDeg);
  res.lowerAngleDeg = clampBoneAngleHard(lowerBone, bestLowerDeg);
  res.clampedTargetX = clampedX;
  res.clampedTargetY = clampedY;
  res.reachableDistance = dist;
  res.wasClamped = wasClamped;
  return res;
}

export function solveArmReachIK(
  kin: SkeletonKinematics,
  hand: 'L' | 'R',
  targetX: number,
  targetY: number,
  elbowHint: 'out' | 'in' | 'up' = 'out',
  out?: TwoBoneIKResult
): TwoBoneIKResult {
  const clavicleBone: BoneName = hand === 'L' ? 'clavicle_L' : 'clavicle_R';
  const upperBone: BoneName = hand === 'L' ? 'upper_arm_L' : 'upper_arm_R';
  const lowerBone: BoneName = hand === 'L' ? 'lower_arm_L' : 'lower_arm_R';

  const shoulderWorld = kin.getWorld(upperBone);
  const clavWorld = kin.getWorld(clavicleBone);

  return solveTwoBoneChain(
    shoulderWorld.x,
    shoulderWorld.y,
    targetX,
    targetY,
    ARM_L1,
    ARM_L2,
    clavWorld.rotRad,
    hand === 'L' ? REST_ARM_W1_L : REST_ARM_W1_R,
    hand === 'L' ? REST_ARM_W2_L : REST_ARM_W2_R,
    upperBone,
    lowerBone,
    elbowHint,
    hand,
    out
  );
}

export function solveLegPlantIK(
  kin: SkeletonKinematics,
  foot: 'L' | 'R',
  targetX: number,
  targetY: number,
  out?: TwoBoneIKResult
): TwoBoneIKResult {
  const thighBone: BoneName = foot === 'L' ? 'thigh_L' : 'thigh_R';
  const calfBone: BoneName = foot === 'L' ? 'calf_L' : 'calf_R';
  const footBone: BoneName = foot === 'L' ? 'foot_L' : 'foot_R';

  const pelvisWorld = kin.getWorld('pelvis');
  const hipWorld = kin.getWorld(thighBone);

  const res = solveTwoBoneChain(
    hipWorld.x,
    hipWorld.y,
    targetX,
    targetY,
    LEG_L1,
    LEG_L2,
    pelvisWorld.rotRad,
    foot === 'L' ? REST_LEG_W1_L : REST_LEG_W1_R,
    foot === 'L' ? REST_LEG_W2_L : REST_LEG_W2_R,
    thighBone,
    calfBone,
    'out',
    foot,
    out
  );

  // Keep foot level on floor (counter-rotate ankle by net world rotation of calf)
  const uDef = BONE_DEFS[thighBone];
  const lDef = BONE_DEFS[calfBone];
  const fDef = BONE_DEFS[footBone];
  const netCalfRad =
    pelvisWorld.rotRad +
    res.upperAngleDeg * uDef.screenSign * DEG_TO_RAD +
    res.lowerAngleDeg * lDef.screenSign * DEG_TO_RAD;
  res.footAngleDeg = clampBoneAngleHard(
    footBone,
    (-netCalfRad * RAD_TO_DEG) * fDef.screenSign
  );
  return res;
}
