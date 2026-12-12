import { Container, Graphics, MeshPlane, Sprite } from 'pixi.js';
import type { OpuRigController } from '../rig/index.ts';
import type { RigBoneNode, RigSkeletonInstance } from '../rig/skeleton.ts';
import type { BoneName, OpuBody } from '../types/rig.ts';
import { BlinkController, type SpecialEyeAction } from './blink.ts';
import { GazeController } from './gaze.ts';
import { MicroExpressionController, type MicroExpressionName } from './micro.ts';
import {
  ALL_FACE_PARAMS,
  FACE_PARAM_DEFS,
  FaceParamBank,
  clampFaceParam,
  type EmotionName,
  type FaceParamName,
  type GazeMode,
} from './params.ts';
import {
  EmotionController,
  type EmotionBodyHint,
  type EmotionSetOptions,
} from './presets.ts';

export const MAX_FACE_DT_SEC = 1 / 20; // Clamped to 1/20 s per spec

export interface VisemeMouthShape {
  mouthOpen: number;
  mouthWidth: number;
  pucker: number;
  teethShow: number;
  tongueShow: number;
  lowerLipDrop: number;
  lipPress: number;
}

interface BaseSpriteState {
  sprite: Sprite;
  x: number;
  y: number;
  sx: number;
  sy: number;
  rot: number;
  alpha: number;
}

interface BrowMeshBind {
  plane: MeshPlane;
  baseData: Float32Array;
  baseY: number;
  width: number;
  height: number;
  isLeft: boolean;
}

export interface FaceRig {
  attachSkeleton(skeleton: RigSkeletonInstance | null): void;
  setParam(name: FaceParamName, val: number): void;
  snapParam(name: FaceParamName, val: number): void;
  getParam(name: FaceParamName): number;
  getTargetParam(name: FaceParamName): number;
  resetParams(): void;
  setManualOverride(on: boolean): void;
  isManualOverride(): boolean;
  setEmotion(name: EmotionName, opts?: EmotionSetOptions): void;
  setEmotionMix(weights: Partial<Record<EmotionName, number>>, opts?: { duration?: number }): void;
  returnToNeutral(opts?: { duration?: number }): void;
  getDominantEmotion(): EmotionName;
  getDominantIntensity(): number;
  getBodyHint(): EmotionBodyHint;
  triggerMicro(name: MicroExpressionName): void;
  setAutoAsymmetry(on: boolean): void;
  isAutoAsymmetry(): boolean;
  triggerBlink(): void;
  triggerSpecialEye(action: SpecialEyeAction): void;
  setGazeMode(mode: GazeMode): void;
  lookAt(x: number, y: number): void;
  releaseLook(): void;
  setListening(on: boolean): void;
  setIdle(on: boolean): void;
  setSpeakingStats(speechWeight: number, emphasisPulse: number, viseme: VisemeMouthShape): void;
  getMissingWarnings(): string[];
  step(dtSec: number): void;
  destroy(): void;
}

export function createFaceRig(
  body: OpuBody | OpuRigController,
  initialSkeleton: RigSkeletonInstance | null = null,
  seed = 2026
): FaceRig {
  const bank = new FaceParamBank();
  const emotions = new EmotionController();
  const micro = new MicroExpressionController(seed);
  const blink = new BlinkController(seed);
  const gaze = new GazeController(seed);

  let skeleton: RigSkeletonInstance | null = null;
  let manualOverride = false;
  let isListening = false;
  let isIdle = true;
  let elapsedSec = 0;

  // Speech mouth overlay state (written from LipSyncEngine without allocation)
  let speechWeight = 0;
  let speechEmphasis = 0;
  const activeViseme: VisemeMouthShape = {
    mouthOpen: 0,
    mouthWidth: 0,
    pucker: 0,
    teethShow: 0,
    tongueShow: 0,
    lowerLipDrop: 0,
    lipPress: 0,
  };

  // Yawn timer for sleepy state
  let nextYawnTimer = 14;
  let yawnElapsed = -1;

  // Throttled head forwarding to avoid spamming STEP 2 body API
  let lastForwardedYaw = 0;
  let lastForwardedPitch = 0;
  let lastForwardedRoll = 0;

  // Scene node bindings & reusable caches
  const missingWarnings: string[] = [];
  const warnedSet = new Set<string>();
  const warnOnce = (layer: string, feature: string) => {
    const key = `${layer}:${feature}`;
    if (warnedSet.has(key)) return;
    warnedSet.add(key);
    const msg = `[OPU FaceRig] Missing face layer "${layer}" — disabling ${feature}.`;
    missingWarnings.push(msg);
    console.warn(msg);
  };

  const baseSprites = new Map<string, BaseSpriteState>();
  const recordSprite = (sk: RigSkeletonInstance, name: string, feature: string): BaseSpriteState | null => {
    const sp = sk.spritesByLayer.get(name);
    if (!sp) {
      warnOnce(name, feature);
      return null;
    }
    const st: BaseSpriteState = {
      sprite: sp,
      x: sp.position.x,
      y: sp.position.y,
      sx: sp.scale.x,
      sy: sp.scale.y,
      rot: sp.rotation,
      alpha: sp.alpha,
    };
    baseSprites.set(name, st);
    return st;
  };

  // Dynamic PixiJS nodes built on attachSkeleton (destroyed on detach)
  let faceOverlayContainer: Container | null = null;
  let eyeMaskL: Graphics | null = null;
  let eyeMaskR: Graphics | null = null;
  let tearGfxL: Graphics | null = null;
  let tearGfxR: Graphics | null = null;
  let browMeshL: BrowMeshBind | null = null;
  let browMeshR: BrowMeshBind | null = null;

  // Procedural Bezier mouth + clipped cavity
  let mouthGroup: Container | null = null;
  let mouthCavityMask: Graphics | null = null;
  let mouthInnerGfx: Graphics | null = null;
  let mouthLipGfx: Graphics | null = null;

  // Bound sprite refs
  let eyeWhiteL: BaseSpriteState | null = null;
  let eyeWhiteR: BaseSpriteState | null = null;
  let irisL: BaseSpriteState | null = null;
  let irisR: BaseSpriteState | null = null;
  let pupilL: BaseSpriteState | null = null;
  let pupilR: BaseSpriteState | null = null;
  let highlightL: BaseSpriteState | null = null;
  let highlightR: BaseSpriteState | null = null;
  let upperLidL: BaseSpriteState | null = null;
  let upperLidR: BaseSpriteState | null = null;
  let lowerLidL: BaseSpriteState | null = null;
  let lowerLidR: BaseSpriteState | null = null;
  let lashesL: BaseSpriteState | null = null;
  let lashesR: BaseSpriteState | null = null;
  let creaseL: BaseSpriteState | null = null;
  let creaseR: BaseSpriteState | null = null;
  let eyebrowL: BaseSpriteState | null = null;
  let eyebrowR: BaseSpriteState | null = null;
  let blushL: BaseSpriteState | null = null;
  let blushR: BaseSpriteState | null = null;
  let noseRef: BaseSpriteState | null = null;
  let headBaseRef: BaseSpriteState | null = null;
  let jawRef: BaseSpriteState | null = null;
  let mouthClosedRef: BaseSpriteState | null = null;
  let mouthBaseRef: BaseSpriteState | null = null;
  let teethUpperRef: BaseSpriteState | null = null;
  let teethLowerRef: BaseSpriteState | null = null;
  let tongueRef: BaseSpriteState | null = null;
  let eyeGlowL: Sprite | null = null;
  let eyeGlowR: Sprite | null = null;

  const detachDynamicNodes = () => {
    if (eyeWhiteL) eyeWhiteL.sprite.mask = null;
    if (eyeWhiteR) eyeWhiteR.sprite.mask = null;
    if (eyebrowL) eyebrowL.sprite.visible = true;
    if (eyebrowR) eyebrowR.sprite.visible = true;
    if (faceOverlayContainer) {
      faceOverlayContainer.destroy({ children: true });
      faceOverlayContainer = null;
    }
    eyeMaskL = null;
    eyeMaskR = null;
    tearGfxL = null;
    tearGfxR = null;
    browMeshL = null;
    browMeshR = null;
    mouthGroup = null;
    mouthCavityMask = null;
    mouthInnerGfx = null;
    mouthLipGfx = null;
    baseSprites.clear();
  };

  const attachSkeleton = (sk: RigSkeletonInstance | null) => {
    detachDynamicNodes();
    skeleton = sk;
    if (!sk) return;

    eyeWhiteL = recordSprite(sk, 'eye_white_L', 'left sclera mask');
    eyeWhiteR = recordSprite(sk, 'eye_white_R', 'right sclera mask');
    irisL = recordSprite(sk, 'iris_L', 'left iris gaze');
    irisR = recordSprite(sk, 'iris_R', 'right iris gaze');
    pupilL = recordSprite(sk, 'pupil_L', 'left pupil reaction');
    pupilR = recordSprite(sk, 'pupil_R', 'right pupil reaction');
    highlightL = recordSprite(sk, 'highlight_L', 'left specular light lock');
    highlightR = recordSprite(sk, 'highlight_R', 'right specular light lock');
    upperLidL = recordSprite(sk, 'upper_lid_L', 'left blink lid');
    upperLidR = recordSprite(sk, 'upper_lid_R', 'right blink lid');
    lowerLidL = recordSprite(sk, 'lower_lid_L', 'left cheek squint');
    lowerLidR = recordSprite(sk, 'lower_lid_R', 'right cheek squint');
    lashesL = recordSprite(sk, 'lashes_L', 'left eyelashes');
    lashesR = recordSprite(sk, 'lashes_R', 'right eyelashes');
    creaseL = recordSprite(sk, 'crease_L', 'left eyelid crease');
    creaseR = recordSprite(sk, 'crease_R', 'right eyelid crease');
    eyebrowL = recordSprite(sk, 'eyebrow_L', 'left eyebrow');
    eyebrowR = recordSprite(sk, 'eyebrow_R', 'right eyebrow');
    blushL = recordSprite(sk, 'blush_L', 'left blush');
    blushR = recordSprite(sk, 'blush_R', 'right blush');
    noseRef = recordSprite(sk, 'nose', 'nose scrunch');
    headBaseRef = recordSprite(sk, 'head_base', 'cheek puff scale');
    jawRef = recordSprite(sk, 'jaw', 'jaw drop');
    mouthClosedRef = recordSprite(sk, 'mouth_closed', 'neutral closed smile');
    mouthBaseRef = recordSprite(sk, 'mouth_base', 'inner mouth base');
    teethUpperRef = recordSprite(sk, 'teeth_upper', 'upper teeth');
    teethLowerRef = recordSprite(sk, 'teeth_lower', 'lower teeth');
    tongueRef = recordSprite(sk, 'tongue', 'tongue');
    eyeGlowL = sk.spritesByLayer.get('iris_L_glow') ?? null;
    eyeGlowR = sk.spritesByLayer.get('iris_R_glow') ?? null;

    const headNode: RigBoneNode = sk.bones.head;
    const jawNode: RigBoneNode = sk.bones.jaw;

    const overlay = new Container();
    overlay.label = 'face_rig_dynamic_overlay';
    overlay.zIndex = 128.6;
    headNode.container.addChild(overlay);
    faceOverlayContainer = overlay;

    // 1. Eye aperture masks so iris never exits sclera
    if (eyeWhiteL) {
      eyeMaskL = new Graphics();
      eyeMaskL.position.set(eyeWhiteL.x, eyeWhiteL.y);
      headNode.container.addChild(eyeMaskL);
      eyeWhiteL.sprite.mask = eyeMaskL;
      if (irisL) irisL.sprite.mask = eyeMaskL;
      if (pupilL) pupilL.sprite.mask = eyeMaskL;
      if (highlightL) highlightL.sprite.mask = eyeMaskL;

      tearGfxL = new Graphics();
      tearGfxL.position.set(eyeWhiteL.x, eyeWhiteL.y + 20);
      tearGfxL.zIndex = 124.5;
      headNode.container.addChild(tearGfxL);
      sk.renderLayer.attach(tearGfxL);
    }

    if (eyeWhiteR) {
      eyeMaskR = new Graphics();
      eyeMaskR.position.set(eyeWhiteR.x, eyeWhiteR.y);
      headNode.container.addChild(eyeMaskR);
      eyeWhiteR.sprite.mask = eyeMaskR;
      if (irisR) irisR.sprite.mask = eyeMaskR;
      if (pupilR) pupilR.sprite.mask = eyeMaskR;
      if (highlightR) highlightR.sprite.mask = eyeMaskR;

      tearGfxR = new Graphics();
      tearGfxR.position.set(eyeWhiteR.x, eyeWhiteR.y + 20);
      tearGfxR.zIndex = 124.5;
      headNode.container.addChild(tearGfxR);
      sk.renderLayer.attach(tearGfxR);
    }

    // 2. 3-point deformable MeshPlane for eyebrows (inner / middle / outer bend)
    const buildBrowMesh = (ref: BaseSpriteState | null, isLeft: boolean): BrowMeshBind | null => {
      if (!ref || !ref.sprite.texture) return null;
      const plane = new MeshPlane({
        texture: ref.sprite.texture,
        verticesX: 3,
        verticesY: 2,
      });
      plane.eventMode = 'none';
      plane.interactive = false;
      plane.pivot.set(ref.sprite.pivot.x, ref.sprite.pivot.y);
      plane.position.set(ref.x, ref.y);
      plane.zIndex = ref.sprite.zIndex;
      headNode.container.addChild(plane);
      sk.renderLayer.attach(plane);
      ref.sprite.visible = false;

      const attr = plane.geometry.getAttribute('aPosition');
      const baseData = new Float32Array(attr.buffer.data);
      return {
        plane,
        baseData,
        baseY: ref.y,
        width: ref.sprite.texture.width,
        height: ref.sprite.texture.height,
        isLeft,
      };
    };

    browMeshL = buildBrowMesh(eyebrowL, true);
    browMeshR = buildBrowMesh(eyebrowR, false);

    // 3. Procedural Bezier Mouth + Clipped Interior (inside jaw container so it follows jaw drop)
    const mGroup = new Container();
    mGroup.label = 'procedural_bezier_mouth';
    const baseMouthPos = mouthClosedRef ?? mouthBaseRef;
    mGroup.position.set(baseMouthPos?.x ?? 0, baseMouthPos?.y ?? 10.8);
    mGroup.zIndex = 130.6;
    jawNode.container.addChild(mGroup);
    sk.renderLayer.attach(mGroup);
    mouthGroup = mGroup;

    mouthInnerGfx = new Graphics();
    mouthInnerGfx.zIndex = 130.7;
    mGroup.addChild(mouthInnerGfx);
    sk.renderLayer.attach(mouthInnerGfx);

    mouthCavityMask = new Graphics();
    mGroup.addChild(mouthCavityMask);

    // Clip STEP 1 teeth & tongue inside procedural cavity mask when present
    if (teethUpperRef) {
      teethUpperRef.sprite.mask = mouthCavityMask;
    }
    if (teethLowerRef) {
      teethLowerRef.sprite.mask = mouthCavityMask;
    }
    if (tongueRef) {
      tongueRef.sprite.mask = mouthCavityMask;
    }

    mouthLipGfx = new Graphics();
    mouthLipGfx.zIndex = 133.5;
    mGroup.addChild(mouthLipGfx);
    sk.renderLayer.attach(mouthLipGfx);
  };

  if (initialSkeleton) {
    attachSkeleton(initialSkeleton);
  }

  const applyVisualsToSkeleton = () => {
    if (!skeleton) return;

    const lidL = bank.get('lidOpen_L');
    const lidR = bank.get('lidOpen_R');
    const upperCurve = bank.get('upperLidCurve');
    const lowRaiseL = bank.get('lowerLidRaise_L');
    const lowRaiseR = bank.get('lowerLidRaise_R');
    const lx = bank.get('lookX');
    const ly = bank.get('lookY');
    const pupilScale = bank.get('pupilSize');
    const iGlow = bank.get('irisGlow');

    const bRaiseL = bank.get('browRaise_L');
    const bRaiseR = bank.get('browRaise_R');
    const bInnerL = bank.get('browInner_L');
    const bInnerR = bank.get('browInner_R');
    const bOuterL = bank.get('browOuter_L');
    const bOuterR = bank.get('browOuter_R');
    const bAngleL = bank.get('browAngle_L');
    const bAngleR = bank.get('browAngle_R');

    const mOpen = bank.get('mouthOpen');
    const mWidth = bank.get('mouthWidth');
    const cUpL = bank.get('cornerUp_L');
    const cUpR = bank.get('cornerUp_R');
    const uLipRaise = bank.get('upperLipRaise');
    const lLipDrop = bank.get('lowerLipDrop');
    const pucker = bank.get('pucker');
    const teethShow = bank.get('teethShow');
    const tongueShow = bank.get('tongueShow');
    const jawDrop = bank.get('jawDrop');
    const lipPress = bank.get('lipPress');
    const lipBite = bank.get('lipBite');

    const blush = bank.get('blush');
    const cheekRaise = bank.get('cheekRaise');
    const cheekPuff = bank.get('cheekPuff');
    const noseScrunch = bank.get('noseScrunch');

    // --- 1. Eyes ---
    const updateEyeSide = (
      side: 'L' | 'R',
      lid: number,
      lowRaise: number,
      whiteRef: BaseSpriteState | null,
      maskGfx: Graphics | null,
      irisRef: BaseSpriteState | null,
      pupilRef: BaseSpriteState | null,
      hiRef: BaseSpriteState | null,
      uLidRef: BaseSpriteState | null,
      lLidRef: BaseSpriteState | null,
      lashRef: BaseSpriteState | null,
      crsRef: BaseSpriteState | null,
      glowSp: Sprite | null,
      tearGfx: Graphics | null
    ) => {
      // Lower lid lifts from cheekRaise + lowerLidRaise
      const effLower = Math.min(1, lowRaise + cheekRaise * 0.45);
      const aperture = Math.max(0.03, lid - effLower * 0.28);

      // Ellipse eye mask keeping iris strictly inside sclera
      if (maskGfx && whiteRef) {
        const rx = 54;
        const ry = Math.max(2, 39 * aperture);
        const topShift = (1 - lid) * 18;
        const botShift = -effLower * 10;
        maskGfx.clear();
        maskGfx.ellipse(0, topShift + botShift, rx, ry).fill({ color: 0xffffff });
        whiteRef.sprite.scale.set(1, Math.max(0.15, aperture));
        whiteRef.sprite.position.set(whiteRef.x, whiteRef.y + topShift * 0.45);
      }

      // Elliptical iris clamp so it never escapes sclera edges
      const maxDx = 19;
      const maxDy = 14 * Math.max(0.25, aperture);
      const normMag = Math.hypot(lx, ly);
      const cx = normMag > 1 ? lx / normMag : lx;
      const cy = normMag > 1 ? ly / normMag : ly;
      const irisDx = cx * maxDx;
      const irisDy = -cy * maxDy;

      if (irisRef) {
        irisRef.sprite.position.set(irisRef.x + irisDx, irisRef.y + irisDy);
      }
      if (pupilRef) {
        pupilRef.sprite.position.set(pupilRef.x + irisDx, pupilRef.y + irisDy);
        pupilRef.sprite.scale.set(pupilScale);
      }
      if (hiRef) {
        // Highlights track directional upper-left light (only ~18% iris follow)
        hiRef.sprite.position.set(hiRef.x + irisDx * 0.18, hiRef.y + irisDy * 0.18);
      }
      if (glowSp) {
        glowSp.alpha = 0.2 + iGlow * 0.75;
      }

      // Upper lid + lashes + crease descend smoothly as lidOpen approaches 0
      const lidDropY = (1 - lid) * 44;
      const curveTilt = upperCurve * (side === 'L' ? 0.08 : -0.08);
      if (uLidRef) {
        uLidRef.sprite.position.set(uLidRef.x, uLidRef.y + lidDropY);
        uLidRef.sprite.scale.set(1, 1 + (1 - lid) * 0.45);
        uLidRef.sprite.rotation = uLidRef.rot + curveTilt;
      }
      if (lashRef) {
        lashRef.sprite.position.set(lashRef.x, lashRef.y + lidDropY);
        lashRef.sprite.scale.set(1, Math.max(0.35, lid));
        lashRef.sprite.rotation = lashRef.rot + curveTilt;
      }
      if (crsRef) {
        crsRef.sprite.position.set(crsRef.x, crsRef.y + lidDropY * 0.65);
        crsRef.sprite.alpha = Math.max(0.25, lid);
      }
      if (lLidRef) {
        lLidRef.sprite.position.set(lLidRef.x, lLidRef.y - effLower * 14);
      }
      if (tearGfx) {
        tearGfx.clear();
        const ts = blink.output.tearShine;
        if (ts > 0.02) {
          tearGfx
            .ellipse(0, -effLower * 8, 28, 4.5)
            .fill({ color: 0xb8f8ff, alpha: ts * 0.72 });
          tearGfx
            .circle(side === 'L' ? 14 : -14, -effLower * 8 + 1, 3.2)
            .fill({ color: 0xffffff, alpha: ts * 0.9 });
        }
      }
    };

    updateEyeSide(
      'L',
      lidL,
      lowRaiseL,
      eyeWhiteL,
      eyeMaskL,
      irisL,
      pupilL,
      highlightL,
      upperLidL,
      lowerLidL,
      lashesL,
      creaseL,
      eyeGlowL,
      tearGfxL
    );
    updateEyeSide(
      'R',
      lidR,
      lowRaiseR,
      eyeWhiteR,
      eyeMaskR,
      irisR,
      pupilR,
      highlightR,
      upperLidR,
      lowerLidR,
      lashesR,
      creaseR,
      eyeGlowR,
      tearGfxR
    );

    // --- 2. 3-Point Deformable Eyebrows ---
    const updateBrow = (
      bind: BrowMeshBind | null,
      raise: number,
      inner: number,
      outer: number,
      angle: number
    ) => {
      if (!bind) return;
      const baseLiftY = -raise * 22;
      bind.plane.position.y = bind.baseY + baseLiftY;

      // Modify 3x2 grid vertices directly (no allocation):
      // cols 0,1,2 correspond to x across texture width; for Left brow inner is col 0, outer col 2; reversed for Right
      const attr = bind.plane.geometry.getAttribute('aPosition');
      const data = attr.buffer.data;
      const innerOffsetY = (-inner - angle * 0.75) * 16;
      const midOffsetY = (-inner * 0.35 - outer * 0.35) * 14;
      const outerOffsetY = (-outer + angle * 0.55) * 16;

      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 3; col++) {
          const vIdx = (row * 3 + col) * 2;
          const logicalCol = bind.isLeft ? col : 2 - col;
          const dy = logicalCol === 0 ? innerOffsetY : logicalCol === 1 ? midOffsetY : outerOffsetY;
          data[vIdx] = bind.baseData[vIdx];
          data[vIdx + 1] = bind.baseData[vIdx + 1] + dy;
        }
      }
      attr.buffer.update();
    };

    updateBrow(browMeshL, bRaiseL, bInnerL, bOuterL, bAngleL);
    updateBrow(browMeshR, bRaiseR, bInnerR, bOuterR, bAngleR);

    // --- 3. Blush, Cheeks & Nose ---
    const effBlush = Math.min(1, blush + cheekRaise * 0.2);
    if (blushL) {
      blushL.sprite.alpha = effBlush;
      blushL.sprite.position.y = blushL.y - cheekRaise * 10;
      blushL.sprite.scale.set(1 + cheekPuff * 0.14);
    }
    if (blushR) {
      blushR.sprite.alpha = effBlush;
      blushR.sprite.position.y = blushR.y - cheekRaise * 10;
      blushR.sprite.scale.set(1 + cheekPuff * 0.14);
    }
    if (noseRef) {
      noseRef.sprite.position.y = noseRef.y - noseScrunch * 8;
      noseRef.sprite.scale.set(1 + noseScrunch * 0.08, 1 - noseScrunch * 0.07);
    }
    if (headBaseRef) {
      headBaseRef.sprite.scale.set(1 + cheekPuff * 0.045, 1 + cheekPuff * 0.015);
    }

    // --- 4. Jaw & Procedural Bezier Mouth ---
    const jawOffsetY = (jawDrop * 0.75 + mOpen * 0.35) * 20;
    if (jawRef) {
      jawRef.sprite.position.y = jawRef.y + jawOffsetY * 0.55;
    }

    const useProceduralMouth =
      mOpen > 0.03 ||
      pucker > 0.05 ||
      lipPress > 0.06 ||
      lipBite > 0.05 ||
      teethShow > 0.08 ||
      tongueShow > 0.08 ||
      lLipDrop > 0.05 ||
      uLipRaise > 0.05 ||
      Math.abs(mWidth) > 0.06 ||
      cUpL < 0.05 ||
      cUpR < 0.05 ||
      Math.abs(cUpL - cUpR) > 0.12;

    if (mouthClosedRef) {
      mouthClosedRef.sprite.visible = !useProceduralMouth;
      if (!useProceduralMouth) {
        const avgCorner = (cUpL + cUpR) * 0.5;
        mouthClosedRef.sprite.scale.set(1 + mWidth * 0.18, 0.9 + avgCorner * 0.25);
        mouthClosedRef.sprite.position.y = mouthClosedRef.y - avgCorner * 3;
      }
    }

    if (mouthBaseRef) {
      mouthBaseRef.sprite.visible = false; // Replaced smoothly by procedural Bezier cavity
    }

    if (mouthGroup && mouthCavityMask && mouthInnerGfx && mouthLipGfx) {
      mouthGroup.visible = useProceduralMouth;
      mouthCavityMask.clear();
      mouthInnerGfx.clear();
      mouthLipGfx.clear();

      if (useProceduralMouth) {
        const halfW = (34 + mWidth * 15) * (1 - pucker * 0.42);
        const cornerYL = -cUpL * 11 + mOpen * 2;
        const cornerYR = -cUpR * 11 + mOpen * 2;
        const upperCenterY = -1.5 - uLipRaise * 7 - mOpen * 6 + lipPress * 3;
        const lowerCenterY =
          1.5 + mOpen * 28 + lLipDrop * 12 + jawDrop * 8 - lipPress * 4 - lipBite * 4;
        const openGap = Math.max(0, lowerCenterY - upperCenterY);

        // Inner cavity & clip mask
        if (openGap > 1.5 && lipPress < 0.85) {
          mouthCavityMask
            .moveTo(-halfW + 3, cornerYL)
            .quadraticCurveTo(0, upperCenterY + 1, halfW - 3, cornerYR)
            .quadraticCurveTo(0, lowerCenterY - 1, -halfW + 3, cornerYL)
            .closePath()
            .fill({ color: 0xffffff });

          mouthInnerGfx
            .moveTo(-halfW + 3, cornerYL)
            .quadraticCurveTo(0, upperCenterY + 1, halfW - 3, cornerYR)
            .quadraticCurveTo(0, lowerCenterY - 1, -halfW + 3, cornerYL)
            .closePath()
            .fill({ color: 0x4b1224 });

          if (teethUpperRef) {
            teethUpperRef.sprite.visible = teethShow > 0.05;
            teethUpperRef.sprite.alpha = Math.min(1, teethShow * 1.15);
            teethUpperRef.sprite.position.set(0, upperCenterY + 6);
            teethUpperRef.sprite.scale.set(0.85 * (1 - pucker * 0.35), 0.72);
          }
          if (teethLowerRef) {
            teethLowerRef.sprite.visible = teethShow > 0.25 && openGap > 9;
            teethLowerRef.sprite.alpha = Math.min(1, teethShow);
            teethLowerRef.sprite.position.set(0, lowerCenterY - 5);
            teethLowerRef.sprite.scale.set(0.78 * (1 - pucker * 0.35), 0.65);
          }
          if (tongueRef) {
            tongueRef.sprite.visible = tongueShow > 0.05 && openGap > 6;
            tongueRef.sprite.alpha = Math.min(1, tongueShow);
            tongueRef.sprite.position.set(0, lowerCenterY - 7 - tongueShow * 5);
            tongueRef.sprite.scale.set(0.95, 0.9);
          }
        } else {
          if (teethUpperRef) teethUpperRef.sprite.visible = false;
          if (teethLowerRef) teethLowerRef.sprite.visible = false;
          if (tongueRef) tongueRef.sprite.visible = false;
        }

        // Upper lip sculpted Bezier contour + cupid's bow
        const bowDip = Math.max(0.8, 2.2 - pucker * 1.2);
        const lipThickness = (3.4 + pucker * 1.8) * (1 - lipPress * 0.35);

        mouthLipGfx
          .moveTo(-halfW, cornerYL)
          .quadraticCurveTo(-halfW * 0.45, upperCenterY - lipThickness, -5, upperCenterY - bowDip)
          .quadraticCurveTo(0, upperCenterY - bowDip * 0.35, 5, upperCenterY - bowDip)
          .quadraticCurveTo(halfW * 0.45, upperCenterY - lipThickness, halfW, cornerYR)
          .quadraticCurveTo(0, upperCenterY + 1.5, -halfW, cornerYL)
          .closePath()
          .fill({ color: 0xf47a8e, alpha: 0.96 });

        // Lower lip sculpted pink/coral highlight fill (pulled in when lipBite > 0)
        const biteIn = lipBite * 4;
        mouthLipGfx
          .moveTo(-halfW + 2, cornerYL + 0.5)
          .quadraticCurveTo(0, lowerCenterY - 1 - biteIn, halfW - 2, cornerYR + 0.5)
          .quadraticCurveTo(
            0,
            lowerCenterY + lipThickness * 1.65 - biteIn,
            -halfW + 2,
            cornerYL + 0.5
          )
          .closePath()
          .fill({ color: 0xfb8ca0, alpha: 0.95 });

        // Subtle lower-lip glossy specular catchlight
        if (openGap < 26) {
          mouthLipGfx
            .ellipse(0, lowerCenterY + lipThickness * 0.65 - biteIn, halfW * 0.32, 1.8)
            .fill({ color: 0xffffff, alpha: 0.45 });
        }

        // Crisp dark-rose lip line
        mouthLipGfx
          .moveTo(-halfW, cornerYL)
          .quadraticCurveTo(0, upperCenterY + 1, halfW, cornerYR)
          .stroke({ color: 0x8f2d47, width: 1.8, alpha: 0.85 });
      } else {
        if (teethUpperRef) teethUpperRef.sprite.visible = false;
        if (teethLowerRef) teethLowerRef.sprite.visible = false;
        if (tongueRef) tongueRef.sprite.visible = false;
      }
    }
  };

  return {
    attachSkeleton,

    setParam(name, val) {
      bank.setTarget(name, val);
    },

    snapParam(name, val) {
      bank.snap(name, val);
      applyVisualsToSkeleton();
    },

    getParam(name) {
      return bank.get(name);
    },

    getTargetParam(name) {
      return bank.getTarget(name);
    },

    resetParams() {
      manualOverride = false;
      bank.resetToNeutral();
      emotions.returnToNeutral({ duration: 0.35 });
    },

    setManualOverride(on) {
      manualOverride = on;
    },

    isManualOverride() {
      return manualOverride;
    },

    setEmotion(name, opts) {
      emotions.setEmotion(name, opts);
      const hint = emotions.getBodyHint();
      gaze.setMode(hint.gaze);
      blink.setTearActive(hint.specialEye === 'tear_up');
      if (hint.specialEye && hint.specialEye !== 'tear_up') {
        blink.triggerSpecial(hint.specialEye);
      }
      if (hint.triggerYawn && yawnElapsed < 0) {
        yawnElapsed = 0;
      }
    },

    setEmotionMix(weights, opts) {
      emotions.setEmotionMix(weights, opts);
      const hint = emotions.getBodyHint();
      gaze.setMode(hint.gaze);
      blink.setTearActive(hint.specialEye === 'tear_up');
    },

    returnToNeutral(opts) {
      emotions.returnToNeutral(opts);
      gaze.setMode('user');
      blink.setTearActive(false);
    },

    getDominantEmotion() {
      return emotions.getDominantEmotion();
    },

    getDominantIntensity() {
      return emotions.getDominantIntensity();
    },

    getBodyHint() {
      return emotions.getBodyHint();
    },

    triggerMicro(name) {
      micro.trigger(name);
    },

    setAutoAsymmetry(on) {
      micro.setAutoAsymmetry(on);
    },

    isAutoAsymmetry() {
      return micro.isAutoAsymmetryEnabled();
    },

    triggerBlink() {
      blink.triggerBlink();
    },

    triggerSpecialEye(action) {
      blink.triggerSpecial(action);
    },

    setGazeMode(mode) {
      gaze.setMode(mode);
    },

    lookAt(x, y) {
      gaze.setLookOverride(x, y);
      body.lookAt(x, y);
    },

    releaseLook() {
      gaze.clearLookOverride();
      body.releaseLook();
    },

    setListening(on) {
      isListening = on;
      if (on) gaze.setMode('user');
    },

    setIdle(on) {
      isIdle = on;
    },

    setSpeakingStats(sw, emph, viseme) {
      speechWeight = Math.max(0, Math.min(1, sw));
      speechEmphasis = Math.max(0, Math.min(1, emph));
      activeViseme.mouthOpen = viseme.mouthOpen;
      activeViseme.mouthWidth = viseme.mouthWidth;
      activeViseme.pucker = viseme.pucker;
      activeViseme.teethShow = viseme.teethShow;
      activeViseme.tongueShow = viseme.tongueShow;
      activeViseme.lowerLipDrop = viseme.lowerLipDrop;
      activeViseme.lipPress = viseme.lipPress;
    },

    getMissingWarnings() {
      return [...missingWarnings];
    },

    step(rawDtSec) {
      const dtSec = Math.max(0, Math.min(MAX_FACE_DT_SEC, rawDtSec));
      if (dtSec <= 0) return;
      elapsedSec += dtSec;

      if (!manualOverride) {
        emotions.step(dtSec);
        const domEmotion = emotions.getDominantEmotion();
        const domIntensity = emotions.getDominantIntensity();
        const hint = emotions.getBodyHint();

        micro.step(dtSec, isListening, isIdle, domIntensity);
        gaze.step(dtSec, isListening);

        const idxLidL = bank.getIndex('lidOpen_L');
        const idxLidR = bank.getIndex('lidOpen_R');
        const paceScale =
          domEmotion === 'surprised' || domEmotion === 'shocked'
            ? 1.35
            : domEmotion === 'sleepy' || domEmotion === 'tired'
              ? 0.68
              : 1.0;

        blink.step(
          dtSec,
          emotions.blendedBuffer[idxLidL],
          emotions.blendedBuffer[idxLidR],
          paceScale
        );

        if (blink.output.justBlinked) {
          // Trigger STEP 2 tiny head dip blink hook if controller supports it
          if ('onBlink' in body && typeof body.onBlink === 'function') {
            body.onBlink();
          }
        }

        if (micro.output.triggerSighOnBody) {
          void body.setBone('chest', 2.4, { duration: 0.55 });
        }

        // Handle sleepy yawn cycle
        let yawnOpen = 0;
        let yawnSqueeze = 0;
        if (domEmotion === 'sleepy') {
          nextYawnTimer -= dtSec;
          if (nextYawnTimer <= 0 && yawnElapsed < 0) {
            yawnElapsed = 0;
            nextYawnTimer = 16;
          }
        }
        if (yawnElapsed >= 0) {
          yawnElapsed += dtSec;
          if (yawnElapsed >= 1.6) {
            yawnElapsed = -1;
          } else {
            const env = Math.sin((yawnElapsed / 1.6) * Math.PI);
            yawnOpen = env * 0.85;
            yawnSqueeze = env * 0.45;
          }
        }

        // Write blended emotion + micro-asymmetry + gaze + blink + speech layer into spring targets
        const mOut = micro.output;
        for (let i = 0; i < ALL_FACE_PARAMS.length; i++) {
          const pName = ALL_FACE_PARAMS[i];
          let val = emotions.blendedBuffer[i];

          switch (pName) {
            case 'browRaise_L':
              val += mOut.browRaiseLDelta + speechEmphasis * 0.2;
              break;
            case 'browRaise_R':
              val += mOut.browRaiseRDelta + speechEmphasis * 0.2;
              break;
            case 'browInner_L':
            case 'browInner_R':
              val += mOut.browInnerDelta;
              break;
            case 'cornerUp_L':
              val += mOut.cornerUpLDelta;
              break;
            case 'cornerUp_R':
              val += mOut.cornerUpRDelta;
              break;
            case 'lidOpen_L':
              val = val * blink.output.lidScaleL + mOut.lidOpenLDelta - yawnSqueeze;
              break;
            case 'lidOpen_R':
              val = val * blink.output.lidScaleR + mOut.lidOpenRDelta - yawnSqueeze;
              break;
            case 'lookX':
              val += gaze.output.x * 0.55 + blink.output.lookOffsetX;
              break;
            case 'lookY':
              val += gaze.output.y * 0.55 + blink.output.lookOffsetY;
              break;
            case 'irisGlow':
              val += speechWeight * 0.35 + speechEmphasis * 0.25;
              break;
            case 'lipBite':
              val += mOut.lipBiteDelta;
              break;
            case 'noseScrunch':
              val += mOut.noseScrunchDelta;
              break;
            case 'cheekRaise':
              val += mOut.cheekRaiseLDelta;
              break;
            case 'mouthOpen':
              val += mOut.mouthOpenDelta + yawnOpen;
              if (hint.jawOscHz && domIntensity > 0.2) {
                val += Math.sin(elapsedSec * Math.PI * 2 * hint.jawOscHz) * 0.14 * domIntensity;
              }
              if (hint.trembleHz) {
                val += Math.sin(elapsedSec * Math.PI * 2 * hint.trembleHz) * 0.04;
              }
              if (speechWeight > 0.01) {
                val = val * (1 - speechWeight * 0.4) + activeViseme.mouthOpen * speechWeight;
                val += speechEmphasis * 0.18;
              }
              break;
            case 'mouthWidth':
              if (speechWeight > 0.01) {
                val += activeViseme.mouthWidth * speechWeight;
              }
              break;
            case 'pucker':
              if (speechWeight > 0.01) {
                val += activeViseme.pucker * speechWeight;
              }
              break;
            case 'teethShow':
              if (speechWeight > 0.01) {
                val = Math.max(val * 0.5, activeViseme.teethShow * speechWeight);
              }
              break;
            case 'tongueShow':
              if (speechWeight > 0.01) {
                val = Math.max(val, activeViseme.tongueShow * speechWeight);
              }
              break;
            case 'lowerLipDrop':
              if (hint.trembleHz) {
                val += Math.sin(elapsedSec * Math.PI * 2 * hint.trembleHz + 0.7) * 0.05;
              }
              if (speechWeight > 0.01) {
                val = Math.max(val, activeViseme.lowerLipDrop * speechWeight);
              }
              break;
            case 'lipPress':
              if (speechWeight > 0.01) {
                val = Math.max(val * (1 - speechWeight), activeViseme.lipPress * speechWeight);
              }
              break;
            case 'jawDrop':
              if (yawnOpen > 0.1) {
                val = Math.max(val, yawnOpen * 0.7);
              }
              if (speechWeight > 0.01) {
                val = Math.max(val, activeViseme.mouthOpen * 0.65 * speechWeight);
              }
              break;
          }

          bank.targets[i] = clampFaceParam(pName, val);
        }
      }

      const speedMult = manualOverride ? 1 : emotions.getBodyHint().speedMultiplier ?? 1;
      bank.step(dtSec, speedMult);

      // Forward headYaw, headPitch, headRoll to STEP 2 OpuBody smoothly (no allocations!)
      const yaw = bank.get('headYaw');
      const pitch = bank.get('headPitch');
      const roll = bank.get('headRoll');

      if (
        Math.abs(yaw - lastForwardedYaw) > 0.01 ||
        Math.abs(pitch - lastForwardedPitch) > 0.01
      ) {
        lastForwardedYaw = yaw;
        lastForwardedPitch = pitch;
        body.setHeadTurn(yaw, pitch);
      }
      if (Math.abs(roll - lastForwardedRoll) > 0.06) {
        lastForwardedRoll = roll;
        void body.setBone('head' as BoneName, roll, { duration: 0 });
      }

      applyVisualsToSkeleton();
    },

    destroy() {
      detachDynamicNodes();
      skeleton = null;
    },
  };
}

export { FACE_PARAM_DEFS };
