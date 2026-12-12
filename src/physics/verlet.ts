import { FIXED_PHYSICS_DT, MAX_PHYSICS_SUBSTEPS } from '../rig/constants';

export interface VerletChainConfig {
  id: string;
  segmentCount: number;
  restLength: number;
  stiffness: number; // 0..1
  damping: number;   // 0..1 (higher = more damped)
  gravity: number;   // px/s^2
  mass: number;
  maxAngleDeg: number;
  windStrength: number;
  isHair?: boolean;
  isGownFrontSide?: 'L' | 'R';
}

export interface VerletChainState {
  config: VerletChainConfig;
  nodeCount: number;
  x: Float64Array;
  y: Float64Array;
  prevX: Float64Array;
  prevY: Float64Array;
  restAngleRad: Float64Array;
  segmentLengths: Float64Array;
  outDeltaAnglesDeg: Float64Array;
  rootX: number;
  rootY: number;
  prevRootX: number;
  prevRootY: number;
  rootRotRad: number;
}

export function createVerletChainState(
  config: VerletChainConfig,
  initPoints: Array<{ x: number; y: number }>
): VerletChainState {
  const nodeCount = initPoints.length;
  const segCount = Math.max(1, nodeCount - 1);

  const x = new Float64Array(nodeCount);
  const y = new Float64Array(nodeCount);
  const prevX = new Float64Array(nodeCount);
  const prevY = new Float64Array(nodeCount);
  const segmentLengths = new Float64Array(segCount);
  const restAngleRad = new Float64Array(segCount);
  const outDeltaAnglesDeg = new Float64Array(segCount);

  for (let i = 0; i < nodeCount; i++) {
    x[i] = initPoints[i].x;
    y[i] = initPoints[i].y;
    prevX[i] = initPoints[i].x;
    prevY[i] = initPoints[i].y;
  }

  for (let i = 0; i < segCount; i++) {
    const dx = initPoints[i + 1].x - initPoints[i].x;
    const dy = initPoints[i + 1].y - initPoints[i].y;
    segmentLengths[i] = Math.max(20, Math.hypot(dx, dy));
    restAngleRad[i] = Math.atan2(-dx, dy);
  }

  return {
    config,
    nodeCount,
    x,
    y,
    prevX,
    prevY,
    restAngleRad,
    segmentLengths,
    outDeltaAnglesDeg,
    rootX: initPoints[0].x,
    rootY: initPoints[0].y,
    prevRootX: initPoints[0].x,
    prevRootY: initPoints[0].y,
    rootRotRad: 0,
  };
}

export interface VerletStepEnv {
  windX: number;
  windY: number;
  centrifugalStrength: number;
  applyColliders?: (chain: VerletChainState) => void;
}

/**
 * Advances one Verlet chain using fixed sub-steps (1/120 s, max 2 sub-steps/frame),
 * 3 constraint iterations, <= 3% stretch clamp, and angle conversion back to sprite rotations.
 * Zero per-frame heap allocations.
 */
export function stepVerletChain(
  chain: VerletChainState,
  dtSec: number,
  env: VerletStepEnv
): void {
  const { config, nodeCount, x, y, prevX, prevY, segmentLengths } = chain;
  if (nodeCount < 2 || dtSec <= 0) return;

  const subSteps = Math.min(
    MAX_PHYSICS_SUBSTEPS,
    Math.max(1, Math.ceil(dtSec / FIXED_PHYSICS_DT))
  );
  const h = Math.min(FIXED_PHYSICS_DT, dtSec / subSteps);
  const hSq = h * h;

  const dampingFactor = Math.max(0.84, Math.min(0.995, 1 - config.damping * 0.14));
  const accelY = config.gravity;
  const baseAccelX = (env.windX * config.windStrength) / Math.max(0.25, config.mass);
  const windAccelY = (env.windY * config.windStrength * 0.3) / Math.max(0.25, config.mass);

  // Pin root node at driven parent bone world transform
  x[0] = chain.rootX;
  y[0] = chain.rootY;
  prevX[0] = chain.rootX;
  prevY[0] = chain.rootY;

  for (let sub = 0; sub < subSteps; sub++) {
    // 1. Verlet integration for free nodes
    for (let i = 1; i < nodeCount; i++) {
      const cx = x[i];
      const cy = y[i];
      const vx = (cx - prevX[i]) * dampingFactor;
      const vy = (cy - prevY[i]) * dampingFactor;

      prevX[i] = cx;
      prevY[i] = cy;

      // Centrifugal swing out from body centerline (x = 0) when spinning/swaying
      const outSign = cx >= 0 ? 1 : -1;
      const centX = outSign * env.centrifugalStrength * (i / nodeCount);

      // Gentle stiffness return toward rest direction rotated by rootRotRad
      const restTheta = chain.rootRotRad + chain.restAngleRad[i - 1];
      const targetX = x[i - 1] - Math.sin(restTheta) * segmentLengths[i - 1];
      const targetY = y[i - 1] + Math.cos(restTheta) * segmentLengths[i - 1];
      const stiffPull = config.stiffness * 180;

      const ax = baseAccelX + centX + (targetX - cx) * stiffPull;
      const ay = accelY + windAccelY + (targetY - cy) * stiffPull;

      x[i] = cx + vx + ax * hSq;
      y[i] = cy + vy + ay * hSq;
    }

    // 2. Distance constraints + 3% max stretch clamp (3 relaxation iterations)
    for (let iter = 0; iter < 3; iter++) {
      x[0] = chain.rootX;
      y[0] = chain.rootY;

      for (let i = 0; i < nodeCount - 1; i++) {
        const dx = x[i + 1] - x[i];
        const dy = y[i + 1] - y[i];
        const dist = Math.hypot(dx, dy) || 1e-4;
        const targetLen = segmentLengths[i];

        // Limit stretch strictly within +-3%
        const clampedTarget = Math.max(
          targetLen * 0.97,
          Math.min(targetLen * 1.03, dist)
        );
        const corr = (dist - targetLen) / dist;
        if (i === 0) {
          x[i + 1] -= dx * corr;
          y[i + 1] -= dy * corr;
        } else {
          x[i] += dx * corr * 0.25;
          y[i] += dy * corr * 0.25;
          x[i + 1] -= dx * corr * 0.75;
          y[i + 1] -= dy * corr * 0.75;
        }

        // Enforce hard <=3% stretch envelope on final pass
        if (iter === 2 && Math.abs(dist - clampedTarget) > 0.01) {
          const ndx = x[i + 1] - x[i];
          const ndy = y[i + 1] - y[i];
          const nd = Math.hypot(ndx, ndy) || 1e-4;
          if (nd > targetLen * 1.03) {
            const s = (targetLen * 1.03) / nd;
            x[i + 1] = x[i] + ndx * s;
            y[i + 1] = y[i] + ndy * s;
          }
        }
      }

      env.applyColliders?.(chain);
    }
  }

  // 3. Convert segment positions back to per-joint additive angles in degrees
  const maxDeg = config.maxAngleDeg;
  let parentAccumWorldRot = chain.rootRotRad;

  for (let i = 0; i < nodeCount - 1; i++) {
    const dx = x[i + 1] - x[i];
    const dy = y[i + 1] - y[i];
    const segWorldAngle = Math.atan2(-dx, dy);
    const expectedAngle = parentAccumWorldRot + chain.restAngleRad[i];

    let deltaRad = segWorldAngle - expectedAngle;
    while (deltaRad > Math.PI) deltaRad -= Math.PI * 2;
    while (deltaRad < -Math.PI) deltaRad += Math.PI * 2;

    const deltaDeg = Math.max(-maxDeg, Math.min(maxDeg, (deltaRad * 180) / Math.PI));
    chain.outDeltaAnglesDeg[i] = Math.abs(deltaDeg) < 0.01 ? 0 : deltaDeg;
    parentAccumWorldRot = segWorldAngle;
  }

  chain.prevRootX = chain.rootX;
  chain.prevRootY = chain.rootY;
}
