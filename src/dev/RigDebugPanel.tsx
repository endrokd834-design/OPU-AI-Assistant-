import {
  Activity,
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Pause,
  Play,
  RotateCcw,
  Save,
  SkipForward,
  Terminal,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ALL_BONE_NAMES, ALL_GESTURE_NAMES, BONE_DEFS, type OpuRigController } from '../rig';
import { buildSyncCurlPose } from '../rig/handpose';
import type {
  BendGapReport,
  BodyState,
  BoneName,
  GestureName,
  HandPoseName,
  RigEventLogEntry,
  RigStats,
  ZOrderPreset,
} from '../types/rig';
import type { RigCameraPreset } from './OpuRigCanvas';

interface RigDebugPanelProps {
  controller: OpuRigController;
  stats: RigStats;
  preset: RigCameraPreset;
  onPresetChange: (preset: RigCameraPreset) => void;
}

type GroupKey =
  | 'body'
  | 'head'
  | 'leftArm'
  | 'rightArm'
  | 'leftHand'
  | 'rightHand'
  | 'leftLeg'
  | 'rightLeg'
  | 'hair'
  | 'gown'
  | 'accessory';

const BONE_GROUPS: Array<{ key: GroupKey; label: string }> = [
  { key: 'body', label: 'Body & Torso' },
  { key: 'head', label: 'Head & Look-At' },
  { key: 'leftArm', label: 'Left Arm & Z-Order' },
  { key: 'rightArm', label: 'Right Arm & Z-Order' },
  { key: 'leftHand', label: 'Left Hand & Fingers' },
  { key: 'rightHand', label: 'Right Hand & Fingers' },
  { key: 'leftLeg', label: 'Left Leg & Boot' },
  { key: 'rightLeg', label: 'Right Leg & Boot' },
  { key: 'hair', label: 'Hair Chains' },
  { key: 'gown', label: 'Galaxy Gown Chains' },
  { key: 'accessory', label: 'Chest, Bust & Headset Mic' },
];

const HAND_POSE_NAMES: HandPoseName[] = [
  'relaxed',
  'open',
  'fist',
  'point',
  'ok',
  'thumbsUp',
  'peace',
];

const SAMPLE_JSON_CMD = `[
  { "bone": "upper_arm_R", "angle": -48, "duration": 0.45 },
  { "gesture": "wave", "speed": 1.0, "intensity": 1.0 }
]`;

function formatGestureLabel(name: GestureName): string {
  return name.replace(/_/g, ' ');
}

export function RigDebugPanel({
  controller,
  stats,
  preset,
  onPresetChange,
}: RigDebugPanelProps) {
  const [bodyState, setBodyState] = useState<BodyState>(() => controller.getState());
  const [eventLog, setEventLog] = useState<RigEventLogEntry[]>(() => controller.getEventLog());

  const [expandedGroups, setExpandedGroups] = useState<Record<GroupKey, boolean>>({
    body: true,
    head: true,
    leftArm: true,
    rightArm: false,
    leftHand: false,
    rightHand: false,
    leftLeg: false,
    rightLeg: false,
    hair: false,
    gown: false,
    accessory: false,
  });

  // Debug overlays & time controls
  const [showJoints, setShowJoints] = useState(false);
  const [showBoneLines, setShowBoneLines] = useState(false);
  const [showBoundingBoxes, setShowBoundingBoxes] = useState(false);
  const [showZOrder, setShowZOrder] = useState(false);
  const [selectedBone, setSelectedBone] = useState<BoneName | null>(null);
  const [slowMo, setSlowMo] = useState(false);
  const [paused, setPaused] = useState(false);

  // Gesture controls
  const [gestureSpeed, setGestureSpeed] = useState(1);
  const [gestureIntensity, setGestureIntensity] = useState(1);
  const [gestureMirror, setGestureMirror] = useState(false);
  const [gestureLoop, setGestureLoop] = useState(false);

  // Hand sync curl states
  const [curlDegL, setCurlDegL] = useState(0);
  const [curlDegR, setCurlDegR] = useState(0);

  // LookAt & Head turn sliders
  const [lookX, setLookX] = useState(0);
  const [lookY, setLookY] = useState(0);

  // Talking / Listening / Thinking controls
  const [listening, setListening] = useState(false);
  const [thinking, setThinking] = useState(false);

  // Saved poses UI
  const [newPoseName, setNewPoseName] = useState('');

  // JSON Command Box
  const [jsonText, setJsonText] = useState(SAMPLE_JSON_CMD);
  const [jsonFeedback, setJsonFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Bend test result & clipboard state
  const [bendReport, setBendReport] = useState<BendGapReport | null>(null);
  const [copiedDiag, setCopiedDiag] = useState(false);

  // Poll state cleanly at ~8Hz so UI stays synchronized without bogging down 60fps Pixi ticker
  useEffect(() => {
    const id = window.setInterval(() => {
      setBodyState(controller.getState());
      setEventLog(controller.getEventLog());
    }, 125);
    return () => window.clearInterval(id);
  }, [controller]);

  // Sync debug visualization options to skeleton
  useEffect(() => {
    controller.setDebugOptions({
      showJoints,
      showBoneLines,
      showBoundingBoxes,
      showZOrder,
      selectedBone,
    });
  }, [controller, showJoints, showBoneLines, showBoundingBoxes, showZOrder, selectedBone]);

  const bonesByGroup = useMemo(() => {
    const map: Record<GroupKey, BoneName[]> = {
      body: [],
      head: [],
      leftArm: [],
      rightArm: [],
      leftHand: [],
      rightHand: [],
      leftLeg: [],
      rightLeg: [],
      hair: [],
      gown: [],
      accessory: [],
    };
    for (const name of ALL_BONE_NAMES) {
      map[BONE_DEFS[name].group].push(name);
    }
    return map;
  }, []);

  const toggleGroup = (key: GroupKey) => {
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleBoneSlide = (bone: BoneName, deg: number) => {
    setSelectedBone(bone);
    void controller.setBone(bone, deg, { duration: 0.04 });
    setBodyState(controller.getState());
  };

  const handleBoneReset = (bone: BoneName) => {
    void controller.setBone(bone, 0, { duration: 0.25 });
    setBodyState(controller.getState());
  };

  const handleBoneMirror = (bone: BoneName) => {
    const current = bodyState.angles[bone] ?? 0;
    void controller.setBone(bone, current, { duration: 0.2, mirror: true });
    setBodyState(controller.getState());
  };

  const handleRunBendTest = () => {
    const report = controller.runBendTest();
    setBendReport(report);
    setEventLog(controller.getEventLog());
  };

  const handleJsonRun = () => {
    const res = controller.executeCommands(jsonText);
    if (res.ok) {
      setJsonFeedback({
        ok: true,
        message: `Executed ${res.executed} command${res.executed === 1 ? '' : 's'}.`,
      });
    } else {
      setJsonFeedback({
        ok: false,
        message: res.errors.join(' | '),
      });
    }
    setBodyState(controller.getState());
    setEventLog(controller.getEventLog());
  };

  const handleCopyDiagnostics = () => {
    const payload = {
      timestamp: new Date().toISOString(),
      stats,
      ikEnabled: bodyState.ikEnabled,
      physicsEnabled: bodyState.physicsEnabled,
      idleEnabled: bodyState.idleEnabled,
      zPresets: bodyState.zPresets,
      activeGestures: bodyState.activeGestures,
      bendTest: bendReport,
      recentEvents: eventLog.slice(0, 20),
    };
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
    }
    setCopiedDiag(true);
    window.setTimeout(() => setCopiedDiag(false), 1500);
  };

  const activeGestureNames = useMemo(
    () => new Set(bodyState.activeGestures.map((g) => g.name)),
    [bodyState.activeGestures]
  );

  return (
    <div className="flex flex-col divide-y divide-slate-800/80 text-slate-100">
      {/* Camera Presets & Simulation Controls */}
      <section className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-white">Camera & Time</h2>
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'full', label: 'Full' },
                { id: 'head', label: 'Head' },
                { id: 'torso', label: 'Torso' },
                { id: 'hands', label: 'Hands' },
                { id: 'boots', label: 'Boots' },
              ] as const
            ).map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => onPresetChange(cam.id)}
                className={`min-h-[36px] px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  preset === cam.id
                    ? 'bg-slate-100 text-slate-950'
                    : 'bg-[#0D1322] text-slate-300 border border-slate-800 hover:border-slate-700'
                }`}
              >
                {cam.label}
              </button>
            ))}
          </div>
        </div>

        {/* Subsystem & Playback Toggles */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => {
              controller.setIkEnabled(!bodyState.ikEnabled);
              setBodyState(controller.getState());
            }}
            className={`min-h-[44px] px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
              bodyState.ikEnabled
                ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-200'
                : 'bg-[#0D1322] border-slate-800 text-slate-400'
            }`}
          >
            IK: {bodyState.ikEnabled ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={() => {
              controller.setPhysics(!bodyState.physicsEnabled);
              setBodyState(controller.getState());
            }}
            className={`min-h-[44px] px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
              bodyState.physicsEnabled
                ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-200'
                : 'bg-[#0D1322] border-slate-800 text-slate-400'
            }`}
          >
            Physics: {bodyState.physicsEnabled ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={() => {
              controller.setIdle(!bodyState.idleEnabled);
              setBodyState(controller.getState());
            }}
            className={`min-h-[44px] px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
              bodyState.idleEnabled
                ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-200'
                : 'bg-[#0D1322] border-slate-800 text-slate-400'
            }`}
          >
            Idle Life: {bodyState.idleEnabled ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={() => {
              controller.clearIk();
              setBodyState(controller.getState());
            }}
            className="min-h-[44px] px-3 py-2 text-xs font-medium rounded-lg border border-slate-800 bg-[#0D1322] text-slate-200 hover:border-slate-600 transition-colors cursor-pointer"
          >
            Clear IK Pins
          </button>
        </div>

        {/* Debug Overlays */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => setShowJoints((v) => !v)}
            className={`min-h-[40px] px-2.5 py-1.5 text-xs rounded-md border transition-colors cursor-pointer ${
              showJoints
                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                : 'bg-[#0D1322] border-slate-800 text-slate-400'
            }`}
          >
            Joints
          </button>
          <button
            type="button"
            onClick={() => setShowBoneLines((v) => !v)}
            className={`min-h-[40px] px-2.5 py-1.5 text-xs rounded-md border transition-colors cursor-pointer ${
              showBoneLines
                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                : 'bg-[#0D1322] border-slate-800 text-slate-400'
            }`}
          >
            Bone Lines
          </button>
          <button
            type="button"
            onClick={() => setShowBoundingBoxes((v) => !v)}
            className={`min-h-[40px] px-2.5 py-1.5 text-xs rounded-md border transition-colors cursor-pointer ${
              showBoundingBoxes
                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                : 'bg-[#0D1322] border-slate-800 text-slate-400'
            }`}
          >
            Bounds
          </button>
          <button
            type="button"
            onClick={() => setShowZOrder((v) => !v)}
            className={`min-h-[40px] px-2.5 py-1.5 text-xs rounded-md border transition-colors cursor-pointer ${
              showZOrder
                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                : 'bg-[#0D1322] border-slate-800 text-slate-400'
            }`}
          >
            Z-Order Tint
          </button>
        </div>

        {/* Time Scale / Pause / Step / Bend Audit */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !slowMo;
              setSlowMo(next);
              controller.setTimeScale(next ? 0.25 : 1);
            }}
            className={`min-h-[44px] px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
              slowMo
                ? 'bg-amber-500/15 border-amber-400/50 text-amber-200'
                : 'bg-[#0D1322] border-slate-800 text-slate-300'
            }`}
          >
            Slow-Mo 0.25×
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !paused;
              setPaused(next);
              controller.setPaused(next);
            }}
            className={`min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
              paused
                ? 'bg-rose-500/15 border-rose-400/50 text-rose-200'
                : 'bg-[#0D1322] border-slate-800 text-slate-300'
            }`}
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span>{paused ? 'Resume' : 'Pause'}</span>
          </button>

          <button
            type="button"
            disabled={!paused}
            onClick={() => controller.stepSingleFrame(1 / 60)}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-800 bg-[#0D1322] text-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <SkipForward className="w-3.5 h-3.5" />
            <span>Step</span>
          </button>

          <button
            type="button"
            onClick={handleRunBendTest}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20 cursor-pointer ml-auto"
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Run Bend Test</span>
          </button>
        </div>

        {bendReport && (
          <div
            className={`rounded-lg border p-3 text-xs ${
              bendReport.passed
                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
            }`}
          >
            <div className="flex items-center justify-between font-mono tabular-nums">
              <span className="font-semibold">
                {bendReport.passed ? 'BEND AUDIT PASS' : 'BEND AUDIT FAIL'}
              </span>
              <span>
                {bendReport.testedBones} joints · {bendReport.testedFrames} poses · maxGap{' '}
                {bendReport.maxGapPx} px
              </span>
            </div>
            {bendReport.issues.length > 0 && (
              <ul className="mt-2 space-y-1 font-mono text-[11px] max-h-28 overflow-y-auto">
                {bendReport.issues.map((iss, idx) => (
                  <li key={`${iss.bone}-${idx}`}>
                    {iss.bone} @ {iss.angleDeg}°: {iss.parentLayer} ↔ {iss.childLayer} ({iss.gapPx}{' '}
                    px)
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Wind, Physics & Talking Hooks */}
      <section className="p-4 space-y-4">
        <h2 className="font-display text-sm font-semibold text-white">
          Wind & Speech-Body Hooks
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1">
            <div className="flex justify-between text-xs text-slate-300 font-mono tabular-nums">
              <span>Wind Strength</span>
              <span>{bodyState.windStrength.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={bodyState.windStrength}
              onChange={(e) => {
                controller.setWind(Number(e.target.value), bodyState.windDirection);
                setBodyState(controller.getState());
              }}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </label>

          <label className="space-y-1">
            <div className="flex justify-between text-xs text-slate-300 font-mono tabular-nums">
              <span>Wind Direction</span>
              <span>{Math.round(bodyState.windDirection)}°</span>
            </div>
            <input
              type="range"
              min={-180}
              max={180}
              step={5}
              value={bodyState.windDirection}
              onChange={(e) => {
                controller.setWind(bodyState.windStrength, Number(e.target.value));
                setBodyState(controller.getState());
              }}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <div className="flex justify-between text-xs text-slate-300 font-mono tabular-nums">
            <span>Talking Intensity</span>
            <span>{bodyState.talkingIntensity.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={bodyState.talkingIntensity}
            onChange={(e) => {
              controller.setTalking(Number(e.target.value));
              setBodyState(controller.getState());
            }}
            className="w-full accent-cyan-400 cursor-pointer"
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => controller.onEmphasis(1.0)}
            className="min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-md border border-slate-700 bg-[#0D1322] text-slate-200 hover:border-cyan-400/60 cursor-pointer"
          >
            Emphasis Beat
          </button>
          <button
            type="button"
            onClick={() => controller.onSentenceStart()}
            className="min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-md border border-slate-800 bg-[#0D1322] text-slate-300 cursor-pointer"
          >
            Sentence Start
          </button>
          <button
            type="button"
            onClick={() => controller.onSentenceEnd()}
            className="min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-md border border-slate-800 bg-[#0D1322] text-slate-300 cursor-pointer"
          >
            Sentence End
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !listening;
              setListening(next);
              controller.setListening(next);
            }}
            className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-md border cursor-pointer ${
              listening
                ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                : 'bg-[#0D1322] border-slate-800 text-slate-300'
            }`}
          >
            Listening
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !thinking;
              setThinking(next);
              controller.setThinking(next);
            }}
            className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-md border cursor-pointer ${
              thinking
                ? 'bg-violet-500/15 border-violet-400/50 text-violet-200'
                : 'bg-[#0D1322] border-slate-800 text-slate-300'
            }`}
          >
            Thinking
          </button>
        </div>
      </section>

      {/* Gestures Library (All 34 Gestures) */}
      <section className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-white">
            Gesture Library ({ALL_GESTURE_NAMES.length})
          </h2>
          <button
            type="button"
            onClick={() => controller.stopGesture()}
            className="px-2.5 py-1 text-xs rounded border border-rose-500/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20 cursor-pointer"
          >
            Stop All
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1">
            <div className="flex justify-between text-xs text-slate-300 font-mono tabular-nums">
              <span>Speed</span>
              <span>{gestureSpeed.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={0.25}
              max={2}
              step={0.05}
              value={gestureSpeed}
              onChange={(e) => setGestureSpeed(Number(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </label>

          <label className="space-y-1">
            <div className="flex justify-between text-xs text-slate-300 font-mono tabular-nums">
              <span>Intensity</span>
              <span>{gestureIntensity.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1.5}
              step={0.05}
              value={gestureIntensity}
              onChange={(e) => setGestureIntensity(Number(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </label>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setGestureMirror((v) => !v)}
            className={`min-h-[38px] px-3 py-1 text-xs rounded-md border cursor-pointer ${
              gestureMirror
                ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-200'
                : 'bg-[#0D1322] border-slate-800 text-slate-400'
            }`}
          >
            Mirror L↔R: {gestureMirror ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            onClick={() => setGestureLoop((v) => !v)}
            className={`min-h-[38px] px-3 py-1 text-xs rounded-md border cursor-pointer ${
              gestureLoop
                ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-200'
                : 'bg-[#0D1322] border-slate-800 text-slate-400'
            }`}
          >
            Loop: {gestureLoop ? 'On' : 'Off'}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-60 overflow-y-auto pr-1">
          {ALL_GESTURE_NAMES.map((gName) => {
            const active = activeGestureNames.has(gName);
            return (
              <button
                key={gName}
                type="button"
                onClick={() => {
                  controller.playGesture(gName, {
                    speed: gestureSpeed,
                    intensity: gestureIntensity,
                    mirror: gestureMirror,
                    loop: gestureLoop,
                  });
                  setBodyState(controller.getState());
                }}
                className={`min-h-[40px] px-2.5 py-1.5 text-left text-xs rounded-md border transition-colors truncate capitalize cursor-pointer ${
                  active
                    ? 'bg-cyan-400 text-slate-950 border-cyan-300 font-semibold'
                    : 'bg-[#0D1322] border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
                title={gName}
              >
                {formatGestureLabel(gName)}
              </button>
            );
          })}
        </div>
      </section>

      {/* Collapsible Bone Groups & Specialized Subsystem Controls */}
      <section className="divide-y divide-slate-800/70">
        {BONE_GROUPS.map((group) => {
          const isOpen = expandedGroups[group.key];
          const bones = bonesByGroup[group.key];
          return (
            <div key={group.key}>
              <button
                type="button"
                onClick={() => toggleGroup(group.key)}
                className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between text-left hover:bg-slate-800/35 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  )}
                  <span className="font-display text-xs font-semibold uppercase tracking-wider text-slate-200">
                    {group.label}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {bones.length} bones
                </span>
              </button>

              {isOpen && (
                <div className="px-4 pb-4 pt-1 space-y-3 bg-[#080C17]">
                  {/* Head Turn & LookAt Controls */}
                  {group.key === 'head' && (
                    <div className="p-3 rounded-lg border border-slate-800/90 bg-[#0D1322] space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <label className="space-y-1">
                          <div className="flex justify-between text-[11px] font-mono text-slate-300 tabular-nums">
                            <span>Head Yaw</span>
                            <span>{bodyState.headTurn.yaw.toFixed(2)}</span>
                          </div>
                          <input
                            type="range"
                            min={-1}
                            max={1}
                            step={0.02}
                            value={bodyState.headTurn.yaw}
                            onChange={(e) => {
                              controller.setHeadTurn(
                                Number(e.target.value),
                                bodyState.headTurn.pitch
                              );
                              setBodyState(controller.getState());
                            }}
                            className="w-full accent-cyan-400 cursor-pointer"
                          />
                        </label>
                        <label className="space-y-1">
                          <div className="flex justify-between text-[11px] font-mono text-slate-300 tabular-nums">
                            <span>Head Pitch</span>
                            <span>{bodyState.headTurn.pitch.toFixed(2)}</span>
                          </div>
                          <input
                            type="range"
                            min={-1}
                            max={1}
                            step={0.02}
                            value={bodyState.headTurn.pitch}
                            onChange={(e) => {
                              controller.setHeadTurn(
                                bodyState.headTurn.yaw,
                                Number(e.target.value)
                              );
                              setBodyState(controller.getState());
                            }}
                            className="w-full accent-cyan-400 cursor-pointer"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <label className="space-y-1">
                          <div className="flex justify-between text-[11px] font-mono text-slate-300 tabular-nums">
                            <span>LookAt X</span>
                            <span>{lookX.toFixed(2)}</span>
                          </div>
                          <input
                            type="range"
                            min={-1}
                            max={1}
                            step={0.02}
                            value={lookX}
                            onChange={(e) => {
                              const nx = Number(e.target.value);
                              setLookX(nx);
                              controller.lookAt(nx, lookY);
                            }}
                            className="w-full accent-cyan-400 cursor-pointer"
                          />
                        </label>
                        <label className="space-y-1">
                          <div className="flex justify-between text-[11px] font-mono text-slate-300 tabular-nums">
                            <span>LookAt Y</span>
                            <span>{lookY.toFixed(2)}</span>
                          </div>
                          <input
                            type="range"
                            min={-1}
                            max={1}
                            step={0.02}
                            value={lookY}
                            onChange={(e) => {
                              const ny = Number(e.target.value);
                              setLookY(ny);
                              controller.lookAt(lookX, ny);
                            }}
                            className="w-full accent-cyan-400 cursor-pointer"
                          />
                        </label>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setLookX(0);
                            setLookY(0);
                            controller.setHeadTurn(0, 0);
                            controller.releaseLook();
                            setBodyState(controller.getState());
                          }}
                          className="px-2.5 py-1 text-xs rounded border border-slate-700 bg-[#090D18] text-slate-300 hover:border-slate-500 cursor-pointer"
                        >
                          Release Look
                        </button>
                        <button
                          type="button"
                          onClick={() => controller.onBlink()}
                          className="px-2.5 py-1 text-xs rounded border border-slate-700 bg-[#090D18] text-slate-300 hover:border-slate-500 cursor-pointer"
                        >
                          Trigger Blink Dip
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Arm Roll + Z-Order Presets */}
                  {(group.key === 'leftArm' || group.key === 'rightArm') && (() => {
                    const side = group.key === 'leftArm' ? 'L' : 'R';
                    const rollVal = side === 'L' ? bodyState.handRollL : bodyState.handRollR;
                    const zVal = bodyState.zPresets[side];
                    const targetArm = side === 'L' ? 'upper_arm_L' : 'upper_arm_R';
                    return (
                      <div className="p-3 rounded-lg border border-slate-800/90 bg-[#0D1322] space-y-2.5">
                        <label className="block space-y-1">
                          <div className="flex justify-between text-[11px] font-mono text-slate-300 tabular-nums">
                            <span>Forearm Roll (Palm ↔ Back @ ±45°)</span>
                            <span>{rollVal.toFixed(0)}°</span>
                          </div>
                          <input
                            type="range"
                            min={-90}
                            max={90}
                            step={1}
                            value={rollVal}
                            onChange={(e) => {
                              controller.setHandRoll(side, Number(e.target.value));
                              setBodyState(controller.getState());
                            }}
                            className="w-full accent-cyan-400 cursor-pointer"
                          />
                        </label>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-400">Z-Order Preset</span>
                          <div className="flex gap-1">
                            {(
                              [
                                { id: 'arm_default', label: 'Default' },
                                { id: 'arm_front', label: 'Front' },
                                { id: 'arm_back', label: 'Back' },
                              ] as Array<{ id: ZOrderPreset; label: string }>
                            ).map((zp) => (
                              <button
                                key={zp.id}
                                type="button"
                                onClick={() => {
                                  controller.setLayerOrder(targetArm, zp.id);
                                  setBodyState(controller.getState());
                                }}
                                className={`px-2 py-1 text-[11px] rounded border cursor-pointer ${
                                  zVal === zp.id
                                    ? 'bg-cyan-400 text-slate-950 border-cyan-300 font-medium'
                                    : 'bg-[#090D18] border-slate-700 text-slate-300'
                                }`}
                              >
                                {zp.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Hand Presets + Sync Finger Curl */}
                  {(group.key === 'leftHand' || group.key === 'rightHand') && (() => {
                    const side = group.key === 'leftHand' ? 'L' : 'R';
                    const curlVal = side === 'L' ? curlDegL : curlDegR;
                    return (
                      <div className="p-3 rounded-lg border border-slate-800/90 bg-[#0D1322] space-y-2.5">
                        <div className="flex flex-wrap gap-1">
                          {HAND_POSE_NAMES.map((hp) => (
                            <button
                              key={hp}
                              type="button"
                              onClick={() => controller.setHandPose(side, hp)}
                              className="px-2 py-1 text-[11px] rounded border border-slate-700 bg-[#090D18] text-slate-200 hover:border-cyan-400/60 cursor-pointer"
                            >
                              {hp}
                            </button>
                          ))}
                          {[0, 1, 2, 3, 4, 5].map((num) => (
                            <button
                              key={num}
                              type="button"
                              onClick={() => controller.setHandPose(side, num)}
                              className="px-2 py-1 font-mono text-[11px] rounded border border-slate-700 bg-[#090D18] text-cyan-300 hover:border-cyan-400 cursor-pointer"
                            >
                              {num}
                            </button>
                          ))}
                        </div>

                        <label className="block space-y-1">
                          <div className="flex justify-between text-[11px] font-mono text-slate-300 tabular-nums">
                            <span>Sync Finger Curl</span>
                            <span>{curlVal}°</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={80}
                            step={1}
                            value={curlVal}
                            onChange={(e) => {
                              const deg = Number(e.target.value);
                              if (side === 'L') setCurlDegL(deg);
                              else setCurlDegR(deg);
                              void controller.setPose(buildSyncCurlPose(side, deg), {
                                duration: 0.06,
                              });
                            }}
                            className="w-full accent-cyan-400 cursor-pointer"
                          />
                        </label>
                      </div>
                    );
                  })()}

                  {/* Individual Bone Sliders */}
                  <div className="space-y-2.5">
                    {bones.map((bone) => {
                      const def = BONE_DEFS[bone];
                      const val = bodyState.angles[bone] ?? 0;
                      const isSelected = selectedBone === bone;
                      return (
                        <div
                          key={bone}
                          className={`rounded-md border p-2 transition-colors ${
                            isSelected
                              ? 'border-cyan-500/50 bg-cyan-500/5'
                              : 'border-slate-800/80 bg-[#0B101D]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedBone((cur) => (cur === bone ? null : bone))
                              }
                              className="font-mono text-xs text-slate-200 hover:text-cyan-300 truncate text-left cursor-pointer"
                            >
                              {bone}
                            </button>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="font-mono text-[11px] text-cyan-300 tabular-nums w-12 text-right">
                                {val.toFixed(1)}°
                              </span>
                              <button
                                type="button"
                                onClick={() => handleBoneReset(bone)}
                                title={`Reset ${bone}`}
                                className="px-1.5 py-0.5 text-[10px] rounded border border-slate-700 text-slate-300 hover:text-white hover:border-slate-500 cursor-pointer"
                              >
                                Reset
                              </button>
                              {def.mirrorPair && (
                                <button
                                  type="button"
                                  onClick={() => handleBoneMirror(bone)}
                                  title={`Mirror ${bone} to ${def.mirrorPair}`}
                                  className="px-1.5 py-0.5 text-[10px] rounded border border-slate-700 text-cyan-300 hover:border-cyan-400 cursor-pointer"
                                >
                                  Mirror
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] text-slate-500 w-8 tabular-nums">
                              {def.min}°
                            </span>
                            <input
                              type="range"
                              min={def.min}
                              max={def.max}
                              step={0.5}
                              value={Math.max(def.min, Math.min(def.max, val))}
                              onChange={(e) => handleBoneSlide(bone, Number(e.target.value))}
                              aria-label={bone}
                              className="flex-1 accent-cyan-400 cursor-pointer"
                            />
                            <span className="font-mono text-[10px] text-slate-500 w-8 text-right tabular-nums">
                              {def.max}°
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Saved Poses */}
      <section className="p-4 space-y-3">
        <h2 className="font-display text-sm font-semibold text-white">Saved Poses</h2>
        <div className="flex gap-2">
          <input
            type="text"
            value={newPoseName}
            onChange={(e) => setNewPoseName(e.target.value)}
            placeholder="Pose name (e.g. hero_ready)"
            className="flex-1 min-w-0 bg-[#0D1322] border border-slate-800 rounded-md px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
          <button
            type="button"
            onClick={() => {
              const trimmed = newPoseName.trim();
              if (!trimmed) return;
              controller.savePose(trimmed);
              setNewPoseName('');
              setBodyState(controller.getState());
            }}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-cyan-400 text-slate-950 hover:bg-cyan-300 cursor-pointer shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Pose</span>
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {bodyState.savedPoses.map((poseName) => (
            <button
              key={poseName}
              type="button"
              onClick={() => {
                void controller.loadPose(poseName, { duration: 0.45 });
              }}
              className="px-2.5 py-1.5 text-xs font-mono rounded-md border border-slate-800 bg-[#0D1322] text-slate-200 hover:border-cyan-400/60 cursor-pointer"
            >
              {poseName}
            </button>
          ))}
        </div>
      </section>

      {/* JSON Command Box */}
      <section className="p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-white inline-flex items-center gap-1.5">
            <Terminal className="w-4 h-4 text-cyan-300" />
            <span>JSON Command Box</span>
          </h2>
          <button
            type="button"
            onClick={handleJsonRun}
            className="min-h-[36px] px-3 py-1 text-xs font-medium rounded-md bg-slate-100 text-slate-950 hover:bg-white cursor-pointer"
          >
            Run JSON
          </button>
        </div>

        <textarea
          value={jsonText}
          onChange={(e) => setJsonText(e.target.value)}
          rows={4}
          spellCheck={false}
          aria-label="JSON rig command input"
          className="w-full font-mono text-xs bg-[#0A0F1C] border border-slate-800 rounded-md p-2.5 text-slate-200 focus:outline-none focus:border-cyan-400"
        />

        {jsonFeedback && (
          <div
            className={`flex items-start gap-2 text-xs font-mono rounded-md px-2.5 py-1.5 border ${
              jsonFeedback.ok
                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
            }`}
          >
            {jsonFeedback.ok ? (
              <Check className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            )}
            <span>{jsonFeedback.message}</span>
          </div>
        )}
      </section>

      {/* Diagnostics & Event Log (Last 50 events) */}
      <section className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-white">
            Event Log ({eventLog.length}/50)
          </h2>
          <button
            type="button"
            onClick={handleCopyDiagnostics}
            className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md border border-slate-700 bg-[#0D1322] text-slate-200 hover:border-cyan-400/60 cursor-pointer"
          >
            {copiedDiag ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Copied Diagnostics</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Diagnostics</span>
              </>
            )}
          </button>
        </div>

        <div className="max-h-48 overflow-y-auto rounded-md border border-slate-800/80 bg-[#080C17] divide-y divide-slate-800/50 font-mono text-[11px]">
          {eventLog.length === 0 ? (
            <div className="p-3 text-slate-500">No rig events recorded yet.</div>
          ) : (
            eventLog.map((ev) => (
              <div key={ev.id} className="px-2.5 py-1.5 flex items-baseline gap-2">
                <span className="text-slate-500 tabular-nums shrink-0">
                  {ev.timeSec.toFixed(2)}s
                </span>
                <span className="text-cyan-400 shrink-0">{ev.type}</span>
                <span className="text-slate-300 truncate">{ev.message}</span>
              </div>
            ))
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            void controller.returnToNeutral();
            setLookX(0);
            setLookY(0);
            setCurlDegL(0);
            setCurlDegR(0);
            setListening(false);
            setThinking(false);
            controller.setListening(false);
            controller.setThinking(false);
            setBodyState(controller.getState());
          }}
          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-[#0D1322] text-slate-100 hover:border-cyan-400 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Return Body To Neutral Pose</span>
        </button>
      </section>
    </div>
  );
}
