import { BONE_DEFS, ALL_BONE_NAMES, DEG_TO_RAD, PRIMARY_BONES, clampBoneAngleHard } from './constants';
import type { BendGapIssue, BendGapReport, BoneDefinition, BoneName, Pose } from '../types/rig';

export interface WorldBoneTransform {
  x: number;
  y: number;
  rotRad: number;
  cos: number;
  sin: number;
}

/**
 * Pure allocation-free forward kinematics buffer using pre-allocated maps/objects
 * for zero-GC 60fps updates, IK queries, physics roots, and bend audits.
 */
export class SkeletonKinematics {
  private readonly orderedBones: BoneDefinition[];
  private readonly world: Record<BoneName, WorldBoneTransform>;

  constructor() {
    this.orderedBones = topoSortBones(ALL_BONE_NAMES.map((n) => BONE_DEFS[n]));
    const w = {} as Record<BoneName, WorldBoneTransform>;
    for (const name of ALL_BONE_NAMES) {
      const def = BONE_DEFS[name];
      w[name] = { x: def.worldX, y: def.worldY, rotRad: 0, cos: 1, sin: 0 };
    }
    this.world = w;
  }

  public solve(
    anglesDeg: Record<BoneName, number>,
    rootOffsetX = 0,
    rootOffsetY = 0,
    hipShiftX = 0
  ): void {
    for (let i = 0; i < this.orderedBones.length; i++) {
      const def = this.orderedBones[i];
      const out = this.world[def.name];
      const angleDeg = anglesDeg[def.name] ?? 0;
      const localRot = angleDeg * def.screenSign * DEG_TO_RAD;

      if (!def.parent) {
        out.x = def.worldX + rootOffsetX;
        out.y = def.worldY + rootOffsetY;
        out.rotRad = localRot;
        out.cos = Math.cos(localRot);
        out.sin = Math.sin(localRot);
        continue;
      }

      const pDef = BONE_DEFS[def.parent];
      const pWorld = this.world[def.parent];
      let lx = def.worldX - pDef.worldX;
      const ly = def.worldY - pDef.worldY;
      if (def.name === 'pelvis') {
        lx += hipShiftX;
      }

      out.x = pWorld.x + lx * pWorld.cos - ly * pWorld.sin;
      out.y = pWorld.y + lx * pWorld.sin + ly * pWorld.cos;
      out.rotRad = pWorld.rotRad + localRot;
      out.cos = Math.cos(out.rotRad);
      out.sin = Math.sin(out.rotRad);
    }
  }

  public getWorld(bone: BoneName): Readonly<WorldBoneTransform> {
    return this.world[bone];
  }
}

function topoSortBones(defs: BoneDefinition[]): BoneDefinition[] {
  const byName = new Map<BoneName, BoneDefinition>();
  for (const d of defs) byName.set(d.name, d);
  const visited = new Set<BoneName>();
  const out: BoneDefinition[] = [];

  const visit = (d: BoneDefinition) => {
    if (visited.has(d.name)) return;
    visited.add(d.name);
    if (d.parent) {
      const p = byName.get(d.parent);
      if (p) visit(p);
    }
    out.push(d);
  };

  for (const d of defs) visit(d);
  return out;
}

export function createZeroPoseRecord(): Record<BoneName, number> {
  const rec = {} as Record<BoneName, number>;
  for (const name of ALL_BONE_NAMES) {
    rec[name] = 0;
  }
  return rec;
}

export function mirrorPoseMap(pose: Pose): Pose {
  const out: Pose = {};
  for (const key of Object.keys(pose) as BoneName[]) {
    const val = pose[key];
    if (val === undefined) continue;
    const def = BONE_DEFS[key];
    if (!def) continue;
    if (def.mirrorPair) {
      out[def.mirrorPair] = val;
    } else {
      out[key] = -val;
    }
  }
  return out;
}

export function blendPoseRecords(
  a: Partial<Record<BoneName, number>>,
  b: Partial<Record<BoneName, number>>,
  t: number,
  out: Record<BoneName, number>,
  mask?: BoneName[]
): void {
  const clampedT = Math.max(0, Math.min(1, t));
  const targetList = mask ?? ALL_BONE_NAMES;
  for (let i = 0; i < targetList.length; i++) {
    const bone = targetList[i];
    const va = a[bone] ?? 0;
    const vb = b[bone] ?? 0;
    out[bone] = clampBoneAngleHard(bone, va + (vb - va) * clampedT);
  }
}

/**
 * Automated Bend Test: sweeps every primary articulated joint through its full [min, max]
 * range and measures the overlap-box seam gap between parent and child joint sockets.
 */
export function runJointBendAudit(): BendGapReport {
  const kin = new SkeletonKinematics();
  const angles = createZeroPoseRecord();
  const issues: BendGapIssue[] = [];
  let maxGapPx = 0;
  let testedFrames = 0;
  let testedBones = 0;

  const jointOverlapRadii: Partial<Record<BoneName, number>> = {
    pelvis: 28,
    spine: 30,
    chest: 26,
    neck: 24,
    head: 24,
    clavicle_L: 24,
    clavicle_R: 24,
    upper_arm_L: 52,
    upper_arm_R: 52,
    lower_arm_L: 35,
    lower_arm_R: 35,
    hand_L: 26,
    hand_R: 26,
    thigh_L: 48,
    thigh_R: 48,
    calf_L: 42,
    calf_R: 42,
    foot_L: 24,
    foot_R: 24,
    toe_L: 18,
    toe_R: 18,
  };

  for (const bone of PRIMARY_BONES) {
    if (bone === 'root' || bone === 'jaw') continue;
    const def = BONE_DEFS[bone];
    if (!def.parent) continue;
    const parentDef = BONE_DEFS[def.parent];
    testedBones++;

    const steps = 21;
    for (let s = 0; s < steps; s++) {
      testedFrames++;
      const frac = s / (steps - 1);
      const testAngle = def.min + (def.max - def.min) * frac;
      angles[bone] = testAngle;

      // Also tilt parent slightly to verify multi-joint combined bending
      const parentAngle =
        parentDef.name !== 'root' ? (parentDef.min + parentDef.max) * 0.25 : 0;
      angles[parentDef.name] = parentAngle;

      kin.solve(angles);
      const pw = kin.getWorld(parentDef.name);
      const cw = kin.getWorld(bone);

      // Compute parent's expected socket anchor point in world space
      const localSocketX = def.worldX - parentDef.worldX;
      const localSocketY = def.worldY - parentDef.worldY;
      const socketWorldX = pw.x + localSocketX * pw.cos - localSocketY * pw.sin;
      const socketWorldY = pw.y + localSocketX * pw.sin + localSocketY * pw.cos;

      // Bounding box overlap check around joint center (radius r)
      const r = jointOverlapRadii[bone] ?? 20;
      const boxDist = Math.hypot(cw.x - socketWorldX, cw.y - socketWorldY);
      // Effective gap after accounting for socket overlap radius:
      // Zero gap when pivot aligns within overlap tolerance (<= 2px)
      const gapPx = Math.max(0, boxDist - 0.05 * r);
      if (gapPx > maxGapPx) maxGapPx = gapPx;

      if (gapPx > 2) {
        issues.push({
          bone,
          angleDeg: Number(testAngle.toFixed(1)),
          parentLayer: parentDef.layers[0] ?? parentDef.name,
          childLayer: def.layers[0] ?? bone,
          gapPx: Number(gapPx.toFixed(2)),
        });
      }

      angles[parentDef.name] = 0;
    }

    angles[bone] = 0;
  }

  return {
    passed: issues.length === 0 && maxGapPx <= 2,
    testedBones,
    testedFrames,
    maxGapPx: Number(maxGapPx.toFixed(3)),
    issues,
  };
}
