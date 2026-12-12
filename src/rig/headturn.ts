import type { Sprite } from 'pixi.js';
import type { HeadTurnParams } from '../types/rig';

export interface HeadTurnLayerRefs {
  headBase: Sprite | null;
  jaw: Sprite | null;
  earL: Sprite | null;
  earR: Sprite | null;
  headsetCupL: Sprite | null;
  headsetCupR: Sprite | null;
  headsetBand: Sprite | null;
  hairBack: Sprite | null;
  hairSideL: Sprite[];
  hairSideR: Sprite[];
  hairFront: Sprite[];
  faceInner: Sprite[];
  nose: Sprite | null;
  mouth: Sprite[];
  brows: Sprite[];
  blush: Sprite[];
  basePos: Map<Sprite, { x: number; y: number; scaleX: number; scaleY: number }>;
}

const FACE_MAX_SHIFT_X = 42; // ~14% of ~300px face width
const FACE_MAX_SHIFT_Y = 18;

/**
 * Applies fake-3D head yaw (-1..1) and pitch (-1..1) by shifting internal
 * face layers, squashing face width down to 0.94, and counter-moving
 * ears/hair in parallax. Zero allocations per frame.
 */
export function applyHeadTurnParallax(
  refs: HeadTurnLayerRefs,
  params: HeadTurnParams
): void {
  const yaw = Math.max(-1, Math.min(1, params.yaw));
  const pitch = Math.max(-1, Math.min(1, params.pitch));
  const absYaw = Math.abs(yaw);

  const faceScaleX = 1 - absYaw * 0.06; // down to 0.94
  const faceScaleY = 1 - Math.abs(pitch) * 0.03;

  if (refs.headBase) {
    const bp = refs.basePos.get(refs.headBase);
    if (bp) {
      refs.headBase.scale.set(bp.scaleX * faceScaleX, bp.scaleY * faceScaleY);
      refs.headBase.position.set(bp.x + yaw * 4, bp.y + pitch * 3);
    }
  }

  if (refs.jaw) {
    const bp = refs.basePos.get(refs.jaw);
    if (bp) {
      refs.jaw.scale.set(bp.scaleX * faceScaleX, bp.scaleY * faceScaleY);
      refs.jaw.position.set(bp.x + yaw * 6, bp.y + pitch * 5);
    }
  }

  // Internal facial features shift in yaw direction
  const featureShiftX = yaw * FACE_MAX_SHIFT_X;
  const featureShiftY = pitch * FACE_MAX_SHIFT_Y;

  for (let i = 0; i < refs.faceInner.length; i++) {
    const s = refs.faceInner[i];
    const bp = refs.basePos.get(s);
    if (!bp) continue;
    s.position.set(bp.x + featureShiftX, bp.y + featureShiftY);
    s.scale.set(bp.scaleX * (1 - absYaw * 0.05), bp.scaleY);
  }

  if (refs.nose) {
    const bp = refs.basePos.get(refs.nose);
    if (bp) {
      // Nose protrudes slightly further for convincing 2.5D depth
      refs.nose.position.set(bp.x + featureShiftX * 1.18, bp.y + featureShiftY * 1.12);
    }
  }

  for (let i = 0; i < refs.mouth.length; i++) {
    const s = refs.mouth[i];
    const bp = refs.basePos.get(s);
    if (!bp) continue;
    s.position.set(bp.x + featureShiftX * 0.95, bp.y + featureShiftY * 1.06);
    s.scale.set(bp.scaleX * (1 - absYaw * 0.06), bp.scaleY);
  }

  for (let i = 0; i < refs.brows.length; i++) {
    const s = refs.brows[i];
    const bp = refs.basePos.get(s);
    if (!bp) continue;
    s.position.set(bp.x + featureShiftX * 0.96, bp.y + featureShiftY * 0.88);
  }

  for (let i = 0; i < refs.blush.length; i++) {
    const s = refs.blush[i];
    const bp = refs.basePos.get(s);
    if (!bp) continue;
    s.position.set(bp.x + featureShiftX * 0.9, bp.y + featureShiftY * 0.95);
  }

  // Opposite parallax on back hair & far ear/headset cup
  if (refs.hairBack) {
    const bp = refs.basePos.get(refs.hairBack);
    if (bp) {
      refs.hairBack.position.set(bp.x - yaw * 24, bp.y - pitch * 10);
    }
  }

  if (refs.earL) {
    const bp = refs.basePos.get(refs.earL);
    if (bp) {
      refs.earL.position.set(bp.x - yaw * 14, bp.y - pitch * 6);
      refs.earL.alpha = yaw > 0.3 ? Math.max(0.4, 1 - (yaw - 0.3) * 0.7) : 1;
    }
  }

  if (refs.earR) {
    const bp = refs.basePos.get(refs.earR);
    if (bp) {
      refs.earR.position.set(bp.x - yaw * 14, bp.y - pitch * 6);
      refs.earR.alpha = yaw < -0.3 ? Math.max(0.4, 1 - (-yaw - 0.3) * 0.7) : 1;
    }
  }

  if (refs.headsetCupL) {
    const bp = refs.basePos.get(refs.headsetCupL);
    if (bp) {
      refs.headsetCupL.position.set(bp.x - yaw * 14, bp.y - pitch * 6);
    }
  }

  if (refs.headsetCupR) {
    const bp = refs.basePos.get(refs.headsetCupR);
    if (bp) {
      refs.headsetCupR.position.set(bp.x - yaw * 14, bp.y - pitch * 6);
    }
  }

  if (refs.headsetBand) {
    const bp = refs.basePos.get(refs.headsetBand);
    if (bp) {
      refs.headsetBand.position.set(bp.x + yaw * 8, bp.y - pitch * 8);
      refs.headsetBand.scale.set(bp.scaleX * faceScaleX, bp.scaleY);
    }
  }

  // Side hair parallax: near side shifts forward slightly, far side tucks inward
  for (let i = 0; i < refs.hairSideL.length; i++) {
    const s = refs.hairSideL[i];
    const bp = refs.basePos.get(s);
    if (!bp) continue;
    s.position.set(bp.x + yaw * 14, bp.y + pitch * 4);
    s.scale.set(bp.scaleX * (1 - Math.max(0, yaw) * 0.14), bp.scaleY);
  }

  for (let i = 0; i < refs.hairSideR.length; i++) {
    const s = refs.hairSideR[i];
    const bp = refs.basePos.get(s);
    if (!bp) continue;
    s.position.set(bp.x + yaw * 14, bp.y + pitch * 4);
    s.scale.set(bp.scaleX * (1 - Math.max(0, -yaw) * 0.14), bp.scaleY);
  }

  for (let i = 0; i < refs.hairFront.length; i++) {
    const s = refs.hairFront[i];
    const bp = refs.basePos.get(s);
    if (!bp) continue;
    s.position.set(bp.x + yaw * 20, bp.y - pitch * 6);
  }
}
