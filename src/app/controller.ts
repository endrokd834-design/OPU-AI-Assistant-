import { BrainClient } from '../brain/client.ts';
import { BrainMemory } from '../brain/memory.ts';
import { parseAiReplyJson } from '../brain/parser.ts';
import type { OpuBrainResponse, OpuReplySegment } from '../brain/schema.ts';
import { HybridLipSyncEngine } from '../face/lipsync.ts';
import { MAX_FACE_DT_SEC, createFaceRig, type FaceRig } from '../face/rig.ts';
import { WakeLockManager } from '../hologram/wakelock.ts';
import { createOpuBody, type OpuRigController } from '../rig/index.ts';
import type { RigSkeletonInstance } from '../rig/skeleton.ts';
import { CaptionManager, type CaptionState } from '../voice/captions.ts';
import { detectSentenceLang, type OpuLang } from '../voice/langDetect.ts';
import { SpeechInputController, type SttLocale } from '../voice/stt.ts';
import { SpeechSynthesisProvider } from '../voice/tts.ts';
import { OpuStateMachine, type OpuAppState } from './stateMachine.ts';

export interface OpuSnapshot {
  state: OpuAppState;
  micActive: boolean;
  handsFree: boolean;
  muted: boolean;
  audioLevel: number;
  captions: CaptionState;
  statusError: string | null;
  lastUserText: string;
  lastReplyText: string;
  sttLocale: SttLocale;
}

/**
 * Unified top-level OPU orchestrator connecting Body Rig (STEP 2),
 * Face Rig & Hybrid Lip-Sync, Bengali/English TTS & STT, AI Brain, Captions, and WakeLock.
 */
export class OpuController {
  public readonly body: OpuRigController;
  public readonly face: FaceRig;
  public readonly lipSync: HybridLipSyncEngine;
  public readonly captions: CaptionManager;
  public readonly tts: SpeechSynthesisProvider;
  public readonly stt: SpeechInputController;
  public readonly memory: BrainMemory;
  public readonly brain: BrainClient;
  public readonly fsm: OpuStateMachine;
  public readonly wakeLock: WakeLockManager;

  private readonly snapshotListeners = new Set<(snap: OpuSnapshot) => void>();
  private segmentQueue: OpuReplySegment[] = [];
  private streamDone = true;
  private processingQueue = false;
  private playbackGeneration = 0;

  private statusError: string | null = null;
  private audioLevel = 0;
  private micDesiredActive = false;
  private handsFree = false;
  private lastUserText = '';
  private lastReplyText = '';

  // Thinking & idle biological timers
  private thinkingElapsedSec = 0;
  private thinkingGestureTriggered = false;
  private thinkingFillerSpoken = false;
  private idleElapsedSec = 0;
  private nextIdleLifeTriggerSec = 25;
  private sleepyIdleApplied = false;
  private lastTurnLang: OpuLang = 'bn';
  private destroyed = false;

  constructor(seed = 2026) {
    this.body = createOpuBody(seed);
    this.face = createFaceRig(this.body, null, seed);
    this.lipSync = new HybridLipSyncEngine((strength) => {
      this.body.onEmphasis(strength);
    });
    this.captions = new CaptionManager();
    this.tts = new SpeechSynthesisProvider({
      lipSync: this.lipSync,
      captions: this.captions,
    });
    this.memory = new BrainMemory(true);
    this.brain = new BrainClient();
    this.fsm = new OpuStateMachine('sleeping');
    this.wakeLock = new WakeLockManager();

    this.stt = new SpeechInputController({
      onInterim: (interim) => {
        this.captions.setUserInterim(interim);
        this.idleElapsedSec = 0;
      },
      onFinal: (finalText) => {
        this.captions.setUserInterim('');
        this.idleElapsedSec = 0;
        void this.handleUserInput(finalText);
      },
      onError: (friendly, code) => {
        if (code === 'no-speech') return;
        this.statusError = friendly;
        this.emitSnapshot();
      },
      onStateChange: (listening) => {
        this.face.setListening(listening);
        this.body.setListening(listening);
        this.emitSnapshot();
      },
      onAudioLevel: (lvl) => {
        if (Math.abs(lvl - this.audioLevel) > 0.03) {
          this.audioLevel = lvl;
          this.emitSnapshot();
        }
      },
      onBargeInDetected: () => {
        if (this.fsm.getState() === 'speaking' || this.fsm.getState() === 'thinking') {
          void this.interrupt(true);
        }
      },
    });

    this.captions.subscribe(() => this.emitSnapshot());
    this.fsm.subscribe((ev) => {
      const awake = ev.to !== 'sleeping';
      void this.wakeLock.setActive(awake);
      this.body.setThinking(ev.to === 'thinking');
      this.body.setListening(ev.to === 'listening');
      this.face.setListening(ev.to === 'listening');
      if (ev.to === 'idle') {
        this.face.setIdle(true);
        this.body.setIdle(true);
      }
      this.emitSnapshot();
    });
  }

  public attachSkeleton(sk: RigSkeletonInstance | null): void {
    this.body.attachSkeleton(sk);
    this.face.attachSkeleton(sk);
  }

  public getSnapshot(): OpuSnapshot {
    return {
      state: this.fsm.getState(),
      micActive: this.micDesiredActive,
      handsFree: this.handsFree,
      muted: this.tts.isMuted(),
      audioLevel: this.audioLevel,
      captions: this.captions.getState(),
      statusError: this.statusError,
      lastUserText: this.lastUserText,
      lastReplyText: this.lastReplyText,
      sttLocale: this.stt.getLocale(),
    };
  }

  public subscribe(cb: (snap: OpuSnapshot) => void): () => void {
    this.snapshotListeners.add(cb);
    cb(this.getSnapshot());
    return () => {
      this.snapshotListeners.delete(cb);
    };
  }

  private emitSnapshot(): void {
    if (this.destroyed) return;
    const snap = this.getSnapshot();
    for (const cb of this.snapshotListeners) {
      cb(snap);
    }
  }

  public async wakeUp(): Promise<void> {
    await this.tts.unlock();
    await this.wakeLock.setActive(true);
    this.statusError = null;

    if (this.fsm.getState() === 'sleeping') {
      this.fsm.transition('idle', 'user wake tap');
      await this.playSegmentSequence([
        {
          text: 'হাই! আমি অপু। বলো, কেমন আছো আজ?',
          lang: 'bn',
          emotion: 'happy',
          emotionIntensity: 0.85,
          gesture: 'wave',
          gaze: 'user',
          speakSpeed: 1.0,
          emphasisWords: ['হাই', 'অপু'],
        },
      ]);
    }
  }

  public async toggleMic(): Promise<void> {
    await this.tts.unlock();
    this.statusError = null;

    if (this.micDesiredActive) {
      this.micDesiredActive = false;
      this.stt.stop();
      if (this.fsm.getState() === 'listening') {
        this.fsm.transition('idle', 'mic stopped');
      }
      this.emitSnapshot();
      return;
    }

    // Barge-in immediately if OPU is currently speaking or thinking
    if (this.fsm.getState() === 'speaking' || this.fsm.getState() === 'thinking') {
      await this.interrupt(true);
    } else if (this.fsm.getState() === 'sleeping') {
      this.fsm.transition('idle', 'mic wake');
    }

    const ok = await this.stt.start();
    if (ok) {
      this.micDesiredActive = true;
      this.fsm.transition('listening', 'mic started');
    }
    this.emitSnapshot();
  }

  public setMuted(muted: boolean): void {
    this.tts.setMuted(muted);
    this.emitSnapshot();
  }

  public setHandsFree(on: boolean): void {
    this.handsFree = on;
    this.stt.setHandsFree(on);
    this.emitSnapshot();
  }

  public setCaptionsEnabled(on: boolean): void {
    this.captions.setUserEnabled(on);
    this.emitSnapshot();
  }

  public forgetConversation(): void {
    this.memory.clearMemory();
    this.lastUserText = '';
    this.lastReplyText = '';
    this.captions.clearAll();
    this.emitSnapshot();
  }

  /**
   * Cleanly interrupts current speech / thinking stream on tap or voice barge-in.
   */
  public async interrupt(resumeListening = false): Promise<void> {
    this.playbackGeneration++;
    this.segmentQueue = [];
    this.streamDone = true;
    this.brain.abortActive();
    await this.tts.cancel();
    this.body.setTalking(0);
    this.body.onSentenceEnd();
    this.body.stopGesture();

    if (this.fsm.canTransition('interrupted')) {
      this.fsm.transition('interrupted', 'user interrupt');
    }

    if (resumeListening || this.micDesiredActive) {
      this.fsm.transition('listening', 'barge-in listen');
      this.stt.resumeAfterSpeech(120);
    } else {
      this.fsm.transition('idle', 'interrupt settle');
    }
    this.emitSnapshot();
  }

  public async handleUserInput(rawText: string): Promise<void> {
    const clean = rawText.trim();
    if (!clean || this.destroyed) return;

    await this.tts.unlock();
    this.statusError = null;
    this.idleElapsedSec = 0;
    this.sleepyIdleApplied = false;
    this.lastUserText = clean;
    this.lastTurnLang = detectSentenceLang(clean);

    // Stop any previous playback first
    if (this.fsm.getState() === 'speaking' || this.fsm.getState() === 'thinking') {
      await this.interrupt(false);
    } else if (this.fsm.getState() === 'sleeping') {
      this.fsm.transition('idle', 'text input');
    }

    this.stt.pauseForSpeech();
    this.memory.addTurn({ role: 'user', content: clean, lang: this.lastTurnLang });

    this.fsm.transition('thinking', 'querying AI');
    this.thinkingElapsedSec = 0;
    this.thinkingGestureTriggered = false;
    this.thinkingFillerSpoken = false;

    const myGen = ++this.playbackGeneration;
    this.segmentQueue = [];
    this.streamDone = false;

    const fullResp: OpuBrainResponse = await this.brain.sendTurn(
      {
        messages: this.memory.getMessages(),
        memorySummary: this.memory.getSummary(),
      },
      {
        onSegment: (seg) => {
          if (myGen !== this.playbackGeneration || this.destroyed) return;
          this.segmentQueue.push(seg);
          void this.drainSegmentQueue(myGen);
        },
        onError: (msg) => {
          if (myGen !== this.playbackGeneration) return;
          this.statusError = msg;
          this.emitSnapshot();
        },
      }
    );

    if (myGen !== this.playbackGeneration || this.destroyed) return;
    this.streamDone = true;

    const replyCombined = fullResp.segments.map((s) => s.text).join(' ').trim();
    if (replyCombined) {
      this.lastReplyText = replyCombined;
      this.memory.addTurn({
        role: 'assistant',
        content: replyCombined,
        lang: fullResp.segments[0]?.lang ?? this.lastTurnLang,
      });
    }

    await this.drainSegmentQueue(myGen);
  }

  /**
   * Speaks arbitrary segment list directly (used by /dev/speak & wake greeting).
   */
  public async playSegmentSequence(segments: OpuReplySegment[]): Promise<void> {
    if (this.destroyed || segments.length === 0) return;
    const myGen = ++this.playbackGeneration;
    this.segmentQueue = [...segments];
    this.streamDone = true;
    await this.drainSegmentQueue(myGen);
  }

  /**
   * Tests raw AI JSON string directly using parseAiReplyJson & runs synchronized animation.
   */
  public async playRawAiJson(rawJson: string): Promise<OpuBrainResponse> {
    const parsed = parseAiReplyJson(rawJson);
    if (this.fsm.getState() === 'sleeping') {
      this.fsm.transition('idle', 'dev playback');
    }
    await this.playSegmentSequence(parsed.segments);
    return parsed;
  }

  private async drainSegmentQueue(genId: number): Promise<void> {
    if (this.processingQueue) return;
    this.processingQueue = true;

    try {
      while (genId === this.playbackGeneration && !this.destroyed) {
        const nextSeg = this.segmentQueue.shift();
        if (!nextSeg) {
          if (this.streamDone) break;
          await new Promise<void>((r) => window.setTimeout(r, 40));
          continue;
        }
        await this.executeSingleSegment(nextSeg, genId);
      }
    } finally {
      this.processingQueue = false;
      if (genId === this.playbackGeneration && !this.destroyed && this.streamDone && this.segmentQueue.length === 0) {
        this.body.setTalking(0);
        this.body.onSentenceEnd();
        this.face.setIdle(true);
        this.idleElapsedSec = 0;

        if (this.micDesiredActive) {
          this.fsm.transition('listening', 'reply complete');
          this.stt.resumeAfterSpeech(400);
        } else {
          this.fsm.transition('idle', 'reply complete');
        }
        this.emitSnapshot();
      }
    }
  }

  private async executeSingleSegment(seg: OpuReplySegment, genId: number): Promise<void> {
    if (genId !== this.playbackGeneration || this.destroyed) return;

    this.stt.pauseForSpeech();
    this.fsm.transition('speaking', 'segment start');
    this.idleElapsedSec = 0;

    // t = 0: set facial emotion + secondary blend + gaze
    if (seg.secondaryEmotion && seg.secondaryWeight && seg.secondaryWeight > 0.05) {
      this.face.setEmotionMix(
        {
          [seg.emotion]: Math.max(0.25, seg.emotionIntensity),
          [seg.secondaryEmotion]: seg.secondaryWeight,
        },
        { duration: 0.35 }
      );
    } else {
      this.face.setEmotion(seg.emotion, { intensity: seg.emotionIntensity, duration: 0.35 });
    }
    this.face.setGazeMode(seg.gaze);

    // t = 0.1s: trigger synchronized body gesture
    await new Promise<void>((r) => window.setTimeout(r, 100));
    if (genId !== this.playbackGeneration || this.destroyed) return;
    if (seg.gesture && seg.gesture !== 'none') {
      this.body.playGesture(seg.gesture, { intensity: Math.max(0.6, seg.emotionIntensity) });
    }

    // t = 0.25s: start TTS speech + lip-sync + talking body rhythm
    await new Promise<void>((r) => window.setTimeout(r, 150));
    if (genId !== this.playbackGeneration || this.destroyed) return;

    this.body.onSentenceStart();
    this.body.setTalking(Math.max(0.55, seg.emotionIntensity));

    const handle = await this.tts.speak(seg.text, {
      lang: seg.lang,
      emotion: seg.emotion,
      intensity: seg.emotionIntensity,
      speed: seg.speakSpeed ?? 1,
      emphasisWords: seg.emphasisWords,
    });
    await handle.finished;

    if (genId === this.playbackGeneration && !this.destroyed) {
      this.body.setTalking(0.15);
      const pause = seg.pauseAfterMs ?? 120;
      if (pause > 0) {
        await new Promise<void>((r) => window.setTimeout(r, pause));
      }
    }
  }

  /**
   * Single unified per-frame tick (clamped dtSec <= 1/20s).
   * Drives LipSync -> FaceRig -> BodyRig cleanly without per-frame heap allocations.
   */
  public step(rawDtSec: number): void {
    if (this.destroyed) return;
    const dtSec = Math.max(0, Math.min(MAX_FACE_DT_SEC, rawDtSec));
    if (dtSec <= 0) return;

    const state = this.fsm.getState();

    // Biological thinking delays (> 1.2s think pose, > 6s subtle spoken filler)
    if (state === 'thinking') {
      this.thinkingElapsedSec += dtSec;
      if (this.thinkingElapsedSec > 1.2 && !this.thinkingGestureTriggered) {
        this.thinkingGestureTriggered = true;
        this.face.setEmotion('thinking', { intensity: 0.72, duration: 0.35 });
        this.body.playGesture('think_chin', { intensity: 0.75 });
      }
      if (
        this.thinkingElapsedSec > 6.0 &&
        !this.thinkingFillerSpoken &&
        !this.tts.isMuted()
      ) {
        this.thinkingFillerSpoken = true;
        const filler =
          this.lastTurnLang === 'bn' ? 'হুম, একটু ভাবছি...' : 'Hmm, let me think...';
        void this.tts.speak(filler, {
          lang: this.lastTurnLang,
          emotion: 'thinking',
          intensity: 0.65,
          speed: 0.95,
        });
      }
    }

    // Biological idle life timers (25s hair_tuck/stretch, 90s sleepy lite)
    if (state === 'idle') {
      this.idleElapsedSec += dtSec;
      if (this.idleElapsedSec >= this.nextIdleLifeTriggerSec) {
        this.nextIdleLifeTriggerSec += 28;
        this.body.playGesture(Math.sin(this.idleElapsedSec) >= 0 ? 'hair_tuck' : 'stretch', {
          intensity: 0.65,
        });
      }
      if (this.idleElapsedSec >= 90 && !this.sleepyIdleApplied) {
        this.sleepyIdleApplied = true;
        this.face.setEmotion('sleepy', { intensity: 0.45, duration: 1.2 });
      }
    } else {
      this.idleElapsedSec = 0;
      this.nextIdleLifeTriggerSec = 25;
      if (this.sleepyIdleApplied && state !== 'sleeping') {
        this.sleepyIdleApplied = false;
      }
    }

    const lipSample = this.lipSync.step(dtSec);
    this.face.setSpeakingStats(
      lipSample.speechWeight,
      lipSample.emphasisStrength,
      lipSample.mouth
    );
    this.face.step(dtSec);
    this.body.step(dtSec);
  }

  public destroy(): void {
    this.destroyed = true;
    this.playbackGeneration++;
    this.brain.abortActive();
    void this.tts.cancel();
    this.stt.destroy();
    this.wakeLock.destroy();
    this.face.destroy();
    this.body.destroy();
    this.snapshotListeners.clear();
  }
}
