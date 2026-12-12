import type { VerletChainState } from './verlet';

export interface CircleCollider {
  x: number;
  y: number;
  r: number;
}

export interface PhysicsColliderState {
  shoulderL: CircleCollider;
  shoulderR: CircleCollider;
  legLimitLx: number;
  legLimitRx: number;
}

export function createPhysicsColliderState(): PhysicsColliderState {
  return {
    shoulderL: { x: 248, y: -2653.2, r: 92 },
    shoulderR: { x: -248, y: -2653.2, r: 92 },
    legLimitLx: 92,
    legLimitRx: -92,
  };
}

/**
 * Collision-lite enforcement:
 * - Hair nodes are pushed outside left/right shoulder circle colliders.
 * - Gown front panel nodes are kept outside leg boundaries so fabric pushes outward
 *   instead of cutting through thighs/calves.
 */
export function applyChainColliders(
  chain: VerletChainState,
  col: PhysicsColliderState
): void {
  const { config, nodeCount, x, y } = chain;

  if (config.isHair) {
    for (let i = 1; i < nodeCount; i++) {
      // Check Left shoulder
      const dxL = x[i] - col.shoulderL.x;
      const dyL = y[i] - col.shoulderL.y;
      const dL = Math.hypot(dxL, dyL);
      if (dL < col.shoulderL.r && dL > 1e-4) {
        const push = col.shoulderL.r / dL;
        x[i] = col.shoulderL.x + dxL * push;
        y[i] = col.shoulderL.y + dyL * push;
      }

      // Check Right shoulder
      const dxR = x[i] - col.shoulderR.x;
      const dyR = y[i] - col.shoulderR.y;
      const dR = Math.hypot(dxR, dyR);
      if (dR < col.shoulderR.r && dR > 1e-4) {
        const push = col.shoulderR.r / dR;
        x[i] = col.shoulderR.x + dxR * push;
        y[i] = col.shoulderR.y + dyR * push;
      }
    }
  }

  if (config.isGownFrontSide === 'L') {
    for (let i = 1; i < nodeCount; i++) {
      if (x[i] < col.legLimitLx) {
        x[i] = col.legLimitLx;
      }
    }
  } else if (config.isGownFrontSide === 'R') {
    for (let i = 1; i < nodeCount; i++) {
      if (x[i] > col.legLimitRx) {
        x[i] = col.legLimitRx;
      }
    }
  }
}
