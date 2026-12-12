import { Application, type Texture } from 'pixi.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { loadAllOpuTextures, OPU_MANIFEST, validateOpuAssets } from '../assets/opuLoader';
import { createRigSkeleton, type OpuRigController } from '../rig';
import type { OpuAssetProblem } from '../types/opuAsset';
import type { RigStats } from '../types/rig';

export type RigCameraPreset = 'full' | 'head' | 'torso' | 'hands' | 'boots';

interface OpuRigCanvasProps {
  controller: OpuRigController;
  preset?: RigCameraPreset;
  onStatsUpdate?: (stats: RigStats) => void;
  onReady?: () => void;
  className?: string;
}

interface PresetBounds {
  centerX: number;
  centerY: number;
  spanX: number;
  spanY: number;
}

const PRESET_BOUNDS: Record<RigCameraPreset, PresetBounds> = {
  full: { centerX: 0, centerY: -1655, spanX: 1420, spanY: 3560 },
  head: { centerX: 0, centerY: -3010, spanX: 600, spanY: 780 },
  torso: { centerX: 0, centerY: -2220, spanX: 1020, spanY: 1180 },
  hands: { centerX: 0, centerY: -1620, spanX: 1120, spanY: 820 },
  boots: { centerX: 0, centerY: -220, spanX: 680, spanY: 520 },
};

type DragMode = 'ik_L' | 'ik_R' | 'look' | null;

export function OpuRigCanvas({
  controller,
  preset = 'full',
  onStatsUpdate,
  onReady,
  className = '',
}: OpuRigCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [readyCount, setReadyCount] = useState(0);
  const [totalCount] = useState(OPU_MANIFEST.layers.length);
  const [initError, setInitError] = useState<string | null>(null);
  const [runtimeProblems, setRuntimeProblems] = useState<OpuAssetProblem[]>([]);
  const [dragLabel, setDragLabel] = useState<string | null>(null);

  const validation = useMemo(() => validateOpuAssets(), []);

  const appRef = useRef<Application | null>(null);
  const skeletonRef = useRef<ReturnType<typeof createRigSkeleton> | null>(null);
  const presetRef = useRef(preset);
  presetRef.current = preset;
  const onStatsRef = useRef(onStatsUpdate);
  onStatsRef.current = onStatsUpdate;
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  const dragModeRef = useRef<DragMode>(null);
  const activePointerIdRef = useRef<number | null>(null);

  const applyCamera = () => {
    const app = appRef.current;
    const sk = skeletonRef.current;
    if (!app || !sk) return;

    const w = app.screen.width;
    const h = app.screen.height;
    if (w <= 0 || h <= 0) return;

    const bounds = PRESET_BOUNDS[presetRef.current];
    const scale = Math.min((w * 0.92) / bounds.spanX, (h * 0.92) / bounds.spanY);
    sk.rootContainer.scale.set(scale);
    sk.rootContainer.position.set(
      w / 2 - bounds.centerX * scale,
      h / 2 - bounds.centerY * scale
    );
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let tabHidden = document.visibilityState === 'hidden';
    const app = new Application();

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
        app.canvas.style.touchAction = 'none';
        host.appendChild(app.canvas);

        const { textures, problems } = await loadAllOpuTextures(
          OPU_MANIFEST.layers,
          (loaded) => {
            if (!disposed) {
              setReadyCount(loaded);
            }
          }
        );

        if (disposed) return;

        if (problems.length > 0) {
          setRuntimeProblems(problems);
        }

        const textureMap = new Map<string, Texture>(textures);
        const skeleton = createRigSkeleton(OPU_MANIFEST.layers, textureMap);
        skeletonRef.current = skeleton;
        app.stage.addChild(skeleton.rootContainer);
        applyCamera();

        controller.attachSkeleton(skeleton);
        onReadyRef.current?.();

        let statsAccum = 0;
        app.ticker.add((ticker) => {
          if (disposed || tabHidden) return;
          const dtSec = ticker.deltaMS / 1000;
          controller.step(dtSec);

          statsAccum += dtSec;
          if (statsAccum >= 0.22) {
            statsAccum = 0;
            // Count visible renderable sprites cleanly (strict TS, no `any`)
            let visibleSprites = 0;
            for (const sp of skeleton.spritesByLayer.values()) {
              if (sp.visible && sp.alpha > 0.01) {
                visibleSprites++;
              }
            }
            // Typical WebGL multi-texture batching collapses sprites into compact batches
            const estimatedBatches = Math.max(1, Math.ceil(visibleSprites / 16));
            onStatsRef.current?.(controller.getStats(estimatedBatches));
          }
        });
      } catch (err) {
        if (!disposed) {
          setInitError(err instanceof Error ? err.message : 'Rig renderer initialization failed');
        }
      }
    };

    void setup();

    const onVisibility = () => {
      tabHidden = document.visibilityState === 'hidden';
    };

    const onResize = () => {
      if (!disposed && appRef.current) {
        appRef.current.resize();
        applyCamera();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('orientationchange', onResize);

    const ro = new ResizeObserver(onResize);
    ro.observe(host);

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('orientationchange', onResize);
      ro.disconnect();
      controller.attachSkeleton(null);
      if (skeletonRef.current) {
        skeletonRef.current.destroy();
        skeletonRef.current = null;
      }
      if (appRef.current) {
        appRef.current.destroy(true, { children: true });
        appRef.current = null;
      }
    };
  }, [controller]);

  useEffect(() => {
    applyCamera();
  }, [preset]);

  const toWorldCoords = (clientX: number, clientY: number): { wx: number; wy: number } | null => {
    const app = appRef.current;
    const sk = skeletonRef.current;
    if (!app || !sk) return null;

    const rect = app.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const sx = ((clientX - rect.left) / rect.width) * app.screen.width;
    const sy = ((clientY - rect.top) / rect.height) * app.screen.height;
    const scale = sk.rootContainer.scale.x || 1;
    const wx = (sx - sk.rootContainer.position.x) / scale;
    const wy = (sy - sk.rootContainer.position.y) / scale;
    return { wx, wy };
  };

  const getBoneCanvasWorldPos = (bone: 'hand_L' | 'hand_R' | 'head') => {
    const sk = skeletonRef.current;
    if (!sk) return null;
    const wt = sk.bones[bone].container.worldTransform;
    const scale = sk.rootContainer.scale.x || 1;
    return {
      wx: (wt.tx - sk.rootContainer.position.x) / scale,
      wy: (wt.ty - sk.rootContainer.position.y) / scale,
    };
  };

  const driveFromDrag = (mode: DragMode, wx: number, wy: number) => {
    if (mode === 'ik_L') {
      void controller.reachTo('L', wx, wy, { duration: 0.04, elbowHint: 'out' });
    } else if (mode === 'ik_R') {
      void controller.reachTo('R', wx, wy, { duration: 0.04, elbowHint: 'out' });
    } else if (mode === 'look') {
      const normX = Math.max(-1, Math.min(1, wx / 560));
      const normY = Math.max(-1, Math.min(1, (wy + 2980) / 560));
      controller.lookAt(normX, normY, { speed: 1.6 });
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (readyCount < totalCount) return;
    const coords = toWorldCoords(e.clientX, e.clientY);
    if (!coords) return;

    const handL = getBoneCanvasWorldPos('hand_L');
    const handR = getBoneCanvasWorldPos('hand_R');
    const distL = handL ? Math.hypot(coords.wx - handL.wx, coords.wy - handL.wy) : Infinity;
    const distR = handR ? Math.hypot(coords.wx - handR.wx, coords.wy - handR.wy) : Infinity;

    let mode: DragMode = 'look';
    if (distL < 270 && distL <= distR && controller.isIkEnabled()) {
      mode = 'ik_L';
      setDragLabel('Dragging Left Hand IK');
    } else if (distR < 270 && controller.isIkEnabled()) {
      mode = 'ik_R';
      setDragLabel('Dragging Right Hand IK');
    } else {
      mode = 'look';
      setDragLabel('Driving Look-At Target');
    }

    dragModeRef.current = mode;
    activePointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    driveFromDrag(mode, coords.wx, coords.wy);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId || !dragModeRef.current) return;
    const coords = toWorldCoords(e.clientX, e.clientY);
    if (!coords) return;
    driveFromDrag(dragModeRef.current, coords.wx, coords.wy);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    activePointerIdRef.current = null;
    dragModeRef.current = null;
    setDragLabel(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const allProblems = useMemo(() => {
    const merged = [...validation.problems];
    for (const p of runtimeProblems) {
      if (!merged.some((m) => m.layerName === p.layerName && m.file === p.file)) {
        merged.push(p);
      }
    }
    return merged;
  }, [validation.problems, runtimeProblems]);

  return (
    <div
      className={`relative w-full h-full bg-black overflow-hidden select-none ${className}`}
      style={{ touchAction: 'none' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
    >
      <div ref={hostRef} className="w-full h-full" />

      {readyCount >= totalCount && !initError && (
        <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 font-mono text-[11px] text-slate-400 bg-black/70 border border-slate-800/80 rounded-md px-2.5 py-1">
          <span>
            {dragLabel ?? 'Drag hands for 2-bone IK · Drag anywhere else to look'}
          </span>
        </div>
      )}

      {readyCount < totalCount && !initError && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/85">
          <p className="font-mono text-xs text-cyan-300 tabular-nums tracking-wide">
            Initializing rig textures ({readyCount}/{totalCount})
          </p>
        </div>
      )}

      {allProblems.length > 0 && (
        <div className="pointer-events-auto absolute bottom-3 left-3 right-3 max-h-36 overflow-y-auto rounded-lg border border-amber-500/40 bg-slate-950/90 p-2.5 text-xs text-amber-200">
          <div className="font-medium text-amber-300 mb-1">
            Asset Warnings ({allProblems.length})
          </div>
          <ul className="space-y-0.5 font-mono text-[11px]">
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
