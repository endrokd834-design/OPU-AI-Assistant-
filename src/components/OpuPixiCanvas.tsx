import { Application, Container, Graphics, Sprite } from 'pixi.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  computeHierarchyTransforms,
  loadLayerTexture,
  OPU_MANIFEST,
  validateOpuAssets,
} from '../assets/opuLoader';
import type {
  OpuAssetProblem,
  OpuLayerManifestItem,
  OpuWorldTransform,
} from '../types/opuAsset';

export type OpuViewportPreset = 'full' | 'head' | 'torso' | 'hands' | 'boots';

interface OpuPixiCanvasProps {
  visibleLayers?: Record<string, boolean>;
  preset?: OpuViewportPreset;
  showJoints?: boolean;
  bendTest?: boolean;
  fingerCurlDeg?: number;
  highlightedLayer?: string | null;
  className?: string;
}

interface PresetBounds {
  centerX: number;
  centerY: number;
  spanX: number;
  spanY: number;
}

// Calibrated for H = 440 px, total height = 7.5H = 3300 px (crown -3300, sole 0)
const PRESET_BOUNDS: Record<OpuViewportPreset, PresetBounds> = {
  full: { centerX: 0, centerY: -1655, spanX: 1420, spanY: 3560 },
  head: { centerX: 0, centerY: -3010, spanX: 600, spanY: 780 },
  torso: { centerX: 0, centerY: -2220, spanX: 1020, spanY: 1180 },
  hands: { centerX: 0, centerY: 0, spanX: 1280, spanY: 580 },
  boots: { centerX: 0, centerY: -220, spanX: 680, spanY: 520 },
};

const DEG_35_RAD = (35 * Math.PI) / 180;
const HEAD_NEUTRAL_RAD = (3 * Math.PI) / 180; // 3 deg friendly head tilt

const FINGER_KEYS = ['index', 'middle', 'ring', 'little'] as const;
const HAND_CENTER_Y = -1538;
const WRIST_X_ABS = 362;

interface HandSlotSpec {
  id: 'R_front' | 'L_front' | 'R_back' | 'L_back';
  side: 'L' | 'R';
  backView: boolean;
  slotX: number;
}

const HAND_SLOTS: HandSlotSpec[] = [
  { id: 'R_front', side: 'R', backView: false, slotX: -465 },
  { id: 'L_front', side: 'L', backView: false, slotX: -155 },
  { id: 'R_back', side: 'R', backView: true, slotX: 155 },
  { id: 'L_back', side: 'L', backView: true, slotX: 465 },
];

function computeFingerCurlAngles(curlDeg: number): Record<string, number> {
  const clamped = Math.max(0, Math.min(80, curlDeg));
  if (clamped === 0) return {};
  const totalRad = (clamped * Math.PI) / 180;
  const angles: Record<string, number> = {};

  for (const suf of ['L', 'R'] as const) {
    const s = suf === 'L' ? 1 : -1;
    for (const key of FINGER_KEYS) {
      angles[`hand_${suf}_${key}_1`] = totalRad * 0.30 * s;
      angles[`hand_${suf}_${key}_2`] = totalRad * 0.40 * s;
      angles[`hand_${suf}_${key}_3`] = totalRad * 0.35 * s;
    }
    angles[`hand_${suf}_thumb_1`] = -totalRad * 0.24 * s;
    angles[`hand_${suf}_thumb_2`] = -totalRad * 0.36 * s;
  }

  return angles;
}

function computeNeutralAngles(fingerCurlDeg: number): Record<string, number> {
  return {
    head_base: HEAD_NEUTRAL_RAD,
    ...computeFingerCurlAngles(fingerCurlDeg),
  };
}

function computeBendTestAngles(
  timeSec: number,
  fingerCurlDeg: number
): Record<string, number> {
  const wL = Math.sin(timeSec * 1.9) * DEG_35_RAD;
  const wR = -wL;
  const elbL = Math.sin(timeSec * 2.2 + 0.55) * DEG_35_RAD;
  const elbR = -elbL;
  const wrL = Math.sin(timeSec * 2.5 + 1.05) * DEG_35_RAD;
  const wrR = -wrL;
  const hipL = Math.sin(timeSec * 1.5) * (DEG_35_RAD * 0.72);
  const hipR = -hipL;
  const kneeL = Math.sin(timeSec * 1.5 + 0.6) * DEG_35_RAD;
  const kneeR = -kneeL;
  const ankL = Math.sin(timeSec * 2.1 + 0.8) * DEG_35_RAD;
  const ankR = -ankL;

  const gownWave1 = Math.sin(timeSec * 1.4) * (DEG_35_RAD * 0.28);
  const gownWave2 = Math.sin(timeSec * 1.4 - 0.5) * (DEG_35_RAD * 0.34);
  const gownWave3 = Math.sin(timeSec * 1.4 - 1.0) * (DEG_35_RAD * 0.42);

  return {
    waist_corset: Math.sin(timeSec * 1.3) * (DEG_35_RAD * 0.35),
    torso: Math.sin(timeSec * 1.3 + 0.3) * (DEG_35_RAD * 0.45),
    neck: Math.sin(timeSec * 1.6) * (DEG_35_RAD * 0.55),
    head_base: HEAD_NEUTRAL_RAD + Math.sin(timeSec * 1.6 + 0.4) * (DEG_35_RAD * 0.42),
    upper_arm_L: wL,
    upper_arm_R: wR,
    lower_arm_L: elbL,
    lower_arm_R: elbR,
    palm_L: wrL,
    palm_back_L: wrL,
    palm_R: wrR,
    palm_back_R: wrR,
    thigh_L: hipL,
    thigh_R: hipR,
    calf_L: kneeL,
    calf_R: kneeR,
    boot_upper_L: ankL,
    boot_sole_L: ankL,
    boot_heel_L: ankL,
    boot_upper_R: ankR,
    boot_sole_R: ankR,
    boot_heel_R: ankR,
    gown_front_L_1: gownWave1,
    gown_front_L_2: gownWave2,
    gown_front_L_3: gownWave3,
    gown_front_R_1: -gownWave1,
    gown_front_R_2: -gownWave2,
    gown_front_R_3: -gownWave3,
    gown_side_L_1: gownWave1 * 0.85,
    gown_side_L_2: gownWave2 * 0.95,
    gown_side_R_1: -gownWave1 * 0.85,
    gown_side_R_2: -gownWave2 * 0.95,
    gown_back_L_1: gownWave1 * 0.7,
    gown_back_L_2: gownWave2 * 0.7,
    gown_back_L_3: gownWave3 * 0.7,
    gown_back_R_1: -gownWave1 * 0.7,
    gown_back_R_2: -gownWave2 * 0.7,
    gown_back_R_3: -gownWave3 * 0.7,
    gown_back_C_2: gownWave2 * 0.4,
    gown_back_C_3: gownWave3 * 0.5,
    ...computeFingerCurlAngles(fingerCurlDeg),
  };
}

function isLayerVisible(
  layer: OpuLayerManifestItem,
  vis?: Record<string, boolean>
): boolean {
  if (vis && layer.name in vis) {
    return vis[layer.name] !== false;
  }
  return !layer.hidden;
}

function isHandCloseupLayer(layer: OpuLayerManifestItem, side: 'L' | 'R'): boolean {
  const n = layer.name;
  const suffix = `_${side}`;
  if (layer.region === 'hands') {
    return n.includes(suffix) || (side === 'L' && n === 'wrist_band');
  }
  if (n === `lower_arm${suffix}`) return true;
  if (
    layer.glow &&
    (n === `wrist_ring${suffix}_glow` ||
      n === `hand${suffix}_glow` ||
      n === `hand_particles${suffix}_glow` ||
      (side === 'L' && n === 'wrist_band_glow'))
  ) {
    return true;
  }
  return false;
}

function isHandLayerVisibleInSlot(
  layer: OpuLayerManifestItem,
  slot: HandSlotSpec,
  vis?: Record<string, boolean>
): boolean {
  if (layer.name === `palm_${slot.side}`) {
    if (slot.backView) return false;
    return vis && layer.name in vis ? vis[layer.name] !== false : true;
  }
  if (layer.name === `palm_back_${slot.side}`) {
    return slot.backView;
  }
  return isLayerVisible(layer, vis);
}

function textureScaleForLayer(layer: OpuLayerManifestItem): number {
  if (
    layer.region === 'hands' ||
    layer.name.startsWith('lower_arm_') ||
    layer.name.startsWith('wrist_ring_') ||
    layer.name.startsWith('wrist_band') ||
    layer.name.startsWith('hand_')
  ) {
    return 1.5;
  }
  return 0.5;
}

interface SlotRenderRecord {
  slot: HandSlotSpec;
  container: Container;
  sprites: Map<string, Sprite>;
}

export function OpuPixiCanvas({
  visibleLayers,
  preset = 'full',
  showJoints = false,
  bendTest = false,
  fingerCurlDeg = 0,
  highlightedLayer = null,
  className = '',
}: OpuPixiCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [readyCount, setReadyCount] = useState(0);
  const [totalCount] = useState(OPU_MANIFEST.layers.length);
  const [runtimeProblems, setRuntimeProblems] = useState<OpuAssetProblem[]>([]);
  const [initError, setInitError] = useState<string | null>(null);

  const validation = useMemo(() => validateOpuAssets(), []);
  const layerByName = useMemo(() => {
    const map = new Map<string, OpuLayerManifestItem>();
    for (const l of OPU_MANIFEST.layers) {
      map.set(l.name, l);
    }
    return map;
  }, []);

  const appRef = useRef<Application | null>(null);
  const stageRootRef = useRef<Container | null>(null);
  const handsRootRef = useRef<Container | null>(null);
  const spritesRef = useRef<Map<string, Sprite>>(new Map());
  const handSlotsRef = useRef<SlotRenderRecord[]>([]);
  const pivotGraphicsRef = useRef<Graphics | null>(null);
  const handsPivotGraphicsRef = useRef<Graphics | null>(null);
  const transformsRef = useRef<Map<string, OpuWorldTransform>>(
    computeHierarchyTransforms(OPU_MANIFEST.layers, computeNeutralAngles(fingerCurlDeg))
  );
  const handTransformsRef = useRef<Map<string, OpuWorldTransform>>(
    computeHierarchyTransforms(OPU_MANIFEST.layers, computeFingerCurlAngles(fingerCurlDeg))
  );
  const bendElapsedRef = useRef(0);

  const visibleRef = useRef(visibleLayers);
  visibleRef.current = visibleLayers;
  const presetRef = useRef(preset);
  presetRef.current = preset;
  const showJointsRef = useRef(showJoints);
  showJointsRef.current = showJoints;
  const bendTestRef = useRef(bendTest);
  bendTestRef.current = bendTest;
  const fingerCurlRef = useRef(fingerCurlDeg);
  fingerCurlRef.current = fingerCurlDeg;
  const highlightedRef = useRef(highlightedLayer);
  highlightedRef.current = highlightedLayer;

  const applyCamera = () => {
    const app = appRef.current;
    const worldRoot = stageRootRef.current;
    const handsRoot = handsRootRef.current;
    if (!app || !worldRoot) return;

    const w = app.screen.width;
    const h = app.screen.height;
    if (w <= 0 || h <= 0) return;

    const activePreset = presetRef.current;
    const isHands = activePreset === 'hands';

    worldRoot.visible = !isHands;
    if (handsRoot) {
      handsRoot.visible = isHands;
    }

    const bounds = PRESET_BOUNDS[activePreset];
    const scale = Math.min((w * 0.94) / bounds.spanX, (h * 0.92) / bounds.spanY);
    const targetRoot = isHands && handsRoot ? handsRoot : worldRoot;

    targetRoot.scale.set(scale);
    targetRoot.position.set(
      w / 2 - bounds.centerX * scale,
      h / 2 - bounds.centerY * scale
    );
  };

  const applySpriteTransforms = (transforms: Map<string, OpuWorldTransform>) => {
    transformsRef.current = transforms;
    for (const [name, sprite] of spritesRef.current.entries()) {
      const tr = transforms.get(name);
      if (tr) {
        sprite.position.set(tr.worldX, tr.worldY);
        sprite.rotation = tr.worldRotation;
      }
    }
  };

  const applyHandCloseupTransforms = (
    handTransforms: Map<string, OpuWorldTransform>
  ) => {
    handTransformsRef.current = handTransforms;
    for (const slotRec of handSlotsRef.current) {
      const wrX = slotRec.slot.side === 'L' ? WRIST_X_ABS : -WRIST_X_ABS;
      for (const [name, sprite] of slotRec.sprites.entries()) {
        const tr = handTransforms.get(name);
        if (tr) {
          sprite.position.set(
            slotRec.slot.slotX + (tr.worldX - wrX),
            tr.worldY - HAND_CENTER_Y
          );
          sprite.rotation = tr.worldRotation;
        }
      }
    }
  };

  const redrawJointOverlay = () => {
    const gfx = pivotGraphicsRef.current;
    const hGfx = handsPivotGraphicsRef.current;

    if (gfx) {
      gfx.clear();
      if (showJointsRef.current || highlightedRef.current) {
        const transforms = transformsRef.current;
        const vis = visibleRef.current;

        if (showJointsRef.current) {
          for (const layer of OPU_MANIFEST.layers) {
            if (layer.glow) continue;
            if (!isLayerVisible(layer, vis)) continue;

            const tr = transforms.get(layer.name);
            const wx = tr?.worldX ?? layer.x;
            const wy = tr?.worldY ?? layer.y;

            if (layer.parent !== 'root') {
              const ptr = transforms.get(layer.parent);
              const pItem = layerByName.get(layer.parent);
              if (ptr && pItem) {
                gfx
                  .moveTo(ptr.worldX, ptr.worldY)
                  .lineTo(wx, wy)
                  .stroke({ color: 0x2d6bff, width: 2.5, alpha: 0.42 });
              }
            }

            const isSel = highlightedRef.current === layer.name;
            const isMajorJoint = Boolean(layer.comment);
            const r = isSel ? 15 : isMajorJoint ? 9 : 5.5;
            const strokeColor = isSel ? 0xffd23f : isMajorJoint ? 0x3dffa2 : 0x00f0ff;

            gfx
              .circle(wx, wy, r)
              .fill({ color: 0x000000, alpha: 0.85 })
              .stroke({ color: strokeColor, width: isSel ? 4 : 2.2, alpha: 0.95 });

            if (layer.toeBendPivot && tr) {
              const dx = layer.toeBendPivot.x - layer.x;
              const dy = layer.toeBendPivot.y - layer.y;
              const cos = Math.cos(tr.worldRotation);
              const sin = Math.sin(tr.worldRotation);
              const tx = tr.worldX + dx * cos - dy * sin;
              const ty = tr.worldY + dx * sin + dy * cos;
              gfx
                .circle(tx, ty, 7)
                .fill({ color: 0x000000, alpha: 0.85 })
                .stroke({ color: 0xff7a45, width: 2.4, alpha: 0.95 });
            }
          }
        } else if (highlightedRef.current) {
          const sel = layerByName.get(highlightedRef.current);
          if (sel) {
            const tr = transforms.get(sel.name);
            const wx = tr?.worldX ?? sel.x;
            const wy = tr?.worldY ?? sel.y;
            gfx
              .moveTo(wx - 28, wy)
              .lineTo(wx + 28, wy)
              .moveTo(wx, wy - 28)
              .lineTo(wx, wy + 28)
              .stroke({ color: 0xffd23f, width: 4, alpha: 0.95 })
              .circle(wx, wy, 16)
              .stroke({ color: 0x00f0ff, width: 3, alpha: 0.95 });
          }
        }
      }
    }

    if (hGfx) {
      hGfx.clear();
      if (showJointsRef.current || highlightedRef.current) {
        const handTr = handTransformsRef.current;
        const vis = visibleRef.current;

        for (const slotRec of handSlotsRef.current) {
          const wrX = slotRec.slot.side === 'L' ? WRIST_X_ABS : -WRIST_X_ABS;
          for (const [name] of slotRec.sprites.entries()) {
            const layer = layerByName.get(name);
            if (!layer || layer.glow) continue;
            if (!isHandLayerVisibleInSlot(layer, slotRec.slot, vis)) continue;

            const tr = handTr.get(name);
            const wx = slotRec.slot.slotX + ((tr?.worldX ?? layer.x) - wrX);
            const wy = (tr?.worldY ?? layer.y) - HAND_CENTER_Y;
            const isSel = highlightedRef.current === layer.name;

            if (showJointsRef.current) {
              if (layer.parent && slotRec.sprites.has(layer.parent)) {
                const ptr = handTr.get(layer.parent);
                const pLayer = layerByName.get(layer.parent);
                if (ptr && pLayer) {
                  const pwx = slotRec.slot.slotX + (ptr.worldX - wrX);
                  const pwy = ptr.worldY - HAND_CENTER_Y;
                  hGfx
                    .moveTo(pwx, pwy)
                    .lineTo(wx, wy)
                    .stroke({ color: 0x2d6bff, width: 1.6, alpha: 0.55 });
                }
              }

              const r = isSel ? 7 : layer.comment ? 4.5 : 3;
              const strokeColor = isSel ? 0xffd23f : layer.comment ? 0x3dffa2 : 0x00f0ff;
              hGfx
                .circle(wx, wy, r)
                .fill({ color: 0x000000, alpha: 0.85 })
                .stroke({ color: strokeColor, width: isSel ? 2.5 : 1.5, alpha: 0.95 });
            } else if (isSel) {
              hGfx
                .moveTo(wx - 14, wy)
                .lineTo(wx + 14, wy)
                .moveTo(wx, wy - 14)
                .lineTo(wx, wy + 14)
                .stroke({ color: 0xffd23f, width: 2.4, alpha: 0.95 })
                .circle(wx, wy, 9)
                .stroke({ color: 0x00f0ff, width: 2, alpha: 0.95 });
            }
          }
        }
      }
    }
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    const app = new Application();
    const spriteMap = spritesRef.current;
    spriteMap.clear();
    handSlotsRef.current = [];

    if (!validation.valid) {
      console.warn('[OPU Startup Audit] Asset validation problems detected:', validation.problems);
    }

    const setup = async () => {
      try {
        await app.init({
          background: 0x000000,
          backgroundAlpha: 1,
          antialias: true,
          autoDensity: true,
          resolution: Math.min(window.devicePixelRatio || 1, 2),
          resizeTo: host,
        });

        if (disposed) {
          app.destroy(true, { children: true });
          return;
        }

        appRef.current = app;
        host.innerHTML = '';
        app.canvas.style.display = 'block';
        app.canvas.style.width = '100%';
        app.canvas.style.height = '100%';
        host.appendChild(app.canvas);

        // 1. Standard Character Stage Root
        const worldRoot = new Container();
        worldRoot.sortableChildren = true;
        stageRootRef.current = worldRoot;
        app.stage.addChild(worldRoot);

        const pivotGfx = new Graphics();
        pivotGfx.zIndex = 9999;
        pivotGraphicsRef.current = pivotGfx;
        worldRoot.addChild(pivotGfx);

        // 2. 3x Zoom Dual Front+Back Hands Close-Up Root
        const handsRoot = new Container();
        handsRoot.sortableChildren = true;
        handsRoot.visible = presetRef.current === 'hands';
        handsRootRef.current = handsRoot;
        app.stage.addChild(handsRoot);

        const handsMask = new Graphics();
        handsMask.rect(-635, -275, 1270, 550).fill({ color: 0xffffff });
        handsRoot.addChild(handsMask);

        const maskedHandsContent = new Container();
        maskedHandsContent.sortableChildren = true;
        maskedHandsContent.mask = handsMask;
        handsRoot.addChild(maskedHandsContent);

        const slotDividers = new Graphics();
        slotDividers.zIndex = 2;
        slotDividers
          .moveTo(0, -268)
          .lineTo(0, 268)
          .stroke({ color: 0x00f0ff, width: 1.5, alpha: 0.35 });
        slotDividers
          .moveTo(-310, -252)
          .lineTo(-310, 252)
          .moveTo(310, -252)
          .lineTo(310, 252)
          .stroke({ color: 0x334155, width: 1, alpha: 0.45 });
        handsRoot.addChild(slotDividers);

        const slotRecords: SlotRenderRecord[] = HAND_SLOTS.map((slot) => {
          const c = new Container();
          c.sortableChildren = true;
          c.zIndex = 10;
          maskedHandsContent.addChild(c);
          return { slot, container: c, sprites: new Map() };
        });
        handSlotsRef.current = slotRecords;

        const handsPivotGfx = new Graphics();
        handsPivotGfx.zIndex = 9999;
        handsPivotGraphicsRef.current = handsPivotGfx;
        handsRoot.addChild(handsPivotGfx);

        applyCamera();

        const neutralTransforms = computeHierarchyTransforms(
          OPU_MANIFEST.layers,
          computeNeutralAngles(fingerCurlRef.current)
        );
        const neutralHandTransforms = computeHierarchyTransforms(
          OPU_MANIFEST.layers,
          computeFingerCurlAngles(fingerCurlRef.current)
        );
        transformsRef.current = neutralTransforms;
        handTransformsRef.current = neutralHandTransforms;

        const decodeFailures: OpuAssetProblem[] = [];
        let processed = 0;

        await Promise.all(
          OPU_MANIFEST.layers.map(async (layer) => {
            const texture = await loadLayerTexture(layer, textureScaleForLayer(layer));
            if (disposed) return;

            processed += 1;
            setReadyCount(processed);

            if (!texture) {
              decodeFailures.push({
                layerName: layer.name,
                file: layer.file,
                issue: `Failed to load or decode SVG texture "${layer.file}"`,
              });
              return;
            }

            // Add to main character stage
            const sprite = new Sprite(texture);
            const tr = neutralTransforms.get(layer.name);
            sprite.label = layer.name;
            sprite.pivot.set(layer.pivotX, layer.pivotY);
            sprite.position.set(tr?.worldX ?? layer.x, tr?.worldY ?? layer.y);
            sprite.rotation = tr?.worldRotation ?? 0;
            sprite.zIndex = layer.zIndex;

            if (layer.glow) {
              sprite.blendMode = 'add';
            }
            sprite.visible = isLayerVisible(layer, visibleRef.current);

            spriteMap.set(layer.name, sprite);
            worldRoot.addChild(sprite);

            // Populate matching 3x hands close-up slots
            for (const slotRec of slotRecords) {
              if (!isHandCloseupLayer(layer, slotRec.slot.side)) continue;
              const wrX = slotRec.slot.side === 'L' ? WRIST_X_ABS : -WRIST_X_ABS;
              const hSprite = new Sprite(texture);
              const hTr = neutralHandTransforms.get(layer.name);
              hSprite.label = `${slotRec.slot.id}:${layer.name}`;
              hSprite.pivot.set(layer.pivotX, layer.pivotY);
              hSprite.position.set(
                slotRec.slot.slotX + ((hTr?.worldX ?? layer.x) - wrX),
                (hTr?.worldY ?? layer.y) - HAND_CENTER_Y
              );
              hSprite.rotation = hTr?.worldRotation ?? 0;
              hSprite.zIndex = layer.zIndex;
              if (layer.glow) {
                hSprite.blendMode = 'add';
              }
              hSprite.visible = isHandLayerVisibleInSlot(
                layer,
                slotRec.slot,
                visibleRef.current
              );

              slotRec.sprites.set(layer.name, hSprite);
              slotRec.container.addChild(hSprite);
            }
          })
        );

        if (!disposed) {
          if (decodeFailures.length > 0) {
            setRuntimeProblems(decodeFailures);
          }
          worldRoot.sortChildren();
          for (const slotRec of slotRecords) {
            slotRec.container.sortChildren();
          }
          redrawJointOverlay();

          app.ticker.add((ticker) => {
            if (!bendTestRef.current) return;
            bendElapsedRef.current += ticker.deltaMS / 1000;
            const angles = computeBendTestAngles(
              bendElapsedRef.current,
              fingerCurlRef.current
            );
            const nextTransforms = computeHierarchyTransforms(OPU_MANIFEST.layers, angles);
            applySpriteTransforms(nextTransforms);

            // Keep hands close-up stage synchronized with wrist & finger curl
            const curlOnly = computeFingerCurlAngles(fingerCurlRef.current);
            const nextHandTransforms = computeHierarchyTransforms(OPU_MANIFEST.layers, {
              ...curlOnly,
              palm_L: angles.palm_L ?? 0,
              palm_back_L: angles.palm_back_L ?? 0,
              palm_R: angles.palm_R ?? 0,
              palm_back_R: angles.palm_back_R ?? 0,
            });
            applyHandCloseupTransforms(nextHandTransforms);

            if (showJointsRef.current || highlightedRef.current) {
              redrawJointOverlay();
            }
          });
        }
      } catch (err) {
        if (!disposed) {
          setInitError(err instanceof Error ? err.message : 'PixiJS initialization error');
        }
      }
    };

    void setup();

    const ro = new ResizeObserver(() => {
      if (!disposed && appRef.current) {
        appRef.current.resize();
        applyCamera();
      }
    });
    ro.observe(host);

    return () => {
      disposed = true;
      ro.disconnect();
      spriteMap.clear();
      handSlotsRef.current = [];
      pivotGraphicsRef.current = null;
      handsPivotGraphicsRef.current = null;
      stageRootRef.current = null;
      handsRootRef.current = null;
      if (appRef.current) {
        appRef.current.destroy(true, { children: true });
        appRef.current = null;
      }
    };
  }, [validation, layerByName]);

  // Sync visibility toggles instantaneously across both character and hands close-up stages
  useEffect(() => {
    for (const [name, sprite] of spritesRef.current.entries()) {
      const layer = layerByName.get(name);
      sprite.visible = layer ? isLayerVisible(layer, visibleLayers) : true;
    }
    for (const slotRec of handSlotsRef.current) {
      for (const [name, sprite] of slotRec.sprites.entries()) {
        const layer = layerByName.get(name);
        sprite.visible = layer
          ? isHandLayerVisibleInSlot(layer, slotRec.slot, visibleLayers)
          : true;
      }
    }
    redrawJointOverlay();
  }, [visibleLayers, layerByName]);

  // Sync viewport zoom/camera preset
  useEffect(() => {
    applyCamera();
    redrawJointOverlay();
  }, [preset]);

  // Sync joint overlay, bend test reset, and live finger curl test (0-80 deg)
  useEffect(() => {
    if (!bendTest) {
      bendElapsedRef.current = 0;
      const neutral = computeHierarchyTransforms(
        OPU_MANIFEST.layers,
        computeNeutralAngles(fingerCurlDeg)
      );
      applySpriteTransforms(neutral);

      const handNeutral = computeHierarchyTransforms(
        OPU_MANIFEST.layers,
        computeFingerCurlAngles(fingerCurlDeg)
      );
      applyHandCloseupTransforms(handNeutral);
    }
    redrawJointOverlay();
  }, [showJoints, bendTest, fingerCurlDeg, highlightedLayer]);

  const allProblems = useMemo(() => {
    const merged = [...validation.problems];
    for (const rp of runtimeProblems) {
      if (!merged.some((m) => m.layerName === rp.layerName && m.file === rp.file)) {
        merged.push(rp);
      }
    }
    return merged;
  }, [validation.problems, runtimeProblems]);

  return (
    <div className={`relative w-full h-full bg-black overflow-hidden ${className}`}>
      <div ref={hostRef} className="w-full h-full" />

      {preset === 'hands' && readyCount >= totalCount && !initError && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 px-4">
          <div className="mx-auto max-w-4xl grid grid-cols-4 gap-2 text-center font-mono text-[11px] text-slate-300">
            <div className="rounded bg-slate-950/75 border border-slate-800/80 py-1">
              Right · Front (Palm)
            </div>
            <div className="rounded bg-slate-950/75 border border-slate-800/80 py-1">
              Left · Front (Palm)
            </div>
            <div className="rounded bg-slate-950/75 border border-slate-800/80 py-1">
              Right · Back (Tendons)
            </div>
            <div className="rounded bg-slate-950/75 border border-slate-800/80 py-1">
              Left · Back (Tendons)
            </div>
          </div>
        </div>
      )}

      {readyCount < totalCount && !initError && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/80">
          <p className="font-mono text-xs text-cyan-300 tabular-nums tracking-wide">
            Assembling layered assets ({readyCount}/{totalCount})
          </p>
        </div>
      )}

      {allProblems.length > 0 && (
        <div className="absolute bottom-4 left-4 right-4 max-h-48 overflow-y-auto rounded-lg border border-rose-500/40 bg-slate-950/90 p-3 text-xs text-rose-200 backdrop-blur">
          <div className="font-semibold text-rose-300 mb-1.5">
            Asset Validation Issues ({allProblems.length})
          </div>
          <ul className="space-y-1 font-mono text-[11px]">
            {allProblems.map((p, idx) => (
              <li key={`${p.layerName}-${idx}`}>
                [{p.layerName}] ({p.file}): {p.issue}
              </li>
            ))}
          </ul>
        </div>
      )}

      {initError && (
        <div className="absolute inset-0 flex items-center justify-center bg-black p-6">
          <p className="font-mono text-sm text-rose-400">
            Renderer failed to initialize: {initError}
          </p>
        </div>
      )}
    </div>
  );
}
