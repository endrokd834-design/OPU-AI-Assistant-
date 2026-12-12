import { RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createOpuBody, type OpuRigController } from '../rig';
import type { RigStats } from '../types/rig';
import { OpuRigCanvas, type RigCameraPreset } from './OpuRigCanvas';
import { RigDebugPanel } from './RigDebugPanel';

export type AppRoute = '/' | '/dev/character' | '/dev/rig' | '/dev/face' | '/dev/speak';

interface RigDebugPageProps {
  onNavigate: (path: AppRoute) => void;
}

const INITIAL_STATS: RigStats = {
  fps: 60,
  frameTimeMs: 16.67,
  drawCalls: 0,
  activeGestures: 0,
  physicsNodes: 36,
  memoryMb: null,
};

export function RigDebugPage({ onNavigate }: RigDebugPageProps) {
  const [controller] = useState<OpuRigController>(() => createOpuBody(2026));
  const [preset, setPreset] = useState<RigCameraPreset>('full');
  const [stats, setStats] = useState<RigStats>(INITIAL_STATS);

  useEffect(() => {
    return () => {
      controller.destroy();
    };
  }, [controller]);

  const handleResetAll = () => {
    controller.setWind(0, 12);
    controller.setTalking(0);
    controller.setListening(false);
    controller.setThinking(false);
    controller.setIdle(true);
    controller.setPhysics(true);
    controller.setIkEnabled(true);
    controller.setTimeScale(1);
    controller.setPaused(false);
    void controller.returnToNeutral({ duration: 0.4 });
  };

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex flex-col overflow-x-hidden">
      {/* Top Bar Contract: 3 clean separated zones */}
      <header className="flex flex-wrap items-center justify-between gap-4 px-4 sm:px-6 py-3 border-b border-slate-800/90 bg-[#070B14]">
        <a
          href="/dev/rig"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/dev/rig');
          }}
          className="font-display text-base sm:text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          OPU Rig & Motion
        </a>

        <nav className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm font-medium text-slate-400">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Hologram Stage
          </a>
          <a
            href="/dev/character"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/dev/character');
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Character Sheet
          </a>
          <a
            href="/dev/rig"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/dev/rig');
            }}
            className="text-cyan-300 border-b border-cyan-400 pb-0.5 whitespace-nowrap shrink-0"
          >
            Rig & Motion
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={handleResetAll}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-950 bg-cyan-400 rounded-lg hover:bg-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset All</span>
          </button>
        </div>
      </header>

      {/* Live Telemetry Metadata Strip */}
      <div className="px-4 sm:px-6 py-2 border-b border-slate-800/70 bg-[#0A0F1C] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 font-mono tabular-nums">
        <div className="flex flex-wrap items-center gap-2">
          <span>FPS {stats.fps}</span>
          <span aria-hidden="true">·</span>
          <span>Frame {stats.frameTimeMs.toFixed(1)} ms</span>
          <span aria-hidden="true">·</span>
          <span>Draw batches ~{stats.drawCalls}</span>
          <span aria-hidden="true">·</span>
          <span>Active gestures {stats.activeGestures}</span>
          <span aria-hidden="true">·</span>
          <span>Physics nodes {stats.physicsNodes}</span>
          {stats.memoryMb !== null && (
            <>
              <span aria-hidden="true">·</span>
              <span>Heap {stats.memoryMb.toFixed(1)} MB</span>
            </>
          )}
        </div>
        <span className="text-slate-500">86 bones · 34 gestures · 120Hz Verlet</span>
      </div>

      {/* Main Responsive Rig Workspace: Portrait (stacked) + Desktop (2-column) */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_440px] min-h-0">
        <section className="relative bg-black h-[54vh] min-h-[380px] lg:h-[calc(100vh-98px)] lg:sticky lg:top-0 border-b lg:border-b-0 lg:border-r border-slate-800/90">
          <OpuRigCanvas
            controller={controller}
            preset={preset}
            onStatsUpdate={setStats}
          />
        </section>

        <aside className="bg-[#090D18] lg:max-h-[calc(100vh-98px)] lg:overflow-y-auto">
          <RigDebugPanel
            controller={controller}
            stats={stats}
            preset={preset}
            onPresetChange={setPreset}
          />
        </aside>
      </div>
    </div>
  );
}
