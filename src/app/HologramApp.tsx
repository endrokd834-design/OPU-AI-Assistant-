import {
  Captions,
  Eraser,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Radio,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Application, Graphics, type Texture } from 'pixi.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { loadAllOpuTextures, OPU_MANIFEST } from '../assets/opuLoader';
import type { AppRoute } from '../dev/RigDebugPage';
import {
  DEFAULT_CALIBRATION,
  drawCalibrationGrid,
  loadCalibrationSettings,
  saveCalibrationSettings,
  type HologramCalibrationSettings,
} from '../hologram/calibration';
import { HologramEffectsLayer } from '../hologram/effects';
import {
  OfflineIndicator,
  PWAInstallButton,
  ServiceWorkerUpdateBanner,
} from '../hologram/pwa';
import type { QualityTier } from '../hologram/quality';
import { requestFullscreenSafe } from '../hologram/wakelock';
import { createRigSkeleton } from '../rig';
import { OpuController, type OpuSnapshot } from './controller';

interface HologramAppProps {
  onNavigate: (path: AppRoute) => void;
}

export function HologramApp({ onNavigate }: HologramAppProps) {
  const [controller] = useState<OpuController>(() => new OpuController(2026));
  const [snap, setSnap] = useState<OpuSnapshot>(() => controller.getSnapshot());
  const [calibration, setCalibration] = useState<HologramCalibrationSettings>(() =>
    loadCalibrationSettings()
  );

  const [readyCount, setReadyCount] = useState(0);
  const [totalCount] = useState(OPU_MANIFEST.layers.length);
  const [initError, setInitError] = useState<string | null>(null);
  const [hudVisible, setHudVisible] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [chatDrawerOpen, setChatDrawerOpen] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [detectedTier, setDetectedTier] = useState<QualityTier>('high');

  const hostRef = useRef<HTMLDivElement | null>(null);
  const appRef = useRef<Application | null>(null);
  const skeletonRef = useRef<ReturnType<typeof createRigSkeleton> | null>(null);
  const fxRef = useRef<HologramEffectsLayer | null>(null);
  const calGfxRef = useRef<Graphics | null>(null);
  const hudTimerRef = useRef<number | null>(null);
  const calRef = useRef(calibration);
  calRef.current = calibration;
  const snapRef = useRef(snap);
  snapRef.current = snap;

  useEffect(() => {
    const unsub = controller.subscribe(setSnap);
    return () => {
      unsub();
      controller.destroy();
    };
  }, [controller]);

  const bumpHudActivity = useCallback(() => {
    setHudVisible(true);
    if (hudTimerRef.current !== null) {
      window.clearTimeout(hudTimerRef.current);
    }
    hudTimerRef.current = window.setTimeout(() => {
      setHudVisible(false);
    }, 4000);
  }, []);

  useEffect(() => {
    bumpHudActivity();
    return () => {
      if (hudTimerRef.current !== null) window.clearTimeout(hudTimerRef.current);
    };
  }, [bumpHudActivity]);

  const applyCameraAndCalibration = useCallback(() => {
    const app = appRef.current;
    const sk = skeletonRef.current;
    const fx = fxRef.current;
    const calGfx = calGfxRef.current;
    if (!app || !sk) return;

    const w = app.screen.width;
    const h = app.screen.height;
    if (w <= 0 || h <= 0) return;

    const c = calRef.current;
    // Slightly tighter framing so hologram floats grandly inside portrait or landscape screens
    const baseScale = Math.min((w * 0.9) / 1420, (h * 0.9) / 3560);
    const scale = baseScale * c.scale;
    const mirrorSign = c.mirrorFlip ? -1 : 1;

    sk.rootContainer.scale.set(scale * mirrorSign, scale);
    const posX = w / 2;
    const posY = h * 0.52 + 1655 * scale + c.verticalOffset;
    sk.rootContainer.position.set(posX, posY);

    if (fx) {
      fx.setViewport(w, h);
      fx.setBrightness(c.brightness);
      fx.setQualityOverride(c.qualityOverride);
      fx.backContainer.scale.set(scale);
      fx.backContainer.position.set(posX, posY);
      fx.frontContainer.scale.set(scale);
      fx.frontContainer.position.set(posX, posY);
    }

    if (calGfx) {
      drawCalibrationGrid(calGfx, w, h, c.showGrid);
    }
  }, []);

  useEffect(() => {
    saveCalibrationSettings(calibration);
    applyCameraAndCalibration();
  }, [calibration, applyCameraAndCalibration]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let tabHidden = document.visibilityState === 'hidden';
    const app = new Application();
    const fx = new HologramEffectsLayer();
    const calGfx = new Graphics();
    fxRef.current = fx;
    calGfxRef.current = calGfx;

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

        const { textures } = await loadAllOpuTextures(OPU_MANIFEST.layers, (loaded) => {
          if (!disposed) setReadyCount(loaded);
        });
        if (disposed) return;

        const texMap = new Map<string, Texture>(textures);
        const skeleton = createRigSkeleton(OPU_MANIFEST.layers, texMap);
        skeletonRef.current = skeleton;

        app.stage.addChild(fx.backContainer);
        app.stage.addChild(skeleton.rootContainer);
        app.stage.addChild(fx.frontContainer);
        app.stage.addChild(calGfx);

        fx.attachCharacterContainer(skeleton.rootContainer);
        controller.attachSkeleton(skeleton);
        applyCameraAndCalibration();

        let tierAccum = 0;
        app.ticker.add((ticker) => {
          if (disposed || tabHidden) return;
          const dtSec = ticker.deltaMS / 1000;
          controller.step(dtSec);

          const bodyState = controller.body.getState();
          const lipSample = controller.lipSync.sample;
          const activeSnap = snapRef.current;

          fx.step(dtSec, {
            emotion: controller.face.getDominantEmotion(),
            hoverOffsetY: bodyState.hoverOffset.y,
            speechWeight: lipSample.speechWeight,
            listening: activeSnap.state === 'listening',
          });

          tierAccum += dtSec;
          if (tierAccum >= 1.5) {
            tierAccum = 0;
            const curTier = fx.quality.getTier();
            setDetectedTier(curTier);
          }
        });
      } catch (err) {
        if (!disposed) {
          setInitError(err instanceof Error ? err.message : 'Hologram renderer failed');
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
        applyCameraAndCalibration();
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
      fx.destroy();
      calGfx.destroy();
      if (skeletonRef.current) {
        skeletonRef.current.destroy();
        skeletonRef.current = null;
      }
      if (appRef.current) {
        appRef.current.destroy(true, { children: true });
        appRef.current = null;
      }
    };
  }, [controller, applyCameraAndCalibration]);

  const handleWakeTap = async () => {
    bumpHudActivity();
    void requestFullscreenSafe();
    await controller.wakeUp();
  };

  const handleCanvasTap = () => {
    bumpHudActivity();
    if (snap.state === 'speaking' || snap.state === 'thinking') {
      void controller.interrupt(snap.micActive);
    }
  };

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    const txt = draftText.trim();
    if (!txt) return;
    setDraftText('');
    bumpHudActivity();
    await controller.handleUserInput(txt);
  };

  const stateLabel =
    snap.state === 'listening'
      ? 'Listening...'
      : snap.state === 'thinking'
        ? 'Thinking...'
        : snap.state === 'speaking'
          ? 'Speaking (tap OPU to interrupt)'
          : snap.state === 'sleeping'
            ? 'Sleeping'
            : 'Ready';

  const hudOpacityClass =
    hudVisible || settingsOpen || chatDrawerOpen || snap.state === 'listening'
      ? 'opacity-100'
      : 'opacity-20 hover:opacity-100 focus-within:opacity-100';

  return (
    <main
      className="relative w-screen h-[100dvh] bg-black text-slate-100 overflow-hidden select-none"
      onPointerMove={bumpHudActivity}
      onPointerDown={bumpHudActivity}
    >
      {/* Pure Black PixiJS Hologram Stage */}
      <div
        ref={hostRef}
        onClick={handleCanvasTap}
        className="w-full h-full cursor-pointer"
      />

      <ServiceWorkerUpdateBanner />

      {/* Loading Indicator */}
      {readyCount < totalCount && !initError && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/90">
          <div className="flex flex-col items-center gap-3">
            <Sparkles className="h-7 w-7 text-cyan-400 animate-pulse" />
            <p className="font-mono text-xs text-cyan-300 tracking-wider">
              Initializing OPU Hologram ({readyCount}/{totalCount})
            </p>
          </div>
        </div>
      )}

      {/* Renderer Fatal Error */}
      {initError && (
        <div className="absolute inset-0 flex items-center justify-center bg-black p-6">
          <p className="font-mono text-sm text-rose-400">{initError}</p>
        </div>
      )}

      {/* Wake Welcome Overlay */}
      {snap.state === 'sleeping' && readyCount >= totalCount && !initError && (
        <div
          onClick={() => void handleWakeTap()}
          className="absolute inset-0 z-30 flex flex-col items-center justify-end pb-20 sm:pb-24 bg-gradient-to-t from-black/85 via-transparent to-black/40 cursor-pointer"
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void handleWakeTap();
            }}
            className="group relative flex items-center gap-3 rounded-full border border-cyan-400/70 bg-slate-950/85 px-7 py-3.5 text-sm sm:text-base font-medium text-cyan-100 shadow-[0_0_32px_rgba(0,240,255,0.28)] backdrop-blur-md transition-all hover:scale-105 hover:border-cyan-300"
          >
            <Sparkles className="h-5 w-5 text-cyan-300 group-hover:rotate-12 transition-transform" />
            <span>Tap to wake OPU</span>
          </button>
          <p className="mt-3 text-xs text-slate-400">
            অপুর সাথে কথা বলতে ট্যাপ করো · বাংলা ও ইংরেজি
          </p>
        </div>
      )}

      {/* Top Auto-Hiding HUD Bar */}
      <header
        className={`pointer-events-none absolute top-0 left-0 right-0 z-20 flex flex-wrap items-center justify-between gap-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] transition-opacity duration-500 ${hudOpacityClass}`}
      >
        <div className="pointer-events-auto flex items-center gap-2">
          <OfflineIndicator />
          <PWAInstallButton />
          {snap.statusError && (
            <span className="rounded-lg border border-rose-500/40 bg-rose-950/75 px-2.5 py-1 text-[11px] text-rose-200 backdrop-blur-md">
              {snap.statusError}
            </span>
          )}
        </div>

        <nav className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void requestFullscreenSafe()}
            title="Fullscreen"
            className="rounded-lg border border-slate-800 bg-black/75 p-2 text-slate-300 hover:border-cyan-400/60 hover:text-cyan-200 backdrop-blur-md"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <a
            href="/dev/face"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/dev/face');
            }}
            className="rounded-lg border border-slate-800 bg-black/75 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:border-cyan-400/60 hover:text-cyan-200 backdrop-blur-md"
          >
            Face
          </a>
          <a
            href="/dev/speak"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/dev/speak');
            }}
            className="rounded-lg border border-slate-800 bg-black/75 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:border-cyan-400/60 hover:text-cyan-200 backdrop-blur-md"
          >
            Speak
          </a>
          <a
            href="/dev/rig"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/dev/rig');
            }}
            className="rounded-lg border border-slate-800 bg-black/75 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:border-cyan-400/60 hover:text-cyan-200 backdrop-blur-md"
          >
            Rig
          </a>
          <a
            href="/dev/character"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/dev/character');
            }}
            className="hidden sm:inline-block rounded-lg border border-slate-800 bg-black/75 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:border-cyan-400/60 hover:text-cyan-200 backdrop-blur-md"
          >
            Sheet
          </a>
        </nav>
      </header>

      {/* Live Captions & Missing Bengali Voice Notice */}
      <div className="pointer-events-none absolute left-4 right-4 bottom-28 sm:bottom-32 z-20 flex flex-col items-center gap-2">
        {snap.captions.interimUserText && (
          <div className="max-w-lg rounded-xl border border-cyan-500/35 bg-slate-950/75 px-3.5 py-1.5 text-xs text-cyan-200 backdrop-blur-md">
            You: {snap.captions.interimUserText}
          </div>
        )}

        {(snap.captions.enabled || snap.muted) && snap.captions.opuText && (
          <div className="max-w-xl rounded-2xl border border-cyan-400/35 bg-black/80 px-5 py-2.5 text-center text-sm sm:text-base font-medium leading-relaxed text-white shadow-[0_0_24px_rgba(0,240,255,0.16)] backdrop-blur-md">
            {snap.captions.opuText}
          </div>
        )}

        {snap.captions.enabled && snap.captions.missingVoiceNotice && (
          <div className="pointer-events-auto max-w-md rounded-lg border border-amber-500/40 bg-amber-950/80 px-3 py-1.5 text-[11px] text-amber-200 backdrop-blur-md flex items-center gap-2">
            <span className="flex-1">{snap.captions.missingVoiceNotice}</span>
            <button
              type="button"
              onClick={() => controller.captions.showMissingVoiceNotice(null)}
              className="text-amber-300 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Text Prompt Drawer */}
      {chatDrawerOpen && (
        <form
          onSubmit={(e) => void handleSendText(e)}
          className="absolute bottom-24 left-1/2 -translate-x-1/2 z-30 w-[min(92vw,32rem)] flex items-center gap-2 rounded-2xl border border-cyan-500/40 bg-slate-950/90 p-2 backdrop-blur-md shadow-2xl"
        >
          <input
            type="text"
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            placeholder="বাংলা বা ইংরেজিতে কিছু লিখো..."
            maxLength={1000}
            className="flex-1 bg-transparent px-3 py-1.5 text-sm text-white placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!draftText.trim()}
            className="rounded-xl bg-cyan-500 p-2.5 text-slate-950 hover:bg-cyan-400 disabled:opacity-40 transition-colors"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      )}

      {/* Projection & Hologram Calibration Sheet */}
      {settingsOpen && (
        <aside className="absolute right-4 bottom-24 z-30 w-72 rounded-2xl border border-slate-700/80 bg-slate-950/95 p-4 text-xs text-slate-200 shadow-2xl backdrop-blur-md space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="font-semibold text-cyan-300">Projection Calibration</span>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <label className="flex items-center justify-between cursor-pointer">
            <span>Mirror Flip (Pyramid)</span>
            <input
              type="checkbox"
              checked={calibration.mirrorFlip}
              onChange={(e) =>
                setCalibration((c) => ({ ...c, mirrorFlip: e.target.checked }))
              }
              className="accent-cyan-400"
            />
          </label>

          <label className="flex items-center justify-between cursor-pointer">
            <span>Alignment Grid</span>
            <input
              type="checkbox"
              checked={calibration.showGrid}
              onChange={(e) =>
                setCalibration((c) => ({ ...c, showGrid: e.target.checked }))
              }
              className="accent-cyan-400"
            />
          </label>

          <label className="flex items-center justify-between cursor-pointer">
            <span>Hands-Free Barge-In</span>
            <input
              type="checkbox"
              checked={snap.handsFree}
              onChange={(e) => controller.setHandsFree(e.target.checked)}
              className="accent-cyan-400"
            />
          </label>

          <div>
            <div className="flex justify-between text-[11px] text-slate-400 mb-1">
              <span>Size Scale</span>
              <span>{calibration.scale.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.6}
              max={1.4}
              step={0.02}
              value={calibration.scale}
              onChange={(e) =>
                setCalibration((c) => ({ ...c, scale: Number(e.target.value) }))
              }
              className="w-full accent-cyan-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] text-slate-400 mb-1">
              <span>Vertical Offset</span>
              <span>{calibration.verticalOffset}px</span>
            </div>
            <input
              type="range"
              min={-200}
              max={200}
              step={4}
              value={calibration.verticalOffset}
              onChange={(e) =>
                setCalibration((c) => ({
                  ...c,
                  verticalOffset: Number(e.target.value),
                }))
              }
              className="w-full accent-cyan-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] text-slate-400 mb-1">
              <span>Hologram Brightness</span>
              <span>{Math.round(calibration.brightness * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.65}
              max={1.25}
              step={0.05}
              value={calibration.brightness}
              onChange={(e) =>
                setCalibration((c) => ({
                  ...c,
                  brightness: Number(e.target.value),
                }))
              }
              className="w-full accent-cyan-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] text-slate-400 mb-1">
              <span>Quality Tier ({detectedTier})</span>
            </div>
            <select
              value={calibration.qualityOverride}
              onChange={(e) =>
                setCalibration((c) => ({
                  ...c,
                  qualityOverride: e.target.value as 'auto' | QualityTier,
                }))
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-200"
            >
              <option value="auto">Auto (Measured: {detectedTier})</option>
              <option value="high">High (Glow + Glitch + 110 particles)</option>
              <option value="medium">Medium (Balanced Mobile)</option>
              <option value="low">Low (Max Battery / 60fps)</option>
            </select>
          </div>

          <div className="flex items-center gap-2 pt-1 border-t border-slate-800">
            <button
              type="button"
              onClick={() => controller.forgetConversation()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/40 px-2.5 py-1.5 text-[11px] text-rose-200 hover:bg-rose-950/70"
            >
              <Eraser className="h-3.5 w-3.5" />
              Forget Chat
            </button>
            <button
              type="button"
              onClick={() => setCalibration({ ...DEFAULT_CALIBRATION })}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] text-slate-300 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </aside>
      )}

      {/* Bottom Auto-Hiding Hologram Controls */}
      {snap.state !== 'sleeping' && (
        <footer
          className={`pointer-events-none absolute bottom-0 left-0 right-0 z-20 flex items-center justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))] transition-opacity duration-500 ${hudOpacityClass}`}
        >
          <div className="pointer-events-auto flex items-center gap-2 sm:gap-3 rounded-2xl border border-slate-800/80 bg-black/75 px-3 py-2 backdrop-blur-md shadow-2xl">
            <button
              type="button"
              onClick={() => setChatDrawerOpen((v) => !v)}
              title="Type message"
              className={`rounded-xl p-2.5 transition-colors ${
                chatDrawerOpen
                  ? 'bg-cyan-500/25 text-cyan-300'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <MessageSquare className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => controller.setMuted(!snap.muted)}
              title={snap.muted ? 'Unmute voice' : 'Mute voice'}
              className={`rounded-xl p-2.5 transition-colors ${
                snap.muted ? 'bg-rose-500/20 text-rose-300' : 'text-slate-300 hover:text-white'
              }`}
            >
              {snap.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            {/* Primary Large Tactile Mic Button */}
            <button
              type="button"
              onClick={() => void controller.toggleMic()}
              title={snap.micActive ? 'Stop listening' : 'Talk to OPU'}
              className={`relative flex items-center gap-2 rounded-full px-5 py-3 text-xs sm:text-sm font-semibold transition-all ${
                snap.micActive
                  ? 'bg-cyan-400 text-slate-950 shadow-[0_0_28px_rgba(0,240,255,0.65)]'
                  : 'border border-cyan-500/60 bg-slate-900/90 text-cyan-200 hover:bg-slate-800'
              }`}
              style={
                snap.micActive
                  ? {
                      boxShadow: `0 0 ${16 + Math.round(snap.audioLevel * 32)}px rgba(0,240,255,0.75)`,
                    }
                  : undefined
              }
            >
              {snap.micActive ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
              <span className="hidden xs:inline">{stateLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => controller.setCaptionsEnabled(!snap.captions.enabled)}
              title="Toggle captions"
              className={`rounded-xl p-2.5 transition-colors ${
                snap.captions.enabled
                  ? 'bg-cyan-500/25 text-cyan-300'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Captions className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => controller.setHandsFree(!snap.handsFree)}
              title="Hands-free voice barge-in"
              className={`hidden sm:inline-flex rounded-xl p-2.5 transition-colors ${
                snap.handsFree
                  ? 'bg-violet-500/25 text-violet-300'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Radio className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen((v) => !v)}
              title="Projection Settings"
              className={`rounded-xl p-2.5 transition-colors ${
                settingsOpen
                  ? 'bg-cyan-500/25 text-cyan-300'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
          </div>
        </footer>
      )}
    </main>
  );
}
