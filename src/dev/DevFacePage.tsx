import { RotateCcw } from 'lucide-react';
import { Application, type Texture } from 'pixi.js';
import { useEffect, useRef, useState } from 'react';
import { loadAllOpuTextures, OPU_MANIFEST } from '../assets/opuLoader';
import { ALL_EMOTION_NAMES } from '../brain/schema';
import type { SpecialEyeAction } from '../face/blink';
import { ALL_MICRO_EXPRESSIONS, type MicroExpressionName } from '../face/micro';
import {
  ALL_FACE_PARAMS,
  FACE_PARAM_DEFS,
  type EmotionName,
  type FaceGroup,
  type FaceParamName,
  type GazeMode,
} from '../face/params';
import { createFaceRig, type FaceRig, type VisemeMouthShape } from '../face/rig';
import {
  ALL_VISEMES,
  VISEME_SHAPES,
  textToVisemeTimeline,
  type VisemeId,
  type VisemeTimeline,
} from '../face/visemes';
import { createOpuBody, createRigSkeleton, type OpuRigController } from '../rig';
import type { AppRoute } from './RigDebugPage';

interface DevFacePageProps {
  onNavigate: (path: AppRoute) => void;
}

const GAZE_MODES: readonly GazeMode[] = ['user', 'away', 'down', 'up', 'thinking'];
const GROUPS: readonly FaceGroup[] = ['eyes', 'brows', 'mouth', 'cheeks', 'head'];

export function DevFacePage({ onNavigate }: DevFacePageProps) {
  const [body] = useState<OpuRigController>(() => createOpuBody(2026));
  const [face] = useState<FaceRig>(() => createFaceRig(body, null, 2026));

  const [readyCount, setReadyCount] = useState(0);
  const [totalCount] = useState(OPU_MANIFEST.layers.length);
  const [warnings, setWarnings] = useState<string[]>([]);

  // UI state
  const [activeGroup, setActiveGroup] = useState<FaceGroup>('eyes');
  const [mirrorParams, setMirrorParams] = useState(true);
  const [manualMode, setManualMode] = useState(false);
  const [paramSnapshot, setParamSnapshot] = useState<Record<FaceParamName, number>>(() => {
    const init = {} as Record<FaceParamName, number>;
    for (const p of ALL_FACE_PARAMS) init[p] = FACE_PARAM_DEFS[p].neutral;
    return init;
  });

  const [selectedEmotion, setSelectedEmotion] = useState<EmotionName>('neutral');
  const [emoIntensity, setEmoIntensity] = useState(0.85);
  const [emoDuration, setEmoDuration] = useState(0.35);
  const [autoAsymmetry, setAutoAsymmetry] = useState(true);

  // Emotion mix (3-way)
  const [mixA, setMixA] = useState<EmotionName>('happy');
  const [mixW_A, setMixW_A] = useState(0.6);
  const [mixB, setMixB] = useState<EmotionName>('shy');
  const [mixW_B, setMixW_B] = useState(0.4);
  const [mixC, setMixC] = useState<EmotionName>('curious');
  const [mixW_C, setMixW_C] = useState(0);

  // Viseme tester & timeline visualizer
  const [heldViseme, setHeldViseme] = useState<VisemeId | null>(null);
  const heldVisemeRef = useRef<VisemeId | null>(null);
  heldVisemeRef.current = heldViseme;

  const [demoText, setDemoText] = useState('হ্যালো! কেমন আছো? How are you doing today?');
  const [demoTimeline, setDemoTimeline] = useState<VisemeTimeline | null>(null);
  const [demoClockSec, setDemoClockSec] = useState(0);
  const demoPlayingRef = useRef(false);
  const demoClockRef = useRef(0);
  const demoTimelineRef = useRef<VisemeTimeline | null>(null);

  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    const app = new Application();
    let skeleton: ReturnType<typeof createRigSkeleton> | null = null;

    const applyHeadCamera = () => {
      if (!skeleton) return;
      const w = app.screen.width;
      const h = app.screen.height;
      if (w <= 0 || h <= 0) return;
      // Zoom tight on head
      const scale = Math.min((w * 0.92) / 620, (h * 0.92) / 760);
      skeleton.rootContainer.scale.set(scale);
      skeleton.rootContainer.position.set(w / 2, h / 2 + 2990 * scale);
    };

    const init = async () => {
      await app.init({
        background: 0x030712,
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

      host.innerHTML = '';
      app.canvas.style.display = 'block';
      app.canvas.style.width = '100%';
      app.canvas.style.height = '100%';
      host.appendChild(app.canvas);

      const { textures } = await loadAllOpuTextures(OPU_MANIFEST.layers, (c) => {
        if (!disposed) setReadyCount(c);
      });
      if (disposed) return;

      skeleton = createRigSkeleton(OPU_MANIFEST.layers, new Map<string, Texture>(textures));
      app.stage.addChild(skeleton.rootContainer);
      applyHeadCamera();

      body.attachSkeleton(skeleton);
      face.attachSkeleton(skeleton);
      setWarnings(face.getMissingWarnings());

      let uiTick = 0;
      const zeroMouth: VisemeMouthShape = {
        mouthOpen: 0,
        mouthWidth: 0,
        pucker: 0,
        teethShow: 0,
        tongueShow: 0,
        lowerLipDrop: 0,
        lipPress: 0,
      };

      app.ticker.add((ticker) => {
        if (disposed) return;
        const dtSec = Math.min(1 / 20, ticker.deltaMS / 1000);

        if (heldVisemeRef.current) {
          face.setSpeakingStats(1, 0, VISEME_SHAPES[heldVisemeRef.current]);
        } else if (demoPlayingRef.current && demoTimelineRef.current) {
          demoClockRef.current += dtSec;
          const tl = demoTimelineRef.current;
          if (demoClockRef.current >= tl.totalDurationSec) {
            demoPlayingRef.current = false;
            face.setSpeakingStats(0, 0, zeroMouth);
          } else {
            const ev =
              tl.events.find((e) => demoClockRef.current <= e.endSec) ??
              tl.events[tl.events.length - 1];
            const base = VISEME_SHAPES[ev.viseme];
            face.setSpeakingStats(1, ev.isEmphasis ? 0.6 : 0, {
              mouthOpen: ev.shapeOverride?.mouthOpen ?? base.mouthOpen,
              mouthWidth: ev.shapeOverride?.mouthWidth ?? base.mouthWidth,
              pucker: ev.shapeOverride?.pucker ?? base.pucker,
              teethShow: ev.shapeOverride?.teethShow ?? base.teethShow,
              tongueShow: ev.shapeOverride?.tongueShow ?? base.tongueShow,
              lowerLipDrop: ev.shapeOverride?.lowerLipDrop ?? base.lowerLipDrop,
              lipPress: ev.shapeOverride?.lipPress ?? base.lipPress,
            });
          }
        } else {
          face.setSpeakingStats(0, 0, zeroMouth);
        }

        face.step(dtSec);
        body.step(dtSec);

        uiTick += dtSec;
        if (uiTick >= 0.12) {
          uiTick = 0;
          if (demoPlayingRef.current) {
            setDemoClockSec(demoClockRef.current);
          }
          const nextSnap = {} as Record<FaceParamName, number>;
          for (const p of ALL_FACE_PARAMS) {
            nextSnap[p] = face.getParam(p);
          }
          setParamSnapshot(nextSnap);
        }
      });
    };

    void init();

    const ro = new ResizeObserver(applyHeadCamera);
    ro.observe(host);

    return () => {
      disposed = true;
      ro.disconnect();
      face.destroy();
      body.destroy();
      app.destroy(true, { children: true });
    };
  }, [body, face]);

  const handleSliderChange = (name: FaceParamName, val: number) => {
    if (!manualMode) {
      setManualMode(true);
      face.setManualOverride(true);
    }
    face.setParam(name, val);
    const def = FACE_PARAM_DEFS[name];
    if (mirrorParams && def.mirrorPair) {
      face.setParam(def.mirrorPair, val);
    }
  };

  const handlePlayDemoTimeline = () => {
    const tl = textToVisemeTimeline(demoText, 1);
    setDemoTimeline(tl);
    demoTimelineRef.current = tl;
    demoClockRef.current = 0;
    demoPlayingRef.current = true;
    setDemoClockSec(0);
  };

  const handlePointerGaze = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.buttons !== 1) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    const ny = -((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    face.lookAt(nx, ny);
  };

  const groupParams = ALL_FACE_PARAMS.filter((p) => FACE_PARAM_DEFS[p].group === activeGroup);

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-slate-800 bg-[#070B14]">
        <h1 className="font-display text-base sm:text-lg font-semibold text-white">
          OPU Face & Expression Lab
        </h1>
        <nav className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="rounded-md border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-cyan-200 hover:bg-cyan-500/25"
          >
            Hologram App
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/dev/speak')}
            className="rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-slate-300 hover:text-white"
          >
            Speak Lab
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/dev/rig')}
            className="rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-slate-300 hover:text-white"
          >
            Rig Lab
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/dev/character')}
            className="rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-slate-300 hover:text-white"
          >
            Character Sheet
          </button>
        </nav>
      </header>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* Left: Close-up Face Canvas + Quick Actions */}
        <section className="lg:col-span-5 flex flex-col border-b lg:border-b-0 lg:border-r border-slate-800 bg-black">
          <div
            ref={hostRef}
            onPointerMove={handlePointerGaze}
            onPointerDown={handlePointerGaze}
            onDoubleClick={() => face.releaseLook()}
            className="relative w-full h-[360px] sm:h-[460px] lg:h-[520px] cursor-crosshair"
          >
            {readyCount < totalCount && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/90 text-xs font-mono text-cyan-300">
                Loading head layers ({readyCount}/{totalCount})
              </div>
            )}
          </div>

          <div className="p-3 bg-slate-950/90 border-t border-slate-800 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => face.triggerBlink()}
                className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1 hover:border-cyan-400"
              >
                Blink
              </button>
              {(
                ['wink_L', 'wink_R', 'eyeRoll', 'quick_glance', 'tear_up'] as SpecialEyeAction[]
              ).map((act) => (
                <button
                  key={act}
                  type="button"
                  onClick={() => face.triggerSpecialEye(act)}
                  className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1 hover:border-cyan-400"
                >
                  {act}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-slate-400 mr-1">Gaze:</span>
              {GAZE_MODES.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => face.setGazeMode(g)}
                  className="rounded border border-slate-700 bg-slate-900 px-2 py-1 hover:border-violet-400"
                >
                  {g}
                </button>
              ))}
              <button
                type="button"
                onClick={() => face.releaseLook()}
                className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-400 hover:text-white"
              >
                Reset Gaze
              </button>
            </div>

            {warnings.length > 0 && (
              <div className="rounded border border-amber-500/40 bg-amber-950/50 p-2 text-[11px] text-amber-200 max-h-24 overflow-y-auto">
                {warnings.map((w, i) => (
                  <div key={i}>{w}</div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right: Controls */}
        <section className="lg:col-span-7 overflow-y-auto p-4 space-y-6 max-h-[calc(100vh-58px)]">
          {/* 1. 28 Emotion Presets */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-cyan-300">28 Emotion Presets</h2>
              <button
                type="button"
                onClick={() => {
                  setManualMode(false);
                  face.setManualOverride(false);
                  face.returnToNeutral({ duration: 0.35 });
                  setSelectedEmotion('neutral');
                }}
                className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs hover:border-cyan-400"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Return to Neutral
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400">Intensity: {emoIntensity.toFixed(2)}</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={emoIntensity}
                  onChange={(e) => setEmoIntensity(Number(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Onset Duration: {emoDuration.toFixed(2)}s</span>
                <input
                  type="range"
                  min={0.1}
                  max={1.5}
                  step={0.05}
                  value={emoDuration}
                  onChange={(e) => setEmoDuration(Number(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </label>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5 text-[11px]">
              {ALL_EMOTION_NAMES.map((emo) => (
                <button
                  key={emo}
                  type="button"
                  onClick={() => {
                    setManualMode(false);
                    face.setManualOverride(false);
                    setSelectedEmotion(emo);
                    face.setEmotion(emo, { intensity: emoIntensity, duration: emoDuration });
                  }}
                  className={`rounded border px-2 py-1.5 truncate transition-colors ${
                    selectedEmotion === emo && !manualMode
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 font-semibold'
                      : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {emo}
                </button>
              ))}
            </div>
          </div>

          {/* 2. 3-Emotion Blend Lab */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-violet-300">Emotion Mix (3-Way Blend)</h2>
              <button
                type="button"
                onClick={() => {
                  setManualMode(false);
                  face.setManualOverride(false);
                  face.setEmotionMix(
                    { [mixA]: mixW_A, [mixB]: mixW_B, [mixC]: mixW_C },
                    { duration: emoDuration }
                  );
                }}
                className="rounded bg-violet-500 px-3 py-1 font-semibold text-slate-950 hover:bg-violet-400"
              >
                Apply Mix
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { label: 'Emotion 1', val: mixA, setVal: setMixA, w: mixW_A, setW: setMixW_A },
                { label: 'Emotion 2', val: mixB, setVal: setMixB, w: mixW_B, setW: setMixW_B },
                { label: 'Emotion 3', val: mixC, setVal: setMixC, w: mixW_C, setW: setMixW_C },
              ].map((row) => (
                <div key={row.label} className="space-y-1.5 rounded-lg bg-slate-950/60 p-2.5 border border-slate-800">
                  <select
                    value={row.val}
                    onChange={(e) => row.setVal(e.target.value as EmotionName)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-200"
                  >
                    {ALL_EMOTION_NAMES.map((em) => (
                      <option key={em} value={em}>
                        {em}
                      </option>
                    ))}
                  </select>
                  <div className="flex justify-between text-[11px] text-slate-400">
                    <span>{row.label}</span>
                    <span>{row.w.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={row.w}
                    onChange={(e) => row.setW(Number(e.target.value))}
                    className="w-full accent-violet-400"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* 3. Micro-Expressions & Asymmetry */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-emerald-300">Micro-Expressions</h2>
              <label className="flex items-center gap-2 cursor-pointer text-slate-300">
                <input
                  type="checkbox"
                  checked={autoAsymmetry}
                  onChange={(e) => {
                    setAutoAsymmetry(e.target.checked);
                    face.setAutoAsymmetry(e.target.checked);
                  }}
                  className="accent-emerald-400"
                />
                Auto Asymmetry (0.05–0.2 Hz)
              </label>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ALL_MICRO_EXPRESSIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => face.triggerMicro(m)}
                  className="rounded border border-slate-700 bg-slate-950 px-2.5 py-1 hover:border-emerald-400"
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* 4. All 12 Visemes (Hold) & Timeline Visualizer */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-3 text-xs">
            <h2 className="text-sm font-semibold text-cyan-300">
              Visemes (Hold Button) & Bilingual Timeline Demo
            </h2>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
              {ALL_VISEMES.map((v) => (
                <button
                  key={v}
                  type="button"
                  onPointerDown={() => setHeldViseme(v)}
                  onPointerUp={() => setHeldViseme(null)}
                  onPointerLeave={() => {
                    if (heldViseme === v) setHeldViseme(null);
                  }}
                  className={`rounded border px-2 py-1.5 font-mono font-semibold ${
                    heldViseme === v
                      ? 'border-cyan-400 bg-cyan-500/30 text-white'
                      : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-cyan-400/50'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <input
                type="text"
                value={demoText}
                onChange={(e) => setDemoText(e.target.value)}
                className="flex-1 min-w-[200px] rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
              />
              <button
                type="button"
                onClick={handlePlayDemoTimeline}
                className="rounded bg-cyan-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-cyan-400"
              >
                Animate Timeline
              </button>
            </div>

            {demoTimeline && (
              <div className="flex flex-wrap gap-1 max-h-28 overflow-y-auto pt-1">
                {demoTimeline.events.map((ev, i) => {
                  const active =
                    demoPlayingRef.current &&
                    demoClockSec >= ev.startSec &&
                    demoClockSec <= ev.endSec;
                  return (
                    <span
                      key={i}
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] border ${
                        active
                          ? 'border-cyan-300 bg-cyan-500 text-slate-950 font-bold'
                          : 'border-slate-800 bg-slate-950 text-slate-400'
                      }`}
                    >
                      {ev.viseme} ({demoText[ev.charIndex] ?? '·'})
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          {/* 5. 36 Face Parameter Sliders */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {GROUPS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setActiveGroup(g)}
                    className={`rounded px-2.5 py-1 capitalize ${
                      activeGroup === g
                        ? 'bg-cyan-500 text-slate-950 font-semibold'
                        : 'bg-slate-950 text-slate-300 border border-slate-800'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mirrorParams}
                    onChange={(e) => setMirrorParams(e.target.checked)}
                    className="accent-cyan-400"
                  />
                  Mirror L/R
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setManualMode(false);
                    face.resetParams();
                  }}
                  className="rounded border border-slate-700 bg-slate-950 px-2 py-1 hover:border-cyan-400"
                >
                  Reset Group
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {groupParams.map((p) => {
                const def = FACE_PARAM_DEFS[p];
                const val = paramSnapshot[p] ?? def.neutral;
                return (
                  <div
                    key={p}
                    className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-200">{def.label}</span>
                      <div className="flex items-center gap-2 font-mono text-[11px] text-cyan-300">
                        <span>{val.toFixed(2)}</span>
                        <button
                          type="button"
                          onClick={() => handleSliderChange(p, def.neutral)}
                          className="text-slate-500 hover:text-white"
                        >
                          0
                        </button>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={def.min}
                      max={def.max}
                      step={(def.max - def.min) / 100}
                      value={val}
                      onChange={(e) => handleSliderChange(p, Number(e.target.value))}
                      className="w-full accent-cyan-400"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
