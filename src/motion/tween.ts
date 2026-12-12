import type { EasingSpec, PoseLayerId } from '../types/rig';

export function evalCubicBezier(
  t: number,
  p1x: number,
  p1y: number,
  p2x: number,
  p2y: number
): number {
  const u = Math.max(0, Math.min(1, t));
  if (u === 0 || u === 1) return u;
  // Newton-Raphson solve for x(s) = u
  let s = u;
  for (let i = 0; i < 6; i++) {
    const inv = 1 - s;
    const x = 3 * inv * inv * s * p1x + 3 * inv * s * s * p2x + s * s * s;
    const dx =
      3 * inv * inv * p1x +
      6 * inv * s * (p2x - p1x) +
      3 * s * s * (1 - p2x);
    if (Math.abs(dx) < 1e-6) break;
    s = Math.max(0, Math.min(1, s - (x - u) / dx));
  }
  const inv = 1 - s;
  return 3 * inv * inv * s * p1y + 3 * inv * s * s * p2y + s * s * s;
}

export function evaluateEase(ease: EasingSpec | undefined, t: number): number {
  const u = Math.max(0, Math.min(1, t));
  if (!ease || ease === 'easeInOutCubic') {
    return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  }
  if (ease === 'linear') return u;
  if (ease === 'easeInOutSine') {
    return -(Math.cos(Math.PI * u) - 1) / 2;
  }
  if (ease === 'easeOutBack') {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    const p = u - 1;
    return 1 + c3 * p * p * p + c1 * p * p;
  }
  if (ease === 'easeOutElastic') {
    if (u === 0 || u === 1) return u;
    const c4 = (2 * Math.PI) / 3.2;
    return Math.pow(2, -10 * u) * Math.sin((u * 10 - 0.75) * c4) * 0.35 + 1;
  }
  if (typeof ease === 'object' && ease.type === 'cubicBezier') {
    return evalCubicBezier(u, ease.p1x, ease.p1y, ease.p2x, ease.p2y);
  }
  return u;
}

interface TweenSlot {
  active: boolean;
  layer: PoseLayerId;
  boneIndex: number;
  from: number;
  to: number;
  elapsed: number;
  duration: number;
  ease: EasingSpec;
  groupId: number;
}

interface GroupWaiter {
  groupId: number;
  remaining: number;
  resolve: () => void;
}

/**
 * Pool-based tween manager that writes interpolated targets into a target
 * Float64Array buffer without allocating objects per frame.
 */
export class TweenPool {
  private readonly slots: TweenSlot[];
  private readonly waiters: GroupWaiter[] = [];
  private nextGroupId = 1;

  constructor(capacity = 256) {
    this.slots = [];
    for (let i = 0; i < capacity; i++) {
      this.slots.push({
        active: false,
        layer: 'base',
        boneIndex: 0,
        from: 0,
        to: 0,
        elapsed: 0,
        duration: 0,
        ease: 'easeInOutCubic',
        groupId: 0,
      });
    }
  }

  public startGroup(
    items: Array<{
      layer: PoseLayerId;
      boneIndex: number;
      from: number;
      to: number;
      duration: number;
      ease?: EasingSpec;
    }>,
    signal?: AbortSignal
  ): Promise<void> {
    if (signal?.aborted) {
      return Promise.resolve();
    }
    if (items.length === 0) {
      return Promise.resolve();
    }

    const groupId = this.nextGroupId++;
    let scheduled = 0;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      // Interrupt any active tween on the exact same layer & bone
      for (let s = 0; s < this.slots.length; s++) {
        const slot = this.slots[s];
        if (slot.active && slot.layer === item.layer && slot.boneIndex === item.boneIndex) {
          this.completeSlot(slot);
        }
      }

      const freeSlot = this.findFreeSlot();
      if (!freeSlot) continue;

      freeSlot.active = true;
      freeSlot.layer = item.layer;
      freeSlot.boneIndex = item.boneIndex;
      freeSlot.from = item.from;
      freeSlot.to = item.to;
      freeSlot.elapsed = 0;
      freeSlot.duration = Math.max(0.001, item.duration);
      freeSlot.ease = item.ease ?? 'easeInOutCubic';
      freeSlot.groupId = groupId;
      scheduled++;
    }

    if (scheduled === 0) {
      return Promise.resolve();
    }

    return new Promise<void>((resolve) => {
      const waiter: GroupWaiter = {
        groupId,
        remaining: scheduled,
        resolve,
      };
      this.waiters.push(waiter);

      if (signal) {
        const onAbort = () => {
          this.cancelGroup(groupId);
          signal.removeEventListener('abort', onAbort);
        };
        signal.addEventListener('abort', onAbort, { once: true });
      }
    });
  }

  public cancelGroup(groupId: number): void {
    for (let s = 0; s < this.slots.length; s++) {
      const slot = this.slots[s];
      if (slot.active && slot.groupId === groupId) {
        slot.active = false;
      }
    }
    for (let w = this.waiters.length - 1; w >= 0; w--) {
      if (this.waiters[w].groupId === groupId) {
        const waiter = this.waiters[w];
        this.waiters.splice(w, 1);
        waiter.resolve();
      }
    }
  }

  public step(
    dtSec: number,
    writeTarget: (layer: PoseLayerId, boneIndex: number, value: number) => void
  ): void {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;

      slot.elapsed += dtSec;
      const rawT = Math.min(1, slot.elapsed / slot.duration);
      const easedT = evaluateEase(slot.ease, rawT);
      const val = slot.from + (slot.to - slot.from) * easedT;
      writeTarget(slot.layer, slot.boneIndex, val);

      if (rawT >= 1) {
        this.completeSlot(slot);
      }
    }
  }

  private completeSlot(slot: TweenSlot): void {
    const gid = slot.groupId;
    slot.active = false;
    for (let w = this.waiters.length - 1; w >= 0; w--) {
      if (this.waiters[w].groupId === gid) {
        this.waiters[w].remaining--;
        if (this.waiters[w].remaining <= 0) {
          const waiter = this.waiters[w];
          this.waiters.splice(w, 1);
          waiter.resolve();
        }
        break;
      }
    }
  }

  private findFreeSlot(): TweenSlot | null {
    for (let i = 0; i < this.slots.length; i++) {
      if (!this.slots[i].active) return this.slots[i];
    }
    return null;
  }
}
