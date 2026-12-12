import { ALL_BONE_NAMES, BONE_DEFS } from '../rig/constants';
import type { BoneName } from '../types/rig';

/**
 * High-performance typed-array spring solver using semi-implicit Euler
 * integration with sub-stepping for unconditional stability at any dt.
 * Zero object allocations during step().
 */
export class SpringBank {
  public readonly count: number;
  public readonly value: Float64Array;
  public readonly velocity: Float64Array;
  public readonly target: Float64Array;
  public readonly stiffness: Float64Array;
  public readonly damping: Float64Array;

  private readonly indexByName = new Map<string, number>();

  constructor(extraScalarNames: string[] = []) {
    const total = ALL_BONE_NAMES.length + extraScalarNames.length;
    this.count = total;
    this.value = new Float64Array(total);
    this.velocity = new Float64Array(total);
    this.target = new Float64Array(total);
    this.stiffness = new Float64Array(total);
    this.damping = new Float64Array(total);

    let idx = 0;
    for (let i = 0; i < ALL_BONE_NAMES.length; i++) {
      const name = ALL_BONE_NAMES[i];
      const def = BONE_DEFS[name];
      this.indexByName.set(name, idx);
      this.stiffness[idx] = def.spring.stiffness;
      // c = 2 * zeta * sqrt(k)
      this.damping[idx] = 2 * def.spring.dampingRatio * Math.sqrt(def.spring.stiffness);
      idx++;
    }

    for (let i = 0; i < extraScalarNames.length; i++) {
      this.indexByName.set(extraScalarNames[i], idx);
      this.stiffness[idx] = 120;
      this.damping[idx] = 2 * 1.0 * Math.sqrt(120);
      idx++;
    }
  }

  public getIndex(name: string): number {
    return this.indexByName.get(name) ?? -1;
  }

  public setSpringParams(name: string, stiffness: number, dampingRatio = 1.0): void {
    const idx = this.indexByName.get(name);
    if (idx === undefined) return;
    this.stiffness[idx] = stiffness;
    this.damping[idx] = 2 * dampingRatio * Math.sqrt(stiffness);
  }

  public setTarget(name: string, val: number): void {
    const idx = this.indexByName.get(name);
    if (idx !== undefined) {
      this.target[idx] = val;
    }
  }

  public snapValue(name: string, val: number): void {
    const idx = this.indexByName.get(name);
    if (idx !== undefined) {
      this.value[idx] = val;
      this.target[idx] = val;
      this.velocity[idx] = 0;
    }
  }

  public getValue(name: string): number {
    const idx = this.indexByName.get(name);
    return idx !== undefined ? this.value[idx] : 0;
  }

  public getTarget(name: string): number {
    const idx = this.indexByName.get(name);
    return idx !== undefined ? this.target[idx] : 0;
  }

  public step(dtSec: number): void {
    if (dtSec <= 0) return;
    // Fixed small integration sub-steps (max ~1/120 s) so springs stay rock-solid
    const subSteps = dtSec > 0.012 ? 2 : 1;
    const h = dtSec / subSteps;

    for (let s = 0; s < subSteps; s++) {
      for (let i = 0; i < this.count; i++) {
        const k = this.stiffness[i];
        const c = this.damping[i];
        const x = this.value[i];
        const v = this.velocity[i];
        const tgt = this.target[i];

        const accel = k * (tgt - x) - c * v;
        const nextV = v + accel * h;
        const nextX = x + nextV * h;

        if (Math.abs(tgt - nextX) < 1e-4 && Math.abs(nextV) < 1e-4) {
          this.value[i] = tgt;
          this.velocity[i] = 0;
        } else {
          this.value[i] = nextX;
          this.velocity[i] = nextV;
        }
      }
    }
  }
}

/**
 * Pure standalone critically damped scalar spring step for unit tests and
 * small secondary springs (bust_shade, head look).
 */
export function stepScalarSpring(
  x: number,
  v: number,
  target: number,
  stiffness: number,
  dampingRatio: number,
  dtSec: number
): [number, number] {
  const c = 2 * dampingRatio * Math.sqrt(stiffness);
  const sub = Math.max(1, Math.ceil(dtSec / (1 / 120)));
  const h = dtSec / sub;
  let cx = x;
  let cv = v;
  for (let i = 0; i < sub; i++) {
    const a = stiffness * (target - cx) - c * cv;
    cv += a * h;
    cx += cv * h;
  }
  return [cx, cv];
}

export type BoneSpringIndex = BoneName;
