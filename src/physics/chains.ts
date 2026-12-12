import { BONE_DEFS } from '../rig/constants';
import type { SkeletonKinematics } from '../rig/bones';
import type { BoneName } from '../types/rig';
import { applyChainColliders, createPhysicsColliderState } from './colliders';
import {
  createVerletChainState,
  stepVerletChain,
  type VerletChainState,
  type VerletStepEnv,
} from './verlet';
import { WindField } from './wind';

interface ChainBinding {
  state: VerletChainState;
  rootBone: BoneName;
  drivenBones: BoneName[];
  sign: 1 | -1;
}

export class SecondaryPhysicsManager {
  private enabled = true;
  private readonly wind = new WindField();
  private readonly colliders = createPhysicsColliderState();
  private readonly bindings: ChainBinding[] = [];
  private prevPelvisAngle = 0;

  private readonly env: VerletStepEnv;

  constructor() {
    this.env = {
      windX: 0,
      windY: 0,
      centrifugalStrength: 0,
      applyColliders: (chain) => applyChainColliders(chain, this.colliders),
    };

    const addChain = (
      id: string,
      rootBone: BoneName,
      drivenBones: BoneName[],
      points: Array<{ x: number; y: number }>,
      opts: {
        stiffness: number;
        damping: number;
        gravity: number;
        mass: number;
        maxAngleDeg: number;
        windStrength: number;
        isHair?: boolean;
        isGownFrontSide?: 'L' | 'R';
        sign?: 1 | -1;
      }
    ) => {
      const state = createVerletChainState(
        {
          id,
          segmentCount: drivenBones.length,
          restLength: 200,
          stiffness: opts.stiffness,
          damping: opts.damping,
          gravity: opts.gravity,
          mass: opts.mass,
          maxAngleDeg: opts.maxAngleDeg,
          windStrength: opts.windStrength,
          isHair: opts.isHair,
          isGownFrontSide: opts.isGownFrontSide,
        },
        points
      );
      this.bindings.push({
        state,
        rootBone,
        drivenBones,
        sign: opts.sign ?? 1,
      });
    };

    // Hair Back (3-segment heavier chain)
    addChain(
      'hair_back',
      'head',
      ['hair_back_1', 'hair_back_2', 'hair_back_3'],
      [
        { x: 0, y: -3146 },
        { x: 0, y: -2650 },
        { x: 0, y: -2150 },
        { x: 0, y: -1720 },
      ],
      { stiffness: 0.38, damping: 0.48, gravity: 900, mass: 1.35, maxAngleDeg: 55, windStrength: 0.75, isHair: true }
    );

    // Hair Front (3 locks)
    for (const [id, bone] of [
      ['hair_front_1', 'hair_front_1'],
      ['hair_front_2', 'hair_front_2'],
      ['hair_front_3', 'hair_front_3'],
    ] as const) {
      const d = BONE_DEFS[bone];
      addChain(
        id,
        'head',
        [bone],
        [
          { x: d.worldX, y: d.worldY },
          { x: d.worldX + (bone === 'hair_front_1' ? -30 : 30), y: d.worldY + 135 },
        ],
        { stiffness: 0.56, damping: 0.52, gravity: 900, mass: 0.75, maxAngleDeg: 55, windStrength: 0.55 }
      );
    }

    // Hair Sides L & R (3 locks each)
    for (const side of ['L', 'R'] as const) {
      const s = side === 'L' ? 1 : -1;
      for (const idx of ['1', '2', '3'] as const) {
        const bone = `hair_side_${side}_${idx}` as BoneName;
        const d = BONE_DEFS[bone];
        addChain(
          bone,
          'head',
          [bone],
          [
            { x: d.worldX, y: d.worldY },
            { x: d.worldX + 28 * s, y: d.worldY + 260 },
          ],
          { stiffness: 0.44, damping: 0.48, gravity: 900, mass: 0.9, maxAngleDeg: 55, windStrength: 0.8, isHair: true, sign: s }
        );
      }
    }

    // Gown Front L & R (3 segments each, light holographic fabric 400 px/s^2, max 35 deg)
    for (const side of ['L', 'R'] as const) {
      const s = side === 'L' ? 1 : -1;
      const b1 = BONE_DEFS[`gown_front_${side}_1` as BoneName];
      const b2 = BONE_DEFS[`gown_front_${side}_2` as BoneName];
      const b3 = BONE_DEFS[`gown_front_${side}_3` as BoneName];
      addChain(
        `gown_front_${side}`,
        'pelvis',
        [
          `gown_front_${side}_1` as BoneName,
          `gown_front_${side}_2` as BoneName,
          `gown_front_${side}_3` as BoneName,
        ],
        [
          { x: b1.worldX, y: b1.worldY },
          { x: b2.worldX, y: b2.worldY },
          { x: b3.worldX, y: b3.worldY },
          { x: 318 * s, y: -960 },
        ],
        { stiffness: 0.36, damping: 0.42, gravity: 400, mass: 0.65, maxAngleDeg: 35, windStrength: 1.0, isGownFrontSide: side, sign: s }
      );
    }

    // Gown Sides L & R (2 segments each)
    for (const side of ['L', 'R'] as const) {
      const s = side === 'L' ? 1 : -1;
      const b1 = BONE_DEFS[`gown_side_${side}_1` as BoneName];
      const b2 = BONE_DEFS[`gown_side_${side}_2` as BoneName];
      addChain(
        `gown_side_${side}`,
        'pelvis',
        [`gown_side_${side}_1` as BoneName, `gown_side_${side}_2` as BoneName],
        [
          { x: b1.worldX, y: b1.worldY },
          { x: b2.worldX, y: b2.worldY },
          { x: 380 * s, y: -420 },
        ],
        { stiffness: 0.34, damping: 0.44, gravity: 400, mass: 0.7, maxAngleDeg: 35, windStrength: 1.05, sign: s }
      );
    }

    // Gown Back L, C, R (3 segments each)
    for (const colKey of ['L', 'C', 'R'] as const) {
      const b1 = BONE_DEFS[`gown_back_${colKey}_1` as BoneName];
      const b2 = BONE_DEFS[`gown_back_${colKey}_2` as BoneName];
      const b3 = BONE_DEFS[`gown_back_${colKey}_3` as BoneName];
      const tipX = colKey === 'L' ? 320 : colKey === 'R' ? -320 : 0;
      addChain(
        `gown_back_${colKey}`,
        'pelvis',
        [
          `gown_back_${colKey}_1` as BoneName,
          `gown_back_${colKey}_2` as BoneName,
          `gown_back_${colKey}_3` as BoneName,
        ],
        [
          { x: b1.worldX, y: b1.worldY },
          { x: b2.worldX, y: b2.worldY },
          { x: b3.worldX, y: b3.worldY },
          { x: tipX, y: -150 },
        ],
        {
          stiffness: 0.32,
          damping: 0.46,
          gravity: 400,
          mass: 0.75,
          maxAngleDeg: 35,
          windStrength: 1.0,
          sign: colKey === 'R' ? -1 : 1,
        }
      );
    }

    // Headset Mic (short stiff chain) & Wrist Band (tiny charm lag)
    const micDef = BONE_DEFS.headset_mic;
    addChain(
      'headset_mic',
      'head',
      ['headset_mic'],
      [
        { x: micDef.worldX, y: micDef.worldY },
        { x: micDef.worldX - 88, y: micDef.worldY + 76 },
      ],
      { stiffness: 0.82, damping: 0.65, gravity: 350, mass: 0.5, maxAngleDeg: 18, windStrength: 0.25 }
    );

    const wbDef = BONE_DEFS.wrist_band;
    addChain(
      'wrist_band',
      'lower_arm_L',
      ['wrist_band'],
      [
        { x: wbDef.worldX, y: wbDef.worldY },
        { x: wbDef.worldX + 20, y: wbDef.worldY + 40 },
      ],
      { stiffness: 0.78, damping: 0.62, gravity: 500, mass: 0.45, maxAngleDeg: 14, windStrength: 0.35 }
    );
  }

  public setEnabled(on: boolean): void {
    this.enabled = on;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setWind(strength: number, directionDeg = 12): void {
    this.wind.setWind(strength, directionDeg);
  }

  public getWind(): { strength: number; direction: number } {
    return { strength: this.wind.getStrength(), direction: this.wind.getDirection() };
  }

  public getNodeCount(): number {
    let total = 0;
    for (let i = 0; i < this.bindings.length; i++) {
      total += this.bindings[i].state.nodeCount;
    }
    return total;
  }

  public step(
    dtSec: number,
    kin: SkeletonKinematics,
    pelvisAngleDeg: number,
    writePhysicsAngle: (bone: BoneName, deg: number) => void
  ): void {
    if (!this.enabled) {
      for (let i = 0; i < this.bindings.length; i++) {
        const b = this.bindings[i];
        for (let j = 0; j < b.drivenBones.length; j++) {
          writePhysicsAngle(b.drivenBones[j], 0);
        }
      }
      return;
    }

    this.wind.step(dtSec);

    // Update shoulder & leg collider world positions from kinematics
    const shL = kin.getWorld('upper_arm_L');
    const shR = kin.getWorld('upper_arm_R');
    const thighL = kin.getWorld('thigh_L');
    const thighR = kin.getWorld('thigh_R');
    this.colliders.shoulderL.x = shL.x;
    this.colliders.shoulderL.y = shL.y;
    this.colliders.shoulderR.x = shR.x;
    this.colliders.shoulderR.y = shR.y;
    this.colliders.legLimitLx = thighL.x - 28;
    this.colliders.legLimitRx = thighR.x + 28;

    const pelvisAngVel = dtSec > 0 ? Math.abs(pelvisAngleDeg - this.prevPelvisAngle) / dtSec : 0;
    this.prevPelvisAngle = pelvisAngleDeg;

    this.env.windX = this.wind.windX;
    this.env.windY = this.wind.windY;
    this.env.centrifugalStrength = Math.min(480, pelvisAngVel * 14);

    for (let i = 0; i < this.bindings.length; i++) {
      const b = this.bindings[i];
      const rootW = kin.getWorld(b.rootBone);
      const firstBoneDef = BONE_DEFS[b.drivenBones[0]];
      const parentDef = BONE_DEFS[b.rootBone];

      // Transform first chain pivot from parent rest space into parent current world space
      const lx = firstBoneDef.worldX - parentDef.worldX;
      const ly = firstBoneDef.worldY - parentDef.worldY;
      b.state.rootX = rootW.x + lx * rootW.cos - ly * rootW.sin;
      b.state.rootY = rootW.y + lx * rootW.sin + ly * rootW.cos;
      b.state.rootRotRad = rootW.rotRad;

      stepVerletChain(b.state, dtSec, this.env);

      for (let j = 0; j < b.drivenBones.length; j++) {
        writePhysicsAngle(b.drivenBones[j], b.state.outDeltaAnglesDeg[j] * b.sign);
      }
    }
  }
}
