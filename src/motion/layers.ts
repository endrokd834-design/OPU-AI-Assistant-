import { ALL_BONE_NAMES, LAYER_FADE_SEC, clampBoneAngleSoft } from '../rig/constants';
import type { BoneName, PoseLayerId } from '../types/rig';

export const POSE_LAYER_ORDER: PoseLayerId[] = [
  'base',
  'idle',
  'gesture',
  'talking',
  'lookAt',
  'ik',
  'physics',
];

const ADDITIVE_LAYERS = new Set<PoseLayerId>(['idle', 'physics']);

/**
 * 7-layer weighted pose stack evaluated every frame in Section 2.3 order:
 * 1. base (held pose, weight 1)
 * 2. idle (additive)
 * 3. gesture (override weighted per bone)
 * 4. talking (override weighted per bone)
 * 5. lookAt (override weighted per bone)
 * 6. ik (override weighted per bone)
 * 7. physics (additive secondary motion)
 * Zero per-frame heap allocations.
 */
export class PoseLayerStack {
  public readonly boneCount = ALL_BONE_NAMES.length;
  private readonly indexByName = new Map<BoneName, number>();

  public readonly values: Record<PoseLayerId, Float64Array>;
  public readonly weights: Record<PoseLayerId, Float64Array>;
  public readonly targetWeights: Record<PoseLayerId, Float64Array>;
  public readonly outputAngles: Float64Array;

  constructor() {
    for (let i = 0; i < ALL_BONE_NAMES.length; i++) {
      this.indexByName.set(ALL_BONE_NAMES[i], i);
    }

    const v = {} as Record<PoseLayerId, Float64Array>;
    const w = {} as Record<PoseLayerId, Float64Array>;
    const tw = {} as Record<PoseLayerId, Float64Array>;

    for (const id of POSE_LAYER_ORDER) {
      v[id] = new Float64Array(this.boneCount);
      w[id] = new Float64Array(this.boneCount);
      tw[id] = new Float64Array(this.boneCount);
    }

    // Base & physics start at weight 1.0
    w.base.fill(1);
    tw.base.fill(1);
    w.idle.fill(1);
    tw.idle.fill(1);
    w.physics.fill(1);
    tw.physics.fill(1);

    this.values = v;
    this.weights = w;
    this.targetWeights = tw;
    this.outputAngles = new Float64Array(this.boneCount);
  }

  public getBoneIndex(name: BoneName): number {
    return this.indexByName.get(name) ?? -1;
  }

  public setBoneValue(layer: PoseLayerId, boneIdx: number, val: number): void {
    if (boneIdx < 0 || boneIdx >= this.boneCount) return;
    this.values[layer][boneIdx] = val;
  }

  public setLayerWeight(layer: PoseLayerId, boneIdx: number, weight: number): void {
    if (boneIdx < 0 || boneIdx >= this.boneCount) return;
    this.targetWeights[layer][boneIdx] = Math.max(0, Math.min(1, weight));
  }

  public setAllWeights(layer: PoseLayerId, weight: number): void {
    this.targetWeights[layer].fill(Math.max(0, Math.min(1, weight)));
  }

  public clearLayer(layer: PoseLayerId): void {
    this.values[layer].fill(0);
    this.targetWeights[layer].fill(0);
  }

  public stepWeightsAndEvaluate(dtSec: number): void {
    const fadeRate = dtSec / LAYER_FADE_SEC;

    for (let l = 0; l < POSE_LAYER_ORDER.length; l++) {
      const layer = POSE_LAYER_ORDER[l];
      const wArr = this.weights[layer];
      const twArr = this.targetWeights[layer];
      for (let i = 0; i < this.boneCount; i++) {
        const diff = twArr[i] - wArr[i];
        if (Math.abs(diff) <= fadeRate) {
          wArr[i] = twArr[i];
        } else {
          wArr[i] += Math.sign(diff) * fadeRate;
        }
      }
    }

    const baseVals = this.values.base;
    const baseWeights = this.weights.base;

    for (let i = 0; i < this.boneCount; i++) {
      let acc = baseVals[i] * baseWeights[i];

      for (let l = 1; l < POSE_LAYER_ORDER.length; l++) {
        const layer = POSE_LAYER_ORDER[l];
        const w = this.weights[layer][i];
        if (w <= 0.0001) continue;
        const val = this.values[layer][i];
        if (ADDITIVE_LAYERS.has(layer)) {
          acc += val * w;
        } else {
          acc = acc + (val - acc) * w;
        }
      }

      this.outputAngles[i] = clampBoneAngleSoft(ALL_BONE_NAMES[i], acc);
    }
  }
}
