import { Play, Square, Volume2, VolumeX } from 'lucide-react';
import { Application, type Texture } from 'pixi.js';
import { useEffect, useRef, useState } from 'react';
import { OpuController, type OpuSnapshot } from '../app/controller';
import { loadAllOpuTextures, OPU_MANIFEST } from '../assets/opuLoader';
import { ALL_BRAIN_GESTURES, ALL_EMOTION_NAMES, ALL_GAZE_MODES, type BrainGestureName } from '../brain/schema';
import type { EmotionName, GazeMode } from '../face/params';
import { createRigSkeleton } from '../rig';
import { detectSentenceLang } from '../voice/langDetect';
import type { AppRoute } from './RigDebugPage';

interface DevSpeakPageProps {
  onNavigate: (path: AppRoute) => void;
}

const SAMPLE_JSON = JSON.stringify(
  {
    segments: [
      {
        text: 'হ্যালো বন্ধু! অনেক দিন পর দেখা হলো।',
        lang: 'bn',
        emotion: 'big_smile',
        emotionIntensity: 0.9,
        gesture: 'wave',
        gaze: 'user',
        speakSpeed: 1.0,
      },
      {
        text: 'Tell me everything, how was your day today?',
        lang: 'en',
        emotion: 'curious',
        emotionIntensity: 0.8,
        gesture: 'tilt_head_curious',
        gaze: 'user',
        speakSpeed: 1.02,
      },
    ],
  },
  null,
  2
);

export function DevSpeakPage({ onNavigate }: DevSpeakPageProps) {
  const [controller] = useState<OpuController>(() => new OpuController(2026));
  const [snap, setSnap] = useState<OpuSnapshot>(() => controller.getSnapshot());
  const [readyCount, setReadyCount] = useState(0);
  const [totalCount] = useState(OPU_MANIFEST.layers.length);

  const [text, setText] = useState('হ্যালো! আমি অপু। আজ তোমার দিন কেমন যাচ্ছে? Tell me how you feel!');
  const [emotion, setEmotion] = useState<EmotionName>('happy');
  const [intensity, setIntensity] = useState(0.8);
  const [gesture, setGesture] = useState<BrainGestureName>('explain_open_palm');
  const [gaze, setGaze] = useState<GazeMode>('user');
  const [speed, setSpeed] = useState(1.0);
  const [rawJson, setRawJson] = useState(SAMPLE_JSON);
  const [jsonResultNote, setJsonResultNote] = useState<string | null>(null);
  const [simulatingThink, setSimulatingThink] = useState(false);

  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const unsub = controller.subscribe(setSnap);
    void controller.tts.ensureVoices().then(() => setSnap(controller.getSnapshot()));
    return () => {
      unsub();
      controller.destroy();
    };
  }, [controller]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    const app = new Application();
    let skeleton: ReturnType<typeof createRigSkeleton> | null = null;

    const applyCamera = () => {
      if (!skeleton) return;
      const w = app.screen.width;
      const h = app.screen.height;
      if (w <= 0 || h <= 0) return;
      const scale = Math.min((w * 0.92) / 1380, (h * 0.92) / 3480);
      skeleton.rootContainer.scale.set(scale);
      skeleton.rootContainer.position.set(w / 2, h / 2 + 1655 * scale);
    };

    const init = async () => {
      await app.init({
        background: 0x020617,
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
      applyCamera();
      controller.attachSkeleton(skeleton);

      app.ticker.add((ticker) => {
        if (disposed) return;
        controller.step(ticker.deltaMS / 1000);
      });
    };

    void init();
    const ro = new ResizeObserver(applyCamera);
    ro.observe(host);

    return () => {
      disposed = true;
      ro.disconnect();
      controller.attachSkeleton(null);
      app.destroy(true, { children: true });
    };
  }, [controller]);

  const detectedLang = detectSentenceLang(text);
  const voices = controller.tts.getSelectedVoices();

  const handleSpeakNow = async () => {
    await controller.tts.unlock();
    if (controller.fsm.getState() === 'sleeping') {
      controller.fsm.transition('idle', 'dev speak');
    }
    await controller.playSegmentSequence([
      {
        text,
        lang: detectedLang,
        emotion,
        emotionIntensity: intensity,
        gesture,
        gaze,
        speakSpeed: speed,
      },
    ]);
  };

  const handlePlayJson = async () => {
    await controller.tts.unlock();
    const res = await controller.playRawAiJson(rawJson);
    setJsonResultNote(
      `Parsed ${res.segments.length} segment(s) ${res.isFallback ? '(fallback used)' : '(strict JSON)'}`
    );
  };

  const handleFakeThinkDelay = async () => {
    await controller.tts.unlock();
    setSimulatingThink(true);
    controller.fsm.transition('idle', 'reset');
    controller.fsm.transition('thinking', 'simulated delay');
    window.setTimeout(() => {
      setSimulatingThink(false);
      void handleSpeakNow();
    }, 6400);
  };

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-slate-800 bg-[#070B14]">
        <h1 className="font-display text-base sm:text-lg font-semibold text-white">
          OPU Voice, Lip-Sync & AI JSON Lab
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
            onClick={() => onNavigate('/dev/face')}
            className="rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-slate-300 hover:text-white"
          >
            Face Lab
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/dev/rig')}
            className="rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-slate-300 hover:text-white"
          >
            Rig Lab
          </button>
        </nav>
      </header>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        <section className="lg:col-span-5 relative bg-black border-b lg:border-b-0 lg:border-r border-slate-800 min-h-[380px]">
          <div ref={hostRef} className="w-full h-full min-h-[420px]" />
          {readyCount < totalCount && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/90 text-xs font-mono text-cyan-300">
              Loading OPU ({readyCount}/{totalCount})
            </div>
          )}
          {snap.captions.opuText && (
            <div className="absolute bottom-4 left-4 right-4 rounded-xl border border-cyan-500/40 bg-black/85 px-4 py-2 text-center text-sm text-white">
              {snap.captions.opuText}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 overflow-y-auto p-4 space-y-5 max-h-[calc(100vh-58px)] text-xs">
          {/* Speak Input & Controls */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-cyan-300">Direct Speech Synthesis</h2>
              <span className="rounded bg-slate-950 border border-slate-700 px-2 py-0.5 font-mono text-[11px] text-cyan-200">
                Auto Detected: {detectedLang === 'bn' ? 'BN (বাংলা)' : 'EN (English)'}
              </span>
            </div>

            <textarea
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-sm text-white"
            />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <label className="space-y-1">
                <span className="text-slate-400">Emotion</span>
                <select
                  value={emotion}
                  onChange={(e) => setEmotion(e.target.value as EmotionName)}
                  className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1"
                >
                  {ALL_EMOTION_NAMES.map((em) => (
                    <option key={em} value={em}>
                      {em}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-slate-400">Gesture</span>
                <select
                  value={gesture}
                  onChange={(e) => setGesture(e.target.value as BrainGestureName)}
                  className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1"
                >
                  {ALL_BRAIN_GESTURES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-slate-400">Gaze</span>
                <select
                  value={gaze}
                  onChange={(e) => setGaze(e.target.value as GazeMode)}
                  className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1"
                >
                  {ALL_GAZE_MODES.map((gz) => (
                    <option key={gz} value={gz}>
                      {gz}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-slate-400">Speed ({speed.toFixed(2)}x)</span>
                <input
                  type="range"
                  min={0.8}
                  max={1.25}
                  step={0.05}
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-slate-400">Emotion Intensity: {intensity.toFixed(2)}</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={intensity}
                onChange={(e) => setIntensity(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSpeakNow()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400"
              >
                <Play className="h-3.5 w-3.5" /> Speak
              </button>
              <button
                type="button"
                onClick={() => void controller.interrupt(false)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/50 bg-rose-950/50 px-3 py-2 text-rose-200 hover:bg-rose-950"
              >
                <Square className="h-3.5 w-3.5" /> Stop
              </button>
              <button
                type="button"
                onClick={() => controller.setMuted(!snap.muted)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-200"
              >
                {snap.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                {snap.muted ? 'Muted' : 'Sound On'}
              </button>
              <button
                type="button"
                disabled={simulatingThink}
                onClick={() => void handleFakeThinkDelay()}
                className="rounded-lg border border-violet-500/50 bg-violet-950/40 px-3 py-2 text-violet-200 hover:bg-violet-950/70 disabled:opacity-50"
              >
                {simulatingThink ? 'Thinking (6.4s)...' : 'Simulate Think → Reply'}
              </button>
            </div>
          </div>

          {/* Voice Diagnostics */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-2">
            <h2 className="text-sm font-semibold text-emerald-300">Voice & Lip-Sync Diagnostics</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px]">
              <div className="rounded bg-slate-950/70 p-2 border border-slate-800">
                <span className="text-slate-400">Bengali Voice: </span>
                <span className={voices.bnName ? 'text-emerald-300' : 'text-amber-300'}>
                  {voices.bnName ?? 'Not installed on this browser'}
                </span>
              </div>
              <div className="rounded bg-slate-950/70 p-2 border border-slate-800">
                <span className="text-slate-400">English Voice: </span>
                <span className="text-cyan-300">{voices.enName ?? 'Default system voice'}</span>
              </div>
              <div className="rounded bg-slate-950/70 p-2 border border-slate-800">
                <span className="text-slate-400">Lip-Sync Mode: </span>
                <span className="text-cyan-300">Mode {controller.lipSync.mode}</span>
              </div>
              <div className="rounded bg-slate-950/70 p-2 border border-slate-800">
                <span className="text-slate-400">Boundary Resync: </span>
                <span className="text-slate-200">
                  {controller.tts.isBoundarySupported() ? 'Confirmed active' : 'Timed/adaptive until spoken'}
                </span>
              </div>
            </div>
          </div>

          {/* AI JSON Playback Tester */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-violet-300">Paste AI JSON Replay</h2>
              <button
                type="button"
                onClick={() => void handlePlayJson()}
                className="rounded bg-violet-500 px-3 py-1 font-semibold text-slate-950 hover:bg-violet-400"
              >
                Parse & Play Segments
              </button>
            </div>
            <textarea
              rows={8}
              value={rawJson}
              onChange={(e) => setRawJson(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 font-mono text-[11px] text-slate-200"
            />
            {jsonResultNote && (
              <div className="text-[11px] font-mono text-emerald-300">{jsonResultNote}</div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
