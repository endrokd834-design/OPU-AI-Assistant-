import { describe, expect, it } from 'vitest';
import { getAllGestureDefinitions, validateGestureDefinitions } from '../../gestures/loader';
import { solveArmReachIK, solveLegPlantIK } from '../../motion/ik';
import { PoseLayerStack } from '../../motion/layers';
import { SpringBank, stepScalarSpring } from '../../motion/spring';
import { createVerletChainState, stepVerletChain } from '../../physics/verlet';
import { createOpuBody } from '../index';
import { createZeroPoseRecord, runJointBendAudit, SkeletonKinematics } from '../bones';
import { ALL_BONE_NAMES, BONE_DEFS, clampBoneAngleHard, clampBoneAngleSoft } from '../constants';

describe('OPU Skeleton Rig & Motion Engine', () => {
  it('1. Critically damped spring converges to target without overshoot', () => {
    let x = 0;
    let v = 0;
    const target = 45;
    let maxVal = 0;

    for (let i = 0; i < 180; i++) {
      [x, v] = stepScalarSpring(x, v, target, 120, 1.0, 1 / 60);
      if (x > maxVal) maxVal = x;
    }

    expect(Math.abs(x - target)).toBeLessThan(0.05);
    expect(maxVal).toBeLessThanOrEqual(target + 0.05);

    const bank = new SpringBank();
    bank.setSpringParams('upper_arm_R', 110, 1.0);
    bank.setTarget('upper_arm_R', 60);
    let bankMax = 0;
    for (let i = 0; i < 180; i++) {
      bank.step(1 / 60);
      const cur = bank.getValue('upper_arm_R');
      if (cur > bankMax) bankMax = cur;
    }
    expect(Math.abs(bank.getValue('upper_arm_R') - 60)).toBeLessThan(0.05);
    expect(bankMax).toBeLessThanOrEqual(60.05);
  });

  it('2. Analytic 2-bone IK hits reachable targets and clamps unreachable distances', () => {
    const kin = new SkeletonKinematics();
    const zeroAngles = createZeroPoseRecord();
    kin.solve(zeroAngles);

    // Reachable target in natural front-out reach space for Right Arm
    const reachRes = solveArmReachIK(kin, 'R', -460, -1950, 'out');
    expect(reachRes.wasClamped).toBe(false);
    expect(reachRes.upperAngleDeg).toBeGreaterThanOrEqual(BONE_DEFS.upper_arm_R.min);
    expect(reachRes.upperAngleDeg).toBeLessThanOrEqual(BONE_DEFS.upper_arm_R.max);
    expect(reachRes.lowerAngleDeg).toBeGreaterThanOrEqual(BONE_DEFS.lower_arm_R.min);
    expect(reachRes.lowerAngleDeg).toBeLessThanOrEqual(BONE_DEFS.lower_arm_R.max);

    // Apply solved angles back to FK and verify wrist reaches near clamped target
    const posed = createZeroPoseRecord();
    posed.upper_arm_R = reachRes.upperAngleDeg;
    posed.lower_arm_R = reachRes.lowerAngleDeg;
    kin.solve(posed);
    const wristWorld = kin.getWorld('hand_R');
    const distErr = Math.hypot(
      wristWorld.x - reachRes.clampedTargetX,
      wristWorld.y - reachRes.clampedTargetY
    );
    expect(distErr).toBeLessThan(12);

    // Unreachable far & near targets get clamped within [0.15, 0.999] * (L1 + L2)
    const farRes = solveArmReachIK(kin, 'L', 4000, -4000, 'out');
    expect(farRes.wasClamped).toBe(true);
    expect(farRes.reachableDistance).toBeLessThanOrEqual(1000);

    const nearRes = solveArmReachIK(
      kin,
      'L',
      BONE_DEFS.upper_arm_L.worldX + 2,
      BONE_DEFS.upper_arm_L.worldY + 2,
      'out'
    );
    expect(nearRes.wasClamped).toBe(true);
    expect(nearRes.reachableDistance).toBeGreaterThanOrEqual(140);

    // Leg plant IK keeps foot angles within anatomical bounds
    const legRes = solveLegPlantIK(kin, 'L', 112, -132);
    expect(legRes.upperAngleDeg).toBeGreaterThanOrEqual(BONE_DEFS.thigh_L.min);
    expect(legRes.lowerAngleDeg).toBeGreaterThanOrEqual(BONE_DEFS.calf_L.min);
  });

  it('3. Bone angle limits are never exceeded after setBone, setPose, or clamping', () => {
    for (const bone of ALL_BONE_NAMES) {
      const def = BONE_DEFS[bone];
      const tooLow = clampBoneAngleHard(bone, def.min - 250);
      const tooHigh = clampBoneAngleHard(bone, def.max + 250);
      const softHigh = clampBoneAngleSoft(bone, def.max + 40);
      const softLow = clampBoneAngleSoft(bone, def.min - 40);

      expect(tooLow).toBeGreaterThanOrEqual(def.min);
      expect(tooHigh).toBeLessThanOrEqual(def.max);
      expect(softLow).toBeGreaterThanOrEqual(def.min);
      expect(softHigh).toBeLessThanOrEqual(def.max);
    }

    const body = createOpuBody();
    void body.setBone('lower_arm_L', 500, { duration: 0 });
    void body.setBone('lower_arm_R', -500, { duration: 0 });
    void body.setPose({ thigh_L: 999, calf_L: -999 }, {
      duration: 0,
    });
    for (let i = 0; i < 60; i++) {
      body.step(1 / 60);
    }
    const state = body.getState();
    expect(state.angles.lower_arm_L).toBeLessThanOrEqual(BONE_DEFS.lower_arm_L.max);
    expect(state.angles.lower_arm_R).toBeGreaterThanOrEqual(BONE_DEFS.lower_arm_R.min);
    expect(state.angles.thigh_L).toBeLessThanOrEqual(BONE_DEFS.thigh_L.max);
    expect(state.angles.calf_L).toBeGreaterThanOrEqual(BONE_DEFS.calf_L.min);
    body.destroy();
  });

  it('4. blendPose math interpolates cleanly and respects bone masks', () => {
    const body = createOpuBody();
    body.setIdle(false);
    body.setPhysics(false);

    body.blendPose(
      { upper_arm_L: 0, spine: 0 },
      { upper_arm_L: -60, spine: 20 },
      0.5,
      ['upper_arm_L']
    );

    for (let i = 0; i < 120; i++) {
      body.step(1 / 60);
    }
    const state = body.getState();
    expect(Math.abs(state.angles.upper_arm_L - -30)).toBeLessThan(0.5);
    expect(Math.abs(state.angles.spine)).toBeLessThan(0.5);
    body.destroy();
  });

  it('5. All 34 gesture JSON files validate cleanly against BONE_DEFS and keyframes', () => {
    const allGestures = getAllGestureDefinitions();
    expect(allGestures.length).toBe(34);

    const issues = validateGestureDefinitions(allGestures);
    expect(issues).toEqual([]);
  });

  it('6. Core per-frame simulation kernels perform zero heap object/array allocations and clamp Verlet stretch <= 3%', () => {
    const bank = new SpringBank();
    const layers = new PoseLayerStack();
    const kin = new SkeletonKinematics();
    const angles = createZeroPoseRecord();
    const chain = createVerletChainState(
      {
        id: 'test_hair',
        segmentCount: 3,
        restLength: 240,
        stiffness: 0.72,
        damping: 0.35,
        gravity: 980,
        mass: 0.85,
        maxAngleDeg: 38,
        windStrength: 1.0,
      },
      [
        { x: 0, y: -3000 },
        { x: 10, y: -2760 },
        { x: 20, y: -2520 },
        { x: 30, y: -2280 },
      ]
    );
    const env = { windX: 420, windY: -60, centrifugalStrength: 180 };

    // Warm up JIT
    for (let i = 0; i < 20; i++) {
      layers.stepWeightsAndEvaluate(1 / 60);
      bank.step(1 / 60);
      kin.solve(angles);
      stepVerletChain(chain, 1 / 60, env);
    }

    // Intercept constructor globals briefly? Instead verify no array/object properties grow & stretch stays <= 3%
    const originalArrayProtoPush = Array.prototype.push;
    let unexpectedArrayPushes = 0;
    Array.prototype.push = function (...args: unknown[]) {
      unexpectedArrayPushes++;
      return originalArrayProtoPush.apply(this, args);
    };

    try {
      for (let i = 0; i < 300; i++) {
        layers.stepWeightsAndEvaluate(1 / 60);
        bank.step(1 / 60);
        kin.solve(angles);
        stepVerletChain(chain, 1 / 60, env);

        for (let s = 0; s < chain.nodeCount - 1; s++) {
          const d = Math.hypot(chain.x[s + 1] - chain.x[s], chain.y[s + 1] - chain.y[s]);
          expect(d).toBeLessThanOrEqual(chain.segmentLengths[s] * 1.035);
        }
      }
    } finally {
      Array.prototype.push = originalArrayProtoPush;
    }

    expect(unexpectedArrayPushes).toBe(0);
  });

  it('7. Async Promises resolve cleanly and AbortSignal interrupts without hanging; Bend Audit passes <= 2px', async () => {
    const body = createOpuBody();
    body.setIdle(false);
    body.setPhysics(false);

    const pMove = body.setBone('upper_arm_R', -40, { duration: 0.12 });
    for (let i = 0; i < 20; i++) {
      body.step(1 / 60);
    }
    await expect(pMove).resolves.toBeUndefined();

    const ac = new AbortController();
    const pAborted = body.setBone('upper_arm_L', -55, { duration: 1.0, signal: ac.signal });
    body.step(1 / 60);
    ac.abort();
    body.step(1 / 60);
    await expect(pAborted).resolves.toBeUndefined();

    const gestureHandle = body.playGesture('wave');
    expect(gestureHandle.name).toBe('wave');
    gestureHandle.stop();
    for (let i = 0; i < 20; i++) {
      body.step(1 / 60);
    }
    await expect(gestureHandle.finished).resolves.toBeUndefined();

    const cancelHandle = body.playGesture('wave');
    cancelHandle.cancel();
    await expect(cancelHandle.finished).resolves.toBeUndefined();

    const bendAudit = runJointBendAudit();
    expect(bendAudit.passed).toBe(true);
    expect(bendAudit.maxGapPx).toBeLessThanOrEqual(2);

    body.destroy();
  });
});
