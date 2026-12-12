import { evaluateEase } from '../motion/tween';
import { BONE_DEFS } from '../rig/constants';
import { resolveHandPose } from '../rig/handpose';
import { getGestureDefinition } from './loader';
import type {
  BoneName,
  GestureDefinition,
  GestureHandle,
  GestureName,
  GestureOpts,
  GestureTrack,
  ZOrderPreset,
} from '../types/rig';

interface ActiveGestureInstance {
  id: string;
  def: GestureDefinition;
  speed: number;
  intensity: number;
  mirror: boolean;
  loop: boolean;
  blendIn: number;
  blendOut: number;
  elapsed: number;
  stopping: boolean;
  stopTimer: number;
  emittedEvents: Set<number>;
  emittedZPresets: Set<number>;
  onEvent?: (name: string) => void;
  resolve: () => void;
  usedBones: Set<BoneName>;
}

interface QueuedGestureItem {
  id: string;
  name: GestureName;
  opts: GestureOpts;
  resolve: () => void;
}

export interface GestureFrameOutput {
  spinYawDeg: number;
  handRollL: number | null;
  handRollR: number | null;
  eyesWiden: number;
  lookTarget: { x: number; y: number } | null;
}

export interface GestureCallbacks {
  onZPreset: (bone: BoneName, preset: ZOrderPreset) => void;
  onStart: (name: GestureName, id: string) => void;
  onEnd: (name: GestureName, id: string) => void;
  onEvent: (gestureName: GestureName, eventName: string) => void;
}

function mapBone(bone: BoneName, mirror: boolean): BoneName {
  if (!mirror) return bone;
  return BONE_DEFS[bone]?.mirrorPair ?? bone;
}

function mapAngle(bone: BoneName, angle: number, mirror: boolean): number {
  if (!mirror) return angle;
  return BONE_DEFS[bone]?.mirrorPair ? angle : -angle;
}

function sampleTrack(tr: GestureTrack, localT: number): number {
  const keys = tr.keys;
  if (keys.length === 0) return 0;
  if (localT <= keys[0].t) return keys[0].angle;
  const last = keys[keys.length - 1];
  if (localT >= last.t) return last.angle;

  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (localT >= a.t && localT <= b.t) {
      const span = b.t - a.t || 0.001;
      const u = (localT - a.t) / span;
      const e = evaluateEase(b.ease ?? a.ease, u);
      return a.angle + (b.angle - a.angle) * e;
    }
  }
  return last.angle;
}

export class GesturePlayer {
  private readonly active: ActiveGestureInstance[] = [];
  private readonly queue: QueuedGestureItem[] = [];
  private nextId = 1;
  private readonly callbacks: GestureCallbacks;

  public readonly frameOutput: GestureFrameOutput = {
    spinYawDeg: 0,
    handRollL: null,
    handRollR: null,
    eyesWiden: 0,
    lookTarget: null,
  };

  constructor(callbacks: GestureCallbacks) {
    this.callbacks = callbacks;
  }

  public getActiveCount(): number {
    return this.active.length;
  }

  public getActiveSummary(): Array<{ id: string; name: GestureName; time: number; duration: number }> {
    return this.active.map((g) => ({
      id: g.id,
      name: g.def.name,
      time: Number(g.elapsed.toFixed(2)),
      duration: g.def.duration,
    }));
  }

  public playGesture(name: GestureName, opts: GestureOpts = {}): GestureHandle {
    const def = getGestureDefinition(name);
    const id = `g_${this.nextId++}`;
    if (!def) {
      console.warn(`[OPU Gestures] Unknown gesture "${name}"`);
      return {
        id,
        name,
        stop: () => {},
        cancel: () => {},
        finished: Promise.resolve(),
      };
    }

    const mirror = opts.mirror ?? false;
    const usedBones = new Set<BoneName>();
    for (const b of def.bones) {
      usedBones.add(mapBone(b, mirror));
    }

    // Priority / overlap rule:
    // - Disjoint bones OR explicit canOverlapWith -> overlap cleanly!
    // - Conflicting bones: higher/equal priority interrupts lower with smooth 0.25s crossfade
    for (let i = this.active.length - 1; i >= 0; i--) {
      const cur = this.active[i];
      const canOverlap =
        cur.def.canOverlapWith.includes(name) || def.canOverlapWith.includes(cur.def.name);
      let disjoint = true;
      for (const b of usedBones) {
        if (cur.usedBones.has(b)) {
          disjoint = false;
          break;
        }
      }

      if (!disjoint && !canOverlap) {
        if (def.priority >= cur.def.priority) {
          this.stopInstance(cur);
        } else {
          // Lower-priority gesture bows out immediately if higher-priority owns those bones
          return {
            id,
            name,
            stop: () => {},
            cancel: () => {},
            finished: Promise.resolve(),
          };
        }
      }
    }

    let resolveFn!: () => void;
    const finished = new Promise<void>((res) => {
      resolveFn = res;
    });

    const instance: ActiveGestureInstance = {
      id,
      def,
      speed: Math.max(0.1, opts.speed ?? 1),
      intensity: Math.max(0, Math.min(1.5, opts.intensity ?? 1)),
      mirror,
      loop: opts.loop ?? def.loop,
      blendIn: opts.blendIn ?? def.blendIn,
      blendOut: opts.blendOut ?? def.blendOut,
      elapsed: 0,
      stopping: false,
      stopTimer: 0,
      emittedEvents: new Set(),
      emittedZPresets: new Set(),
      onEvent: opts.onEvent,
      resolve: resolveFn,
      usedBones,
    };

    this.active.push(instance);
    this.callbacks.onStart(name, id);

    return {
      id,
      name,
      stop: () => this.stopGesture(id),
      cancel: () => this.cancelGesture(id),
      finished,
    };
  }

  public queueGesture(name: GestureName, opts: GestureOpts = {}): GestureHandle {
    if (this.active.length === 0 && this.queue.length === 0) {
      return this.playGesture(name, opts);
    }

    const id = `g_${this.nextId++}`;
    let resolveFn!: () => void;
    const finished = new Promise<void>((res) => {
      resolveFn = res;
    });

    this.queue.push({ id, name, opts, resolve: resolveFn });

    return {
      id,
      name,
      stop: () => {
        const idx = this.queue.findIndex((q) => q.id === id);
        if (idx !== -1) {
          const [removed] = this.queue.splice(idx, 1);
          removed.resolve();
        } else {
          this.stopGesture(id);
        }
      },
      cancel: () => {
        const idx = this.queue.findIndex((q) => q.id === id);
        if (idx !== -1) {
          const [removed] = this.queue.splice(idx, 1);
          removed.resolve();
        } else {
          this.cancelGesture(id);
        }
      },
      finished,
    };
  }

  public stopGesture(id?: string): void {
    for (let i = 0; i < this.active.length; i++) {
      const g = this.active[i];
      if (!id || g.id === id) {
        this.stopInstance(g);
      }
    }
    if (!id) {
      while (this.queue.length > 0) {
        const q = this.queue.shift()!;
        q.resolve();
      }
    }
  }

  private cancelGesture(id: string): void {
    const idx = this.active.findIndex((g) => g.id === id);
    if (idx !== -1) {
      const [g] = this.active.splice(idx, 1);
      this.resetZPresetsIfNeeded(g);
      this.callbacks.onEnd(g.def.name, g.id);
      g.resolve();
    }
  }

  private stopInstance(g: ActiveGestureInstance): void {
    if (!g.stopping) {
      g.stopping = true;
      g.stopTimer = 0;
    }
  }

  private resetZPresetsIfNeeded(g: ActiveGestureInstance): void {
    if (!g.def.zPresets) return;
    for (const zp of g.def.zPresets) {
      const bone = mapBone(zp.bone, g.mirror);
      this.callbacks.onZPreset(bone, 'arm_default');
    }
  }

  public step(
    dtSec: number,
    writeBoneAngle: (bone: BoneName, angleDeg: number, weight: number) => void
  ): GestureFrameOutput {
    this.frameOutput.spinYawDeg = 0;
    this.frameOutput.handRollL = null;
    this.frameOutput.handRollR = null;
    this.frameOutput.eyesWiden = 0;
    this.frameOutput.lookTarget = null;

    for (let i = this.active.length - 1; i >= 0; i--) {
      const g = this.active[i];
      g.elapsed += dtSec * g.speed;

      if (g.stopping) {
        g.stopTimer += dtSec;
        if (g.stopTimer >= 0.25) {
          this.active.splice(i, 1);
          this.resetZPresetsIfNeeded(g);
          this.callbacks.onEnd(g.def.name, g.id);
          g.resolve();
          continue;
        }
      }

      if (!g.stopping && g.elapsed >= g.def.duration) {
        if (g.loop) {
          g.elapsed = g.elapsed % g.def.duration;
          g.emittedEvents.clear();
          g.emittedZPresets.clear();
        } else {
          this.active.splice(i, 1);
          this.resetZPresetsIfNeeded(g);
          this.callbacks.onEnd(g.def.name, g.id);
          g.resolve();
          continue;
        }
      }

      const t = Math.min(g.def.duration, g.elapsed);

      // Emit timed z-order presets
      if (g.def.zPresets) {
        for (let z = 0; z < g.def.zPresets.length; z++) {
          if (!g.emittedZPresets.has(z) && t >= g.def.zPresets[z].t) {
            g.emittedZPresets.add(z);
            const zp = g.def.zPresets[z];
            this.callbacks.onZPreset(mapBone(zp.bone, g.mirror), zp.preset);
          }
        }
      }

      // Emit timed events (e.g. 'impact' for clap)
      if (g.def.events) {
        for (let e = 0; e < g.def.events.length; e++) {
          if (!g.emittedEvents.has(e) && t >= g.def.events[e].t) {
            g.emittedEvents.add(e);
            const evName = g.def.events[e].name;
            g.onEvent?.(evName);
            this.callbacks.onEvent(g.def.name, evName);
          }
        }
      }

      // Envelope weight (smooth blendIn / blendOut / interrupt crossfade)
      let weight = 1;
      if (g.blendIn > 0 && t < g.blendIn) {
        weight = Math.min(weight, t / g.blendIn);
      }
      if (g.blendOut > 0 && t > g.def.duration - g.blendOut) {
        weight = Math.min(weight, (g.def.duration - t) / g.blendOut);
      }
      if (g.stopping) {
        weight *= Math.max(0, 1 - g.stopTimer / 0.25);
      }
      weight = Math.max(0, Math.min(1, weight));

      for (let trIdx = 0; trIdx < g.def.tracks.length; trIdx++) {
        const tr = g.def.tracks[trIdx];
        const bone = mapBone(tr.bone, g.mirror);
        const rawAngle = sampleTrack(tr, t) * g.intensity;
        const angle = mapAngle(tr.bone, rawAngle, g.mirror);
        writeBoneAngle(bone, angle, weight);
      }

      // Special multi-finger count sequence (count_fingers)
      if (g.def.special?.fingerCountSequence) {
        const seq = g.def.special.fingerCountSequence;
        const segDur = (g.def.duration - 0.5) / seq.length;
        const idx = Math.max(0, Math.min(seq.length - 1, Math.floor((t - 0.25) / segDur)));
        const hand: 'L' | 'R' = g.mirror ? 'L' : 'R';
        const fingerMap = resolveHandPose(hand, seq[idx]);
        for (const fBone of Object.keys(fingerMap) as BoneName[]) {
          writeBoneAngle(fBone, (fingerMap[fBone] ?? 0) * g.intensity, weight);
        }
      }

      if (g.def.special?.spin360) {
        const u = Math.max(0, Math.min(1, t / g.def.duration));
        this.frameOutput.spinYawDeg = u * 360 * (g.mirror ? -1 : 1);
      }
      if (g.def.special?.handRollL !== undefined) {
        const env = Math.sin((t / g.def.duration) * Math.PI);
        const val = g.def.special.handRollL * env;
        if (g.mirror) this.frameOutput.handRollR = val;
        else this.frameOutput.handRollL = val;
      }
      if (g.def.special?.handRollR !== undefined) {
        const env = Math.sin((t / g.def.duration) * Math.PI);
        const val = g.def.special.handRollR * env;
        if (g.mirror) this.frameOutput.handRollL = val;
        else this.frameOutput.handRollR = val;
      }
      if (g.def.special?.eyesWiden) {
        this.frameOutput.eyesWiden = g.def.special.eyesWiden * weight;
      }
      if (g.def.special?.lookTarget) {
        const lt = g.def.special.lookTarget;
        this.frameOutput.lookTarget = {
          x: lt.x * (g.mirror ? -1 : 1) * weight,
          y: lt.y * weight,
        };
      }
    }

    // Advance queue when nothing active remains
    if (this.active.length === 0 && this.queue.length > 0) {
      const next = this.queue.shift()!;
      const handle = this.playGesture(next.name, next.opts);
      void handle.finished.then(() => next.resolve());
    }

    return this.frameOutput;
  }
}
