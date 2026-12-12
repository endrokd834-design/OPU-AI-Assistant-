import { Container, Graphics, RenderLayer, Sprite } from 'pixi.js';
import { ALL_BONE_NAMES, BONE_DEFS, DEG_TO_RAD } from './constants';
import { applyHeadTurnParallax, type HeadTurnLayerRefs } from './headturn';
import { computePalmSwapVisual, type PalmSwapVisualState } from './handpose';
import { createZOrderState, getZOffsetForBone, setZOrderPreset, stepZOrderState, type ZOrderState } from './zorder';
import type { OpuLayerManifestItem } from '../types/opuAsset';
import type { BoneDefinition, BoneName, HeadTurnParams, ZOrderPreset } from '../types/rig';

export interface RigBoneNode {
  def: BoneDefinition;
  container: Container;
  sprites: Array<{ sprite: Sprite; manifest: OpuLayerManifestItem; baseZ: number }>;
  currentAngleDeg: number;
  dirty: boolean;
}

export interface RigSkeletonInstance {
  rootContainer: Container;
  renderLayer: RenderLayer;
  debugOverlay: Graphics;
  bones: Record<BoneName, RigBoneNode>;
  spritesByLayer: Map<string, Sprite>;
  zState: ZOrderState;
  headRefs: HeadTurnLayerRefs;
  missingWarnings: string[];
  /** Apply bone angle in degrees (handles screenSign and dirty flag) */
  setBoneRotationDeg(bone: BoneName, angleDeg: number): void;
  /** Apply hover/hip translation on root/pelvis without extra allocations */
  setRootTranslation(hoverX: number, hoverY: number, hipShiftX: number): void;
  /** Apply chest scale/glow breath and bust shade subtle lag */
  setBreathingVisuals(chestScaleY: number, chestCoreIntensity: number, bustOffsetX: number, bustOffsetY: number, floorGlowScale: number): void;
  /** Apply fake-3D head turn */
  setHeadTurn(params: HeadTurnParams): void;
  /** Apply spin_slow 360 horizontal squash & front/back layer fade */
  setSpinYawDeg(spinDeg: number): void;
  /** Apply forearm roll (-90..90 deg) for smooth palm <-> palm_back swap */
  setHandRoll(side: 'L' | 'R', rollDeg: number): void;
  /** Swap arm z-order preset */
  setLayerOrder(bone: BoneName, preset: ZOrderPreset): void;
  /** Advance smooth z-order transitions and update sprite zIndex only when changed */
  updateZOrder(dtSec: number): void;
  /** Draw debug overlays (joints, bone lines, layer bounding boxes, z-order markers) */
  renderDebugOverlay(opts: {
    showJoints: boolean;
    showBoneLines: boolean;
    showBoundingBoxes: boolean;
    showZOrder: boolean;
    selectedBone?: BoneName | null;
  }): void;
  destroy(): void;
}

export function createRigSkeleton(
  manifestLayers: OpuLayerManifestItem[],
  textures: Map<string, Sprite['texture']>,
  onWarn?: (msg: string) => void
): RigSkeletonInstance {
  const rootContainer = new Container();
  rootContainer.label = 'rig_scene_root';

  const renderLayer = new RenderLayer({ sortableChildren: true });
  const debugOverlay = new Graphics();
  debugOverlay.zIndex = 99999;

  const manifestByName = new Map<string, OpuLayerManifestItem>();
  for (const item of manifestLayers) {
    manifestByName.set(item.name, item);
  }

  // Build ordered bone nodes
  const bones = {} as Record<BoneName, RigBoneNode>;
  for (const name of ALL_BONE_NAMES) {
    const def = BONE_DEFS[name];
    const c = new Container();
    c.label = `bone_${name}`;
    bones[name] = {
      def,
      container: c,
      sprites: [],
      currentAngleDeg: 0,
      dirty: true,
    };
  }

  // Wire parent-child Container hierarchy positioned at manifest pivots
  for (const name of ALL_BONE_NAMES) {
    const node = bones[name];
    const parentName = node.def.parent;
    if (!parentName) {
      node.container.position.set(node.def.worldX, node.def.worldY);
      rootContainer.addChild(node.container);
    } else {
      const parentNode = bones[parentName];
      node.container.position.set(
        node.def.worldX - parentNode.def.worldX,
        node.def.worldY - parentNode.def.worldY
      );
      parentNode.container.addChild(node.container);
    }
  }

  // Attach sprites to their driving bone containers & to global RenderLayer
  const spritesByLayer = new Map<string, Sprite>();
  const attachedLayers = new Set<string>();
  const missingWarnings: string[] = [];
  const warnOnce = (msg: string) => {
    if (!missingWarnings.includes(msg)) {
      missingWarnings.push(msg);
      console.warn(`[OPU Rig] ${msg}`);
      onWarn?.(msg);
    }
  };

  const attachLayerToBone = (boneNode: RigBoneNode, layerName: string) => {
    const item = manifestByName.get(layerName);
    if (!item) {
      warnOnce(`Missing manifest layer "${layerName}" referenced by bone "${boneNode.def.name}"`);
      return;
    }
    const tex = textures.get(item.name);
    if (!tex) {
      warnOnce(`Missing texture for layer "${layerName}" on bone "${boneNode.def.name}"`);
      return;
    }

    const sprite = new Sprite(tex);
    sprite.label = item.name;
    sprite.eventMode = 'none';
    sprite.interactive = false;
    sprite.interactiveChildren = false;
    sprite.pivot.set(item.pivotX, item.pivotY);
    sprite.position.set(item.x - boneNode.def.worldX, item.y - boneNode.def.worldY);
    sprite.zIndex = item.zIndex;

    if (item.glow) {
      sprite.blendMode = 'add';
    }
    if (item.hidden) {
      // Keep palm_back_* visible-capable with alpha=0 for smooth roll crossfade
      if (item.name === 'palm_back_L' || item.name === 'palm_back_R') {
        sprite.visible = true;
        sprite.alpha = 0;
      } else {
        sprite.visible = false;
      }
    }

    boneNode.container.addChild(sprite);
    renderLayer.attach(sprite);
    boneNode.sprites.push({ sprite, manifest: item, baseZ: item.zIndex });
    spritesByLayer.set(item.name, sprite);
    attachedLayers.add(item.name);
  };

  for (const name of ALL_BONE_NAMES) {
    const node = bones[name];
    for (const layerName of node.def.layers) {
      attachLayerToBone(node, layerName);
    }
  }

  // Attach any remaining static layers (e.g. background_glow) directly to root
  for (const item of manifestLayers) {
    if (attachedLayers.has(item.name)) continue;
    const parentBone =
      item.parent === 'root'
        ? bones.root
        : (bones[item.parent as BoneName] ?? bones.root);
    attachLayerToBone(parentBone, item.name);
  }

  rootContainer.addChild(renderLayer);
  rootContainer.addChild(debugOverlay);

  // Build head-turn parallax layer lookup + base local offsets
  const basePos = new Map<Sprite, { x: number; y: number; scaleX: number; scaleY: number }>();
  const recordSprite = (name: string): Sprite | null => {
    const s = spritesByLayer.get(name) ?? null;
    if (s) {
      basePos.set(s, {
        x: s.position.x,
        y: s.position.y,
        scaleX: s.scale.x,
        scaleY: s.scale.y,
      });
    }
    return s;
  };
  const recordList = (names: string[]): Sprite[] => {
    const arr: Sprite[] = [];
    for (const n of names) {
      const s = recordSprite(n);
      if (s) arr.push(s);
    }
    return arr;
  };

  const headRefs: HeadTurnLayerRefs = {
    headBase: recordSprite('head_base'),
    jaw: recordSprite('jaw'),
    earL: recordSprite('ear_L'),
    earR: recordSprite('ear_R'),
    headsetCupL: recordSprite('headset_cup_L'),
    headsetCupR: recordSprite('headset_cup_R'),
    headsetBand: recordSprite('headset_band'),
    hairBack: recordSprite('hair_back'),
    hairSideL: recordList(['hair_side_L_1', 'hair_side_L_2', 'hair_side_L_3']),
    hairSideR: recordList(['hair_side_R_1', 'hair_side_R_2', 'hair_side_R_3']),
    hairFront: recordList(['hair_front_bangs_1', 'hair_front_bangs_2', 'hair_front_bangs_3']),
    faceInner: recordList([
      'eye_white_L', 'eye_white_R',
      'iris_L', 'iris_R',
      'pupil_L', 'pupil_R',
      'highlight_L', 'highlight_R',
      'lower_lid_L', 'lower_lid_R',
      'upper_lid_L', 'upper_lid_R',
      'crease_L', 'crease_R',
      'lashes_L', 'lashes_R',
    ]),
    nose: recordSprite('nose'),
    mouth: recordList(['mouth_closed', 'mouth_base', 'tongue', 'teeth_upper', 'teeth_lower']),
    brows: recordList(['eyebrow_L', 'eyebrow_R']),
    blush: recordList(['blush_L', 'blush_R']),
    basePos,
  };

  const bustSprite = spritesByLayer.get('bust_shade') ?? null;
  const bustGlowSprite = spritesByLayer.get('bust_shade_glow') ?? null;
  const bustBaseX = bustSprite ? bustSprite.position.x : 0;
  const bustBaseY = bustSprite ? bustSprite.position.y : 0;

  const chestCoreSprite = spritesByLayer.get('chest_core') ?? null;
  const chestCoreGlowSprite = spritesByLayer.get('chest_core_glow') ?? null;
  const bgGlowSprite = spritesByLayer.get('background_glow') ?? null;

  const zState = createZOrderState();
  const palmVisual: PalmSwapVisualState = {
    palmAlpha: 1,
    palmBackAlpha: 0,
    handScaleX: 1,
    handFlipSign: 1,
  };

  const pelvisBaseLocalX = bones.pelvis.def.worldX - bones.root.def.worldX;
  const pelvisBaseLocalY = bones.pelvis.def.worldY - bones.root.def.worldY;
  const rootBaseX = bones.root.def.worldX;
  const rootBaseY = bones.root.def.worldY;

  let lastHoverX = 0;
  let lastHoverY = 0;
  let lastHipShiftX = 0;
  let lastSpinDeg = 0;

  return {
    rootContainer,
    renderLayer,
    debugOverlay,
    bones,
    spritesByLayer,
    zState,
    headRefs,
    missingWarnings,

    setBoneRotationDeg(bone, angleDeg) {
      const node = bones[bone];
      if (!node) return;
      if (Math.abs(node.currentAngleDeg - angleDeg) < 0.001) return;
      node.currentAngleDeg = angleDeg;
      node.container.rotation = angleDeg * node.def.screenSign * DEG_TO_RAD;
      node.dirty = true;
    },

    setRootTranslation(hoverX, hoverY, hipShiftX) {
      if (
        Math.abs(hoverX - lastHoverX) > 0.005 ||
        Math.abs(hoverY - lastHoverY) > 0.005
      ) {
        lastHoverX = hoverX;
        lastHoverY = hoverY;
        bones.root.container.position.set(rootBaseX + hoverX, rootBaseY + hoverY);
      }
      if (Math.abs(hipShiftX - lastHipShiftX) > 0.005) {
        lastHipShiftX = hipShiftX;
        bones.pelvis.container.position.set(pelvisBaseLocalX + hipShiftX, pelvisBaseLocalY);
      }
    },

    setBreathingVisuals(chestScaleY, chestCoreIntensity, bustOffsetX, bustOffsetY, floorGlowScale) {
      const chestContainer = bones.chest.container;
      const sy = chestScaleY;
      const sx = 1 + (chestScaleY - 1) * 0.45;
      if (Math.abs(chestContainer.scale.y - sy) > 0.0002) {
        chestContainer.scale.set(sx, sy);
      }
      if (chestCoreSprite) {
        const s = 0.97 + 0.06 * chestCoreIntensity;
        chestCoreSprite.scale.set(s);
      }
      if (chestCoreGlowSprite) {
        chestCoreGlowSprite.alpha = Math.max(0.75, Math.min(1, chestCoreIntensity));
      }
      if (bustSprite) {
        bustSprite.position.set(bustBaseX + bustOffsetX, bustBaseY + bustOffsetY);
      }
      if (bustGlowSprite) {
        bustGlowSprite.position.set(bustBaseX + bustOffsetX, bustBaseY + bustOffsetY);
      }
      if (bgGlowSprite) {
        bgGlowSprite.scale.set(floorGlowScale, 1);
      }
    },

    setHeadTurn(params) {
      applyHeadTurnParallax(headRefs, params);
    },

    setSpinYawDeg(spinDeg) {
      if (Math.abs(spinDeg - lastSpinDeg) < 0.05 && Math.abs(spinDeg) < 0.05) return;
      lastSpinDeg = spinDeg;
      const rad = spinDeg * DEG_TO_RAD;
      const cos = Math.cos(rad);
      const scaleX = (cos >= 0 ? 1 : -1) * Math.max(0.24, Math.abs(cos));
      bones.pelvis.container.scale.set(scaleX, 1);

      // Front-to-back fade at 90..270 deg side/back turn
      const isBackFacing = cos < 0;
      const frontFade = isBackFacing ? Math.max(0.22, 1 + cos * 0.85) : 1;
      for (const fname of ['chest_core', 'belt', 'mouth_closed', 'nose', 'eye_white_L', 'eye_white_R', 'iris_L', 'iris_R']) {
        const s = spritesByLayer.get(fname);
        if (s) s.alpha = frontFade;
      }
      const hb = spritesByLayer.get('hair_back');
      if (hb) {
        hb.zIndex = isBackFacing ? 148 : 20;
      }
    },

    setHandRoll(side, rollDeg) {
      computePalmSwapVisual(rollDeg, palmVisual);
      const palm = spritesByLayer.get(`palm_${side}`);
      const palmBack = spritesByLayer.get(`palm_back_${side}`);
      const handNode = bones[side === 'L' ? 'hand_L' : 'hand_R'];

      if (palm) {
        palm.alpha = palmVisual.palmAlpha;
        palm.visible = palmVisual.palmAlpha > 0.01;
      }
      if (palmBack) {
        palmBack.alpha = palmVisual.palmBackAlpha;
        palmBack.visible = palmVisual.palmBackAlpha > 0.01;
      }
      if (handNode) {
        handNode.container.scale.set(palmVisual.handScaleX, 1);
      }
    },

    setLayerOrder(bone, preset) {
      setZOrderPreset(zState, bone, preset);
    },

    updateZOrder(dtSec) {
      if (!stepZOrderState(zState, dtSec)) return;
      for (const name of ALL_BONE_NAMES) {
        const node = bones[name];
        const offset = getZOffsetForBone(zState, name);
        for (let i = 0; i < node.sprites.length; i++) {
          const entry = node.sprites[i];
          entry.sprite.zIndex = entry.baseZ + offset;
        }
      }
    },

    renderDebugOverlay({
      showJoints,
      showBoneLines,
      showBoundingBoxes,
      showZOrder,
      selectedBone,
    }) {
      debugOverlay.clear();
      if (!showJoints && !showBoneLines && !showBoundingBoxes && !showZOrder && !selectedBone) {
        return;
      }

      const rootInv = rootContainer.worldTransform;
      const toRootLocal = (wx: number, wy: number) => {
        // Sprite/container worldTransform is in renderer space; invert rootContainer transform
        const a = rootInv.a;
        const b = rootInv.b;
        const c = rootInv.c;
        const d = rootInv.d;
        const tx = rootInv.tx;
        const ty = rootInv.ty;
        const det = a * d - b * c || 1;
        const dx = wx - tx;
        const dy = wy - ty;
        return {
          x: (d * dx - c * dy) / det,
          y: (a * dy - b * dx) / det,
        };
      };

      for (const name of ALL_BONE_NAMES) {
        const node = bones[name];
        const wt = node.container.worldTransform;
        const p = toRootLocal(wt.tx, wt.ty);

        if (showBoneLines && node.def.parent) {
          const pNode = bones[node.def.parent];
          const pwt = pNode.container.worldTransform;
          const pp = toRootLocal(pwt.tx, pwt.ty);
          const color = node.def.physicsDriven ? 0x9b5cff : 0x2d6bff;
          debugOverlay
            .moveTo(pp.x, pp.y)
            .lineTo(p.x, p.y)
            .stroke({ color, width: 2.5, alpha: 0.55 });
        }

        if (showJoints || selectedBone === name) {
          const isSel = selectedBone === name;
          const color = isSel
            ? 0xffd23f
            : node.def.physicsDriven
              ? 0xff2fb9
              : node.def.group === 'leftHand' || node.def.group === 'rightHand'
                ? 0x00f0ff
                : 0x3dffa2;
          const r = isSel ? 13 : node.def.physicsDriven ? 5.5 : 8;
          debugOverlay
            .circle(p.x, p.y, r)
            .fill({ color: 0x000000, alpha: 0.85 })
            .stroke({ color, width: isSel ? 3.5 : 2.2, alpha: 0.95 });
        }

        if (showBoundingBoxes) {
          for (let i = 0; i < node.sprites.length; i++) {
            const s = node.sprites[i].sprite;
            if (!s.visible || node.sprites[i].manifest.glow) continue;
            const b = s.getBounds();
            const tl = toRootLocal(b.minX, b.minY);
            const br = toRootLocal(b.maxX, b.maxY);
            debugOverlay
              .rect(tl.x, tl.y, br.x - tl.x, br.y - tl.y)
              .stroke({
                color: showZOrder
                  ? s.zIndex > 110
                    ? 0xff2fb9
                    : s.zIndex < 50
                      ? 0x9b5cff
                      : 0x00f0ff
                  : 0x00f0ff,
                width: 1.5,
                alpha: 0.45,
              });
          }
        }
      }
    },

    destroy() {
      rootContainer.destroy({ children: true });
      spritesByLayer.clear();
      basePos.clear();
    },
  };
}
