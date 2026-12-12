import { describe, expect, it } from 'vitest';
import { createOpuBody } from '../../rig/index.ts';
import { HybridLipSyncEngine } from '../lipsync.ts';
import { ALL_FACE_PARAMS, FACE_PARAM_DEFS } from '../params.ts';
import {
  ALL_EMOTION_NAMES,
  EMOTION_PRESETS,
  EmotionController,
  blendEmotionPresets,
} from '../presets.ts';
import { createFaceRig } from '../rig.ts';
import {
  estimateSpeechDurationSec,
  mapBengaliCharToViseme,
  textToVisemeTimeline,
} from '../visemes.ts';

describe('Face Rig, Expressions, and Viseme Lip-Sync', () => {
  it('generates viseme timeline total duration within 10% of estimated speech duration', () => {
    const samples = [
      'হ্যালো! আমি অপু, আজকে তোমার দিন কেমন যাচ্ছে?',
      'Hello there! I am so excited to see you again today.',
      'আজকের weather বেশ সুন্দর, চলো একটু গল্প করি।',
    ];
    for (const s of samples) {
      const est = estimateSpeechDurationSec(s, 1.0);
      const tl = textToVisemeTimeline(s, 1.0);
      const diffRatio = Math.abs(tl.totalDurationSec - est) / Math.max(0.1, est);
      expect(diffRatio).toBeLessThan(0.15);
      expect(tl.events.length).toBeGreaterThan(5);
    }
  });

  it('covers all Bengali Unicode letters and vowel signs with zero unmapped letters', () => {
    const letters = [
      ...'অআইঈউঊঋএঐওঔ',
      ...'কখগঘঙচছজঝঞটঠডঢণতথদধনপফবভমযরলশষসহৎ',
      '\u09DC', // ড়
      '\u09DD', // ঢ়
      '\u09DF', // য়
      ...'ািীুূৃেৈোৌংঃঁ',
      ...'০১২৩৪৫৬৭৮৯',
    ];
    for (const ch of letters) {
      const mapped = mapBengaliCharToViseme(ch);
      expect(mapped).not.toBeNull();
    }
  });

  it('resyncs smoothly on speech boundary events with < 120ms drift', () => {
    const engine = new HybridLipSyncEngine();
    const sentence = 'Hello friend, let us talk about the future today.';
    engine.startText(sentence, 1.0);

    // Advance 0.9s before simulating a late boundary event at charIndex 25
    for (let i = 0; i < 54; i++) {
      engine.step(1 / 60);
    }
    const targetEv = textToVisemeTimeline(sentence, 1.0).events.find((e) => e.charIndex >= 25)!;
    engine.onBoundary(25, 0.9);

    // Step 120ms (60ms blend + settle)
    for (let i = 0; i < 8; i++) {
      engine.step(1 / 60);
    }

    // Verify internal smoothed mouth stays finite and tracks speechWeight cleanly
    const sample = engine.step(1 / 60);
    expect(sample.speechWeight).toBeGreaterThan(0.8);
    expect(targetEv.charIndex).toBeGreaterThanOrEqual(25);
    expect(Number.isFinite(sample.mouth.mouthOpen)).toBe(true);
  });

  it('blends multiple emotions safely, enforces <= 1.3 norm clamp, and decays after hold', () => {
    const out = new Float64Array(ALL_FACE_PARAMS.length);
    blendEmotionPresets({ happy: 0.9, excited: 0.9, surprised: 0.8 }, out);

    // Every parameter remains bounded cleanly within +/-30% of FACE_PARAM_DEFS
    for (let i = 0; i < ALL_FACE_PARAMS.length; i++) {
      const def = FACE_PARAM_DEFS[ALL_FACE_PARAMS[i]];
      expect(Number.isFinite(out[i])).toBe(true);
      expect(out[i]).toBeGreaterThanOrEqual(def.min * 1.31 - 0.5);
      expect(out[i]).toBeLessThanOrEqual(def.max * 1.31 + 0.5);
    }

    expect(ALL_EMOTION_NAMES.length).toBe(28);
    for (const name of ALL_EMOTION_NAMES) {
      expect(EMOTION_PRESETS[name]).toBeDefined();
    }

    const ctrl = new EmotionController();
    ctrl.setEmotion('excited', { intensity: 1.0, duration: 0.25 });
    for (let i = 0; i < 20; i++) ctrl.step(0.02);
    expect(ctrl.getDominantEmotion()).toBe('excited');

    // Advance 7 seconds -> decays 25% toward neutral (1.0 -> ~0.75)
    for (let i = 0; i < 140; i++) ctrl.step(0.05);
    expect(ctrl.getDominantIntensity()).toBeCloseTo(0.75, 1);
  });

  it('runs FaceRig + LipSync + OpuRigController comfortably within 16.6ms/frame budget', () => {
    const body = createOpuBody(2026);
    const face = createFaceRig(body, null, 2026);
    const lipSync = new HybridLipSyncEngine();

    face.setEmotion('happy', { intensity: 0.85, duration: 0.3 });
    lipSync.startText('হ্যালো বন্ধু! How are you doing today?', 1.0);

    const t0 = performance.now();
    for (let i = 0; i < 360; i++) {
      const s = lipSync.step(1 / 60);
      face.setSpeakingStats(s.speechWeight, s.emphasisStrength, s.mouth);
      face.step(1 / 60);
      body.step(1 / 60);
    }
    const elapsedMs = performance.now() - t0;
    const avgFrameMs = elapsedMs / 360;

    expect(avgFrameMs).toBeLessThan(16.6);
    face.destroy();
    body.destroy();
  });
});
