import { getAllGestureDefinitions, validateGestureDefinitions } from '../gestures/loader';
import { GesturePlayer } from '../gestures/player';
import { solveArmReachIK, solveLegPlantIK, type TwoBoneIKResult } from '../motion/ik';
import { IdleController, createSeededRng } from '../motion/idle';
import { PoseLayerStack } from '../motion/layers';
import { SpringBank, stepScalarSpring } from '../motion/spring';
import { TalkingController, TALKING_GESTURE_TRIGGERS } from '../motion/talking';
import { TweenPool } from '../motion/tween';
import { SecondaryPhysicsManager } from '../physics/chains';
import { createZeroPoseRecord, mirrorPoseMap, runJointBendAudit, SkeletonKinematics } from './bones';
import {
  ALL_BONE_NAMES,
  BONE_DEFS,
  IDLE_MICRO_NOISE_DEG,
  MAX_DT_SEC,
  clampBoneAngleHard,
} from './constants';
import { resolveHandPose } from './handpose';
import type { RigSkeletonInstance } from './skeleton';
import type {
  BendGapReport,
  BodyEvent,
  BodyState,
  BoneName,
  GestureHandle,
  GestureName,
  GestureOpts,
  HandPoseName,
  HeadTurnParams,
  LookOpts,
  MoveOpts,
  OpuBody,
  Pose,
  ReachOpts,
  RigEventLogEntry,
  RigStats,
  ZOrderPreset,
} from '../types/rig';

export type { BoneName, GestureName, OpuBody } from '../types/rig';
export { ALL_BONE_NAMES, BONE_DEFS } from './constants';
export { ALL_GESTURE_NAMES, getAllGestureDefinitions, validateGestureDefinitions } from '../gestures/loader';
export { createRigSkeleton } from './skeleton';
export { runJointBendAudit } from './bones';

export interface RigDebugOptions {
  showJoints: boolean;
  showBoneLines: boolean;
  showBoundingBoxes: boolean;
  showZOrder: boolean;
  selectedBone: BoneName | null;
}

export interface OpuRigController extends OpuBody {
  /** Advance simulation by dtSec (clamped to MAX_DT_SEC unless bypassClamp=true for stepFrame) */
  step(dtSec: number, bypassClamp?: boolean): void;
  attachSkeleton(skeleton: RigSkeletonInstance | null): void;
  setIkEnabled(on: boolean): void;
  isIkEnabled(): boolean;
  setHandRoll(hand: 'L' | 'R', rollDeg: number): void;
  setLayerOrder(bone: BoneName, preset: ZOrderPreset): void;
  setTimeScale(scale: number): void;
  setPaused(paused: boolean): void;
  stepSingleFrame(dtSec?: number): void;
  setDebugOptions(opts: Partial<RigDebugOptions>): void;
  setListening(on: boolean): void;
  setThinking(on: boolean): void;
  onBlink(): void;
  onSentenceStart(): void;
  onSentenceEnd(): void;
  listPoses(): string[];
  getPoseAngles(): Record<BoneName, number>;
  runBendTest(): BendGapReport;
  getStats(drawCalls?: number): RigStats;
  getEventLog(): RigEventLogEntry[];
  clearIk(hand?: 'L' | 'R'): void;
  executeCommands(rawJson: string): { ok: boolean; errors: string[]; executed: number };
}

export function createOpuBody(seed = 2026): OpuRigController {
  const layerStack = new PoseLayerStack();
  const springs = new SpringBank([
    'look_eye_x',
    'look_eye_y',
    'look_head_yaw',
    'look_head_pitch',
    'look_chest',
    'hand_roll_L',
    'hand_roll_R',
  ]);
  const tweens = new TweenPool(256);
  const kin = new SkeletonKinematics();
  const idle = new IdleController(seed);
  const talkRng = createSeededRng(seed + 7919);
  const talking = new TalkingController();
  const physics = new SecondaryPhysicsManager();

  const savedPoses = new Map<string, Pose>();
  savedPoses.set('neutral', createZeroPoseRecord());

  const listeners = new Map<BodyEvent, Set<(e: unknown) => void>>();
  const eventLog: RigEventLogEntry[] = [];
  let nextLogId = 1;
  let simTimeSec = 0;

  let skeleton: RigSkeletonInstance | null = null;
  let destroyed = false;
  let ikEnabled = true;
  let paused = false;
  let timeScale = 1;

  // Look-at state (eyes lead by ~100ms before head/chest)
  let lookActive = false;
  let lookTargetX = 0;
  let lookTargetY = 0;
  let lookEyesOnly = false;
  let lookHeadWeight = 0.6;
  let lookDelayedX = 0;
  let lookDelayedY = 0;
  let manualHeadTurn: HeadTurnParams = { yaw: 0, pitch: 0 };
  let handRollTargetL = 0;
  let handRollTargetR = 0;

  // Interactive arm IK targets
  const ikHandActive = { L: false, R: false };
  const ikHandTarget = { L: { x: 362, y: -1672, hint: 'out' as 'out' | 'in' | 'up' }, R: { x: -362, y: -1672, hint: 'out' as 'out' | 'in' | 'up' } };
  const ikFootAnchor = { L: { x: 112, y: -132 }, R: { x: -112, y: -132 } };
  const ikResultScratch: TwoBoneIKResult = {
    upperAngleDeg: 0,
    lowerAngleDeg: 0,
    footAngleDeg: 0,
    clampedTargetX: 0,
    clampedTargetY: 0,
    reachableDistance: 0,
    wasClamped: false,
  };

  // Pre-allocated angle record for kinematics solve (zero GC)
  const solvedAngles = createZeroPoseRecord();
  const prevRenderedAngles = createZeroPoseRecord();

  // Stats tracking
  let fpsAvg = 60;
  let frameTimeAvg = 16.67;
  let latestDrawCalls = 0;

  let debugOpts: RigDebugOptions = {
    showJoints: false,
    showBoneLines: false,
    showBoundingBoxes: false,
    showZOrder: false,
    selectedBone: null,
  };

  const emitEvent = (type: BodyEvent, message: string, payload?: unknown) => {
    eventLog.unshift({
      id: nextLogId++,
      timeSec: Number(simTimeSec.toFixed(2)),
      type,
      message,
    });
    if (eventLog.length > 50) {
      eventLog.length = 50;
    }
    const set = listeners.get(type);
    if (set) {
      for (const cb of set) {
        try {
          cb(payload ?? { type, message, timeSec: simTimeSec });
        } catch (err) {
          console.warn('[OPU Event Listener Error]', err);
        }
      }
    }
  };

  const gesturePlayer = new GesturePlayer({
    onZPreset: (bone, preset) => {
      skeleton?.setLayerOrder(bone, preset);
    },
    onStart: (name, id) => {
      idle.notifyActiveGesture();
      emitEvent('gestureStart', `Gesture started: ${name} (${id})`, { name, id });
    },
    onEnd: (name, id) => {
      emitEvent('gestureEnd', `Gesture finished: ${name} (${id})`, { name, id });
    },
    onEvent: (gestureName, eventName) => {
      emitEvent('gestureEvent', `Event "${eventName}" from ${gestureName}`, {
        gestureName,
        eventName,
      });
    },
  });

  // Pre-seed soft spring tuning for look scalars
  springs.setSpringParams('look_eye_x', 240, 0.9);
  springs.setSpringParams('look_eye_y', 240, 0.9);
  springs.setSpringParams('look_head_yaw', 110, 0.85);
  springs.setSpringParams('look_head_pitch', 110, 0.85);
  springs.setSpringParams('look_chest', 75, 1.0);
  springs.setSpringParams('hand_roll_L', 150, 0.85);
  springs.setSpringParams('hand_roll_R', 150, 0.85);

  // Subtle head tilt in neutral pose? Spec Section 0 says neutral pose = all bone angles 0 (A-pose),
  // while Idle adds friendly subtle head drift and breathing. Keep base angles strictly 0 at init.
  let chestScaleSway = 1;
  let chestVel = 0;

  const setBoneInternal = (
    name: BoneName,
    angle: number,
    opts: MoveOpts = {}
  ): Promise<void> => {
    if (!(name in BONE_DEFS)) {
      console.warn(`[OPU Rig] Unknown bone "${name}"`);
      return Promise.resolve();
    }

    const duration = Math.max(0, opts.duration ?? 0.4);
    const layer = opts.layer ?? 'base';
    const clamped = clampBoneAngleHard(name, angle);
    const idx = layerStack.getBoneIndex(name);
    const items: Array<{
      layer: 'base' | 'gesture' | 'talking';
      boneIndex: number;
      from: number;
      to: number;
      duration: number;
      ease?: MoveOpts['ease'];
    }> = [];

    if (idx >= 0) {
      const from = layerStack.values[layer][idx];
      layerStack.setLayerWeight(layer, idx, 1);
      if (duration <= 0.002) {
        layerStack.setBoneValue(layer, idx, clamped);
        if (layer === 'base') {
          springs.setTarget(name, clamped);
        }
      } else {
        items.push({
          layer,
          boneIndex: idx,
          from,
          to: clamped,
          duration,
          ease: opts.ease ?? BONE_DEFS[name].defaultEase,
        });
      }
    }

    if (opts.mirror) {
      const def = BONE_DEFS[name];
      const pairName = def.mirrorPair;
      if (pairName) {
        const pairIdx = layerStack.getBoneIndex(pairName);
        if (pairIdx >= 0) {
          const pairTarget = clampBoneAngleHard(pairName, angle);
          layerStack.setLayerWeight(layer, pairIdx, 1);
          if (duration <= 0.002) {
            layerStack.setBoneValue(layer, pairIdx, pairTarget);
            if (layer === 'base') {
              springs.setTarget(pairName, pairTarget);
            }
          } else {
            items.push({
              layer,
              boneIndex: pairIdx,
              from: layerStack.values[layer][pairIdx],
              to: pairTarget,
              duration,
              ease: opts.ease ?? BONE_DEFS[pairName].defaultEase,
            });
          }
        }
      }
    }

    if (items.length === 0) {
      return Promise.resolve();
    }
    return tweens.startGroup(items, opts.signal);
  };

  const setPoseInternal = (
    pose: Partial<Record<BoneName, number>>,
    opts: MoveOpts = {}
  ): Promise<void> => {
    const duration = Math.max(0, opts.duration ?? 0.45);
    const layer = opts.layer ?? 'base';
    const workingPose = opts.mirror ? mirrorPoseMap(pose) : pose;
    const maskSet = opts.mask ? new Set(opts.mask) : null;

    const items: Array<{
      layer: 'base' | 'gesture' | 'talking';
      boneIndex: number;
      from: number;
      to: number;
      duration: number;
      ease?: MoveOpts['ease'];
    }> = [];

    for (const bone of Object.keys(workingPose) as BoneName[]) {
      if (maskSet && !maskSet.has(bone)) continue;
      if (!(bone in BONE_DEFS)) {
        console.warn(`[OPU Rig] Unknown bone "${bone}" in setPose`);
        continue;
      }
      const rawVal = workingPose[bone];
      if (rawVal === undefined) continue;
      const val = clampBoneAngleHard(bone, rawVal);
      const idx = layerStack.getBoneIndex(bone);
      if (idx < 0) continue;

      layerStack.setLayerWeight(layer, idx, 1);
      if (duration <= 0.002) {
        layerStack.setBoneValue(layer, idx, val);
      } else {
        items.push({
          layer,
          boneIndex: idx,
          from: layerStack.values[layer][idx],
          to: val,
          duration,
          ease: opts.ease ?? BONE_DEFS[bone].defaultEase,
        });
      }
    }

    emitEvent('poseChange', `Pose updated (${Object.keys(workingPose).length} bones)`);
    if (items.length === 0) return Promise.resolve();
    return tweens.startGroup(items, opts.signal);
  };

  const api: OpuRigController = {
    setBone: setBoneInternal,
    setPose: setPoseInternal,

    blendPose(a, b, t, mask) {
      const clampedT = Math.max(0, Math.min(1, t));
      const targetBones = mask ?? ALL_BONE_NAMES;
      for (let i = 0; i < targetBones.length; i++) {
        const bone = targetBones[i];
        const va = a[bone] ?? 0;
        const vb = b[bone] ?? 0;
        const val = clampBoneAngleHard(bone, va + (vb - va) * clampedT);
        const idx = layerStack.getBoneIndex(bone);
        if (idx >= 0) {
          layerStack.setBoneValue('base', idx, val);
        }
      }
    },

    savePose(name) {
      const snap: Pose = {};
      for (let i = 0; i < ALL_BONE_NAMES.length; i++) {
        const b = ALL_BONE_NAMES[i];
        if (!BONE_DEFS[b].physicsDriven) {
          snap[b] = Number(springs.getValue(b).toFixed(2));
        }
      }
      savedPoses.set(name, snap);
      emitEvent('poseChange', `Saved pose "${name}"`);
    },

    loadPose(name, opts = {}) {
      const pose = savedPoses.get(name);
      if (!pose) {
        console.warn(`[OPU Rig] Saved pose "${name}" not found`);
        return Promise.resolve();
      }
      return setPoseInternal(pose, opts);
    },

    listPoses() {
      return Array.from(savedPoses.keys());
    },

    playGesture(name, opts) {
      return gesturePlayer.playGesture(name, opts);
    },

    queueGesture(name, opts) {
      return gesturePlayer.queueGesture(name, opts);
    },

    stopGesture(id) {
      gesturePlayer.stopGesture(id);
    },

    lookAt(x, y, opts: LookOpts = {}) {
      lookActive = true;
      lookTargetX = Math.max(-1, Math.min(1, x));
      lookTargetY = Math.max(-1, Math.min(1, y));
      lookEyesOnly = opts.eyesOnly ?? false;
      lookHeadWeight = Math.max(0, Math.min(1, opts.headWeight ?? 0.6));
      const speed = Math.max(0.2, Math.min(3, opts.speed ?? 1));
      springs.setSpringParams('look_eye_x', 240 * speed, 0.9);
      springs.setSpringParams('look_eye_y', 240 * speed, 0.9);
      springs.setSpringParams('look_head_yaw', 110 * speed, 0.85);
      springs.setSpringParams('look_head_pitch', 110 * speed, 0.85);
    },

    releaseLook() {
      lookActive = false;
      lookTargetX = 0;
      lookTargetY = 0;
    },

    setHeadTurn(yaw, pitch) {
      manualHeadTurn.yaw = Math.max(-1, Math.min(1, yaw));
      manualHeadTurn.pitch = Math.max(-1, Math.min(1, pitch));
    },

    async reachTo(hand, x, y, opts: ReachOpts = {}) {
      if (!ikEnabled) return;
      ikHandActive[hand] = true;
      ikHandTarget[hand].x = x;
      ikHandTarget[hand].y = y;
      ikHandTarget[hand].hint = opts.elbowHint ?? 'out';

      const upperBone: BoneName = hand === 'L' ? 'upper_arm_L' : 'upper_arm_R';
      const lowerBone: BoneName = hand === 'L' ? 'lower_arm_L' : 'lower_arm_R';
      const uIdx = layerStack.getBoneIndex(upperBone);
      const lIdx = layerStack.getBoneIndex(lowerBone);
      layerStack.setLayerWeight('ik', uIdx, 1);
      layerStack.setLayerWeight('ik', lIdx, 1);

      const solved = solveArmReachIK(kin, hand, x, y, opts.elbowHint ?? 'out', ikResultScratch);
      emitEvent('ikReach', `IK reach_${hand} -> (${Math.round(x)}, ${Math.round(y)})`, {
        hand,
        x,
        y,
        wasClamped: solved.wasClamped,
      });

      const dur = Math.max(0, opts.duration ?? 0.35);
      if (dur <= 0.002) {
        layerStack.setBoneValue('ik', uIdx, solved.upperAngleDeg);
        layerStack.setBoneValue('ik', lIdx, solved.lowerAngleDeg);
        return;
      }

      await tweens.startGroup(
        [
          {
            layer: 'ik',
            boneIndex: uIdx,
            from: layerStack.values.ik[uIdx],
            to: solved.upperAngleDeg,
            duration: dur,
            ease: opts.ease ?? 'easeInOutCubic',
          },
          {
            layer: 'ik',
            boneIndex: lIdx,
            from: layerStack.values.ik[lIdx],
            to: solved.lowerAngleDeg,
            duration: dur,
            ease: opts.ease ?? 'easeInOutCubic',
          },
        ],
        opts.signal
      );
    },

    clearIk(hand) {
      const sides: Array<'L' | 'R'> = hand ? [hand] : ['L', 'R'];
      for (const s of sides) {
        ikHandActive[s] = false;
        const uIdx = layerStack.getBoneIndex(s === 'L' ? 'upper_arm_L' : 'upper_arm_R');
        const lIdx = layerStack.getBoneIndex(s === 'L' ? 'lower_arm_L' : 'lower_arm_R');
        layerStack.setLayerWeight('ik', uIdx, 0);
        layerStack.setLayerWeight('ik', lIdx, 0);
      }
    },

    setIkEnabled(on) {
      ikEnabled = on;
      if (!on) {
        this.clearIk();
      }
    },

    isIkEnabled() {
      return ikEnabled;
    },

    setIdle(on) {
      idle.setEnabled(on);
    },

    setPhysics(on) {
      physics.setEnabled(on);
    },

    setWind(s, dir = 12) {
      physics.setWind(s, dir);
    },

    setTalking(intensity) {
      talking.setTalking(intensity);
    },

    onEmphasis(strength) {
      talking.onEmphasis(strength);
    },

    onSentenceStart() {
      talking.onSentenceStart();
    },

    onSentenceEnd() {
      talking.onSentenceEnd();
    },

    setListening(on) {
      talking.setListening(on);
    },

    setThinking(on) {
      talking.setThinking(on);
    },

    onBlink() {
      idle.onBlink();
      emitEvent('blinkHook', 'Blink head micro-dip hook triggered');
    },

    setHandPose(hand, pose, opts = {}) {
      const map = resolveHandPose(hand, pose);
      void setPoseInternal(map, { duration: 0.24, ...opts });
    },

    setHandRoll(hand, rollDeg) {
      const clamped = Math.max(-90, Math.min(90, rollDeg));
      if (hand === 'L') handRollTargetL = clamped;
      else handRollTargetR = clamped;
    },

    setLayerOrder(bone, preset) {
      skeleton?.setLayerOrder(bone, preset);
    },

    returnToNeutral(opts = {}) {
      this.clearIk();
      gesturePlayer.stopGesture();
      manualHeadTurn = { yaw: 0, pitch: 0 };
      handRollTargetL = 0;
      handRollTargetR = 0;
      lookActive = false;
      lookTargetX = 0;
      lookTargetY = 0;
      skeleton?.setLayerOrder('upper_arm_L', 'arm_default');
      skeleton?.setLayerOrder('upper_arm_R', 'arm_default');
      return setPoseInternal(createZeroPoseRecord(), { duration: 0.5, ...opts });
    },

    setTimeScale(scale) {
      timeScale = Math.max(0.05, Math.min(2, scale));
    },

    setPaused(on) {
      paused = on;
    },

    stepSingleFrame(dtSec = 1 / 60) {
      this.step(dtSec, true);
    },

    setDebugOptions(opts) {
      debugOpts = { ...debugOpts, ...opts };
      if (skeleton) {
        skeleton.renderDebugOverlay(debugOpts);
      }
    },

    attachSkeleton(sk) {
      skeleton = sk;
      if (skeleton) {
        for (const w of skeleton.missingWarnings) {
          emitEvent('physicsWarning', w);
        }
      }
    },

    getPoseAngles() {
      const out = createZeroPoseRecord();
      for (let i = 0; i < ALL_BONE_NAMES.length; i++) {
        const b = ALL_BONE_NAMES[i];
        out[b] = Number(springs.getValue(b).toFixed(2));
      }
      return out;
    },

    runBendTest() {
      const report = runJointBendAudit();
      emitEvent(
        'bendTestComplete',
        `Bend audit ${report.passed ? 'PASS' : 'FAIL'} (${report.testedBones} bones, ${report.testedFrames} frames, maxGap=${report.maxGapPx}px)`,
        report
      );
      return report;
    },

    getStats(drawCalls = latestDrawCalls): RigStats {
      latestDrawCalls = drawCalls;
      const perfMem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      return {
        fps: Math.round(fpsAvg),
        frameTimeMs: Number(frameTimeAvg.toFixed(2)),
        drawCalls,
        activeGestures: gesturePlayer.getActiveCount(),
        physicsNodes: physics.getNodeCount(),
        memoryMb: perfMem ? Number((perfMem.usedJSHeapSize / (1024 * 1024)).toFixed(1)) : null,
      };
    },

    getEventLog() {
      return [...eventLog];
    },

    executeCommands(rawJson) {
      const errors: string[] = [];
      let executed = 0;
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawJson);
      } catch (err) {
        return {
          ok: false,
          errors: [err instanceof Error ? err.message : 'Invalid JSON syntax'],
          executed: 0,
        };
      }

      const list = Array.isArray(parsed) ? parsed : [parsed];
      for (let i = 0; i < list.length; i++) {
        const cmd = list[i] as Record<string, unknown>;
        if (!cmd || typeof cmd !== 'object') {
          errors.push(`Command #${i + 1}: expected JSON object`);
          continue;
        }
        if (typeof cmd.bone === 'string') {
          const bName = cmd.bone as BoneName;
          if (!(bName in BONE_DEFS)) {
            errors.push(`Command #${i + 1}: unknown bone "${cmd.bone}"`);
            continue;
          }
          const angle = Number(cmd.angle);
          if (!Number.isFinite(angle)) {
            errors.push(`Command #${i + 1}: invalid angle "${cmd.angle}"`);
            continue;
          }
          const dur = cmd.duration !== undefined ? Number(cmd.duration) : 0.4;
          void this.setBone(bName, angle, {
            duration: Number.isFinite(dur) ? dur : 0.4,
            mirror: Boolean(cmd.mirror),
          });
          executed++;
        } else if (typeof cmd.gesture === 'string') {
          const gName = cmd.gesture as GestureName;
          const validNames = new Set(getAllGestureDefinitions().map((g) => g.name));
          if (!validNames.has(gName)) {
            errors.push(`Command #${i + 1}: unknown gesture "${cmd.gesture}"`);
            continue;
          }
          this.playGesture(gName, {
            speed: cmd.speed !== undefined ? Number(cmd.speed) : 1,
            intensity: cmd.intensity !== undefined ? Number(cmd.intensity) : 1,
            mirror: Boolean(cmd.mirror),
            loop: Boolean(cmd.loop),
          });
          executed++;
        } else if (cmd.pose && typeof cmd.pose === 'object') {
          void this.setPose(cmd.pose as Pose, {
            duration: cmd.duration !== undefined ? Number(cmd.duration) : 0.45,
          });
          executed++;
        } else if (cmd.lookAt && typeof cmd.lookAt === 'object') {
          const la = cmd.lookAt as Record<string, unknown>;
          const lx = Number(la.x ?? 0);
          const ly = Number(la.y ?? 0);
          if (!Number.isFinite(lx) || !Number.isFinite(ly)) {
            errors.push(`Command #${i + 1}: invalid lookAt coordinates`);
            continue;
          }
          this.lookAt(lx, ly, {
            speed: la.speed !== undefined ? Number(la.speed) : 1,
            eyesOnly: Boolean(la.eyesOnly),
          });
          executed++;
        } else if (cmd.reachTo && typeof cmd.reachTo === 'object') {
          const rt = cmd.reachTo as Record<string, unknown>;
          const hand = rt.hand === 'L' || rt.hand === 'R' ? rt.hand : null;
          const rx = Number(rt.x);
          const ry = Number(rt.y);
          if (!hand || !Number.isFinite(rx) || !Number.isFinite(ry)) {
            errors.push(`Command #${i + 1}: reachTo requires hand "L"|"R", numeric x, y`);
            continue;
          }
          void this.reachTo(hand, rx, ry, {
            duration: rt.duration !== undefined ? Number(rt.duration) : 0.35,
            elbowHint: (rt.elbowHint as ReachOpts['elbowHint']) ?? 'out',
          });
          executed++;
        } else {
          errors.push(`Command #${i + 1}: unrecognized command shape`);
        }
      }

      return { ok: errors.length === 0, errors, executed };
    },

    getState(): BodyState {
      return {
        angles: this.getPoseAngles(),
        targets: (() => {
          const t = createZeroPoseRecord();
          for (let i = 0; i < ALL_BONE_NAMES.length; i++) {
            t[ALL_BONE_NAMES[i]] = Number(springs.getTarget(ALL_BONE_NAMES[i]).toFixed(2));
          }
          return t;
        })(),
        headTurn: { ...manualHeadTurn },
        handRollL: springs.getValue('hand_roll_L'),
        handRollR: springs.getValue('hand_roll_R'),
        hoverOffset: { x: idle.output.hoverX, y: idle.output.hoverY },
        hipShiftX: idle.output.hipShiftX,
        idleEnabled: idle.isEnabled(),
        physicsEnabled: physics.isEnabled(),
        ikEnabled,
        talkingIntensity: talking.getIntensity(),
        windStrength: physics.getWind().strength,
        windDirection: physics.getWind().direction,
        activeGestures: gesturePlayer.getActiveSummary(),
        zPresets: skeleton
          ? { L: skeleton.zState.L, R: skeleton.zState.R }
          : { L: 'arm_default', R: 'arm_default' },
        savedPoses: Array.from(savedPoses.keys()),
      };
    },

    on(event, cb) {
      let set = listeners.get(event);
      if (!set) {
        set = new Set();
        listeners.set(event, set);
      }
      set.add(cb);
      return () => {
        set?.delete(cb);
      };
    },

    step(rawDtSec, bypassClamp = false) {
      if (destroyed) return;
      if (paused && !bypassClamp) return;

      const clampedDt = bypassClamp
        ? Math.max(0.001, Math.min(MAX_DT_SEC, rawDtSec))
        : Math.max(0.0001, Math.min(MAX_DT_SEC, rawDtSec)) * timeScale;
      if (clampedDt <= 0) return;

      simTimeSec += clampedDt;
      const ms = clampedDt * 1000;
      frameTimeAvg = frameTimeAvg * 0.92 + ms * 0.08;
      if (ms > 0.1) {
        fpsAvg = fpsAvg * 0.92 + (1000 / ms) * 0.08;
      }

      // 1. Tweens -> base/ik layer targets
      tweens.step(clampedDt, (layer, boneIdx, val) => {
        layerStack.setBoneValue(layer, boneIdx, val);
      });

      // 2. Gestures -> gesture layer
      layerStack.values.gesture.fill(0);
      layerStack.setAllWeights('gesture', 0);
      const gestureOut = gesturePlayer.step(clampedDt, (bone, angleDeg, weight) => {
        const idx = layerStack.getBoneIndex(bone);
        if (idx >= 0) {
          layerStack.values.gesture[idx] += angleDeg * weight;
          layerStack.targetWeights.gesture[idx] = Math.max(
            layerStack.targetWeights.gesture[idx],
            weight
          );
        }
      });

      // 3. Talking layer
      const talkOut = talking.step(clampedDt, talkRng);
      if (talkOut.requestedExplainGesture && gesturePlayer.getActiveCount() === 0) {
        gesturePlayer.playGesture(TALKING_GESTURE_TRIGGERS.explain, { intensity: 0.72 });
      } else if (talkOut.requestedListenNod && gesturePlayer.getActiveCount() === 0) {
        gesturePlayer.playGesture(TALKING_GESTURE_TRIGGERS.listenNod, { intensity: 0.8 });
      } else if (talkOut.requestedThinkingGlance && gesturePlayer.getActiveCount() === 0) {
        gesturePlayer.playGesture(TALKING_GESTURE_TRIGGERS.thinkGlance, { intensity: 0.85 });
      }

      layerStack.values.talking.fill(0);
      layerStack.setAllWeights('talking', 0);
      if (talkOut.weight > 0.001) {
        for (const bone of Object.keys(talkOut.angles) as BoneName[]) {
          const val = talkOut.angles[bone];
          if (val === undefined) continue;
          const idx = layerStack.getBoneIndex(bone);
          if (idx >= 0) {
            layerStack.values.talking[idx] = val;
            layerStack.targetWeights.talking[idx] = talkOut.weight;
          }
        }
      }

      // 4. LookAt layer (eyes lead by ~100ms, then head + chest)
      const effectiveLookX = gestureOut.lookTarget
        ? gestureOut.lookTarget.x
        : lookActive
          ? lookTargetX
          : talkOut.yawBias;
      const effectiveLookY = gestureOut.lookTarget
        ? gestureOut.lookTarget.y
        : lookActive
          ? lookTargetY
          : talkOut.pitchBias;

      // 100ms low-pass delay for head/chest behind eyes
      const delayAlpha = Math.min(1, clampedDt / 0.1);
      lookDelayedX += (effectiveLookX - lookDelayedX) * delayAlpha;
      lookDelayedY += (effectiveLookY - lookDelayedY) * delayAlpha;

      springs.setTarget('look_eye_x', effectiveLookX + idle.output.eyeSaccadeX * 0.4);
      springs.setTarget('look_eye_y', effectiveLookY + idle.output.eyeSaccadeY * 0.4);
      springs.setTarget('look_head_yaw', lookEyesOnly ? 0 : lookDelayedX * lookHeadWeight);
      springs.setTarget('look_head_pitch', lookEyesOnly ? 0 : lookDelayedY * lookHeadWeight);
      springs.setTarget('look_chest', lookEyesOnly ? 0 : lookDelayedX * 0.15 * 14);

      const hasLook =
        lookActive ||
        Boolean(gestureOut.lookTarget) ||
        Math.abs(talkOut.yawBias) > 0.01 ||
        Math.abs(talkOut.pitchBias) > 0.01;
      const lookW = hasLook && !lookEyesOnly ? 1 : 0;
      const neckIdx = layerStack.getBoneIndex('neck');
      const headIdx = layerStack.getBoneIndex('head');
      const chestIdx = layerStack.getBoneIndex('chest');
      layerStack.setBoneValue('lookAt', neckIdx, springs.getValue('look_head_yaw') * 18);
      layerStack.setBoneValue('lookAt', headIdx, springs.getValue('look_head_yaw') * 12);
      layerStack.setBoneValue('lookAt', chestIdx, springs.getValue('look_chest'));
      layerStack.setLayerWeight('lookAt', neckIdx, lookW);
      layerStack.setLayerWeight('lookAt', headIdx, lookW);
      layerStack.setLayerWeight('lookAt', chestIdx, lookW * 0.6);

      // 5. Idle layer (additive + organic ±0.4° micro-noise)
      const idleOut = idle.step(
        clampedDt,
        gesturePlayer.getActiveCount() > 0,
        talking.getIntensity() > 0.05,
        effectiveLookX,
        effectiveLookY
      );
      if (idleOut.lifeEventTriggered) {
        emitEvent('idleLifeEvent', `Idle life event: ${idleOut.lifeEventTriggered}`, {
          event: idleOut.lifeEventTriggered,
        });
      }

      layerStack.values.idle.fill(0);
      for (const bone of Object.keys(idleOut.angles) as BoneName[]) {
        const val = idleOut.angles[bone];
        if (val === undefined) continue;
        const idx = layerStack.getBoneIndex(bone);
        if (idx >= 0) {
          layerStack.values.idle[idx] = val;
        }
      }
      // Guarantee minimum subtle organic micro-motion on held poses
      const pelIdx = layerStack.getBoneIndex('pelvis');
      if (idle.isEnabled() && Math.abs(layerStack.values.idle[pelIdx]) < 0.05) {
        layerStack.values.idle[pelIdx] += Math.sin(simTimeSec * 0.8) * IDLE_MICRO_NOISE_DEG;
      }

      // 6. Foot plant IK during weight shifts so feet never slide
      if (ikEnabled && Math.abs(idleOut.hipShiftX) > 0.5 && gesturePlayer.getActiveCount() === 0) {
        kin.solve(solvedAngles, idleOut.hoverX, idleOut.hoverY, idleOut.hipShiftX);
        for (const side of ['L', 'R'] as const) {
          const anchor = ikFootAnchor[side];
          const res = solveLegPlantIK(kin, side, anchor.x, anchor.y, ikResultScratch);
          const tIdx = layerStack.getBoneIndex(side === 'L' ? 'thigh_L' : 'thigh_R');
          const cIdx = layerStack.getBoneIndex(side === 'L' ? 'calf_L' : 'calf_R');
          const fIdx = layerStack.getBoneIndex(side === 'L' ? 'foot_L' : 'foot_R');
          layerStack.setBoneValue('ik', tIdx, res.upperAngleDeg);
          layerStack.setBoneValue('ik', cIdx, res.lowerAngleDeg);
          layerStack.setBoneValue('ik', fIdx, res.footAngleDeg ?? 0);
          layerStack.setLayerWeight('ik', tIdx, 0.85);
          layerStack.setLayerWeight('ik', cIdx, 0.85);
          layerStack.setLayerWeight('ik', fIdx, 0.85);
        }
      } else {
        for (const b of ['thigh_L', 'thigh_R', 'calf_L', 'calf_R', 'foot_L', 'foot_R'] as const) {
          layerStack.setLayerWeight('ik', layerStack.getBoneIndex(b), 0);
        }
      }

      // 7. Solve Forward Kinematics for Physics Roots + Step Secondary Physics
      for (let i = 0; i < ALL_BONE_NAMES.length; i++) {
        solvedAngles[ALL_BONE_NAMES[i]] = springs.getValue(ALL_BONE_NAMES[i]);
      }
      kin.solve(solvedAngles, idleOut.hoverX, idleOut.hoverY, idleOut.hipShiftX);

      layerStack.values.physics.fill(0);
      physics.step(
        clampedDt,
        kin,
        solvedAngles.pelvis,
        (bone, deg) => {
          const idx = layerStack.getBoneIndex(bone);
          if (idx >= 0) {
            layerStack.values.physics[idx] = deg;
          }
        }
      );

      // 8. Evaluate Pose Stack -> Drive Critically Damped Springs
      layerStack.stepWeightsAndEvaluate(clampedDt);
      for (let i = 0; i < ALL_BONE_NAMES.length; i++) {
        springs.target[i] = layerStack.outputAngles[i];
      }

      // Forearm roll targets
      springs.setTarget(
        'hand_roll_L',
        gestureOut.handRollL !== null ? gestureOut.handRollL : handRollTargetL
      );
      springs.setTarget(
        'hand_roll_R',
        gestureOut.handRollR !== null ? gestureOut.handRollR : handRollTargetR
      );

      springs.step(clampedDt);

      // 9. Apply Solved Angles & Visual Effects to PixiJS Skeleton (dirty-checked)
      if (skeleton) {
        for (let i = 0; i < ALL_BONE_NAMES.length; i++) {
          const name = ALL_BONE_NAMES[i];
          const val = springs.value[i];
          if (Math.abs(val - prevRenderedAngles[name]) > 0.002) {
            prevRenderedAngles[name] = val;
            skeleton.setBoneRotationDeg(name, val);
          }
        }

        skeleton.setRootTranslation(idleOut.hoverX, idleOut.hoverY, idleOut.hipShiftX);

        [chestScaleSway, chestVel] = stepScalarSpring(
          chestScaleSway,
          chestVel,
          idleOut.chestScaleY,
          95,
          0.95,
          clampedDt
        );
        skeleton.setBreathingVisuals(
          chestScaleSway,
          idleOut.chestCoreIntensity,
          idleOut.bustOffsetX,
          idleOut.bustOffsetY,
          idleOut.floorGlowScale
        );

        const combinedYaw = Math.max(
          -1,
          Math.min(1, manualHeadTurn.yaw + springs.getValue('look_head_yaw') + springs.getValue('look_eye_x') * 0.28)
        );
        const combinedPitch = Math.max(
          -1,
          Math.min(1, manualHeadTurn.pitch + springs.getValue('look_head_pitch') + springs.getValue('look_eye_y') * 0.25)
        );
        skeleton.setHeadTurn({ yaw: combinedYaw, pitch: combinedPitch });
        skeleton.setSpinYawDeg(gestureOut.spinYawDeg);
        skeleton.setHandRoll('L', springs.getValue('hand_roll_L'));
        skeleton.setHandRoll('R', springs.getValue('hand_roll_R'));
        skeleton.updateZOrder(clampedDt);

        if (
          debugOpts.showJoints ||
          debugOpts.showBoneLines ||
          debugOpts.showBoundingBoxes ||
          debugOpts.showZOrder ||
          debugOpts.selectedBone
        ) {
          skeleton.renderDebugOverlay(debugOpts);
        }
      }
    },

    destroy() {
      destroyed = true;
      gesturePlayer.stopGesture();
      listeners.clear();
      if (skeleton) {
        skeleton.destroy();
        skeleton = null;
      }
    },
  };

  // Validate gestures once at creation
  const gIssues = validateGestureDefinitions();
  if (gIssues.length > 0) {
    for (const iss of gIssues) {
      console.warn(`[OPU Gesture Validation] ${iss.gesture}: ${iss.issue}`);
    }
  }

  return api;
}
