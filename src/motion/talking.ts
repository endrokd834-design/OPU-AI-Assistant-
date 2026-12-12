import type { BoneName, GestureName } from '../types/rig';

type BeatPattern =
  | 'head_nod'
  | 'head_tilt'
  | 'shoulder_lift'
  | 'hand_beat_R'
  | 'hand_beat_L'
  | 'torso_lean';

const ALL_PATTERNS: BeatPattern[] = [
  'head_nod',
  'head_tilt',
  'shoulder_lift',
  'hand_beat_R',
  'hand_beat_L',
  'torso_lean',
];

export interface TalkingStepResult {
  weight: number;
  angles: Partial<Record<BoneName, number>>;
  pitchBias: number;
  yawBias: number;
  requestedExplainGesture: boolean;
  requestedListenNod: boolean;
  requestedThinkingGlance: boolean;
}

export class TalkingController {
  private intensity = 0;
  private targetIntensity = 0;
  private isListening = false;
  private isThinking = false;

  private beatTimer = 0.4;
  private explainTimer = 5.5;
  private listenNodTimer = 2.4;
  private elapsedSec = 0;
  private activeBeat: BeatPattern | null = null;
  private activeBeatTime = 0;
  private activeBeatDur = 0.45;
  private activeBeatSign = 1;
  private emphasisBoost = 0;

  private readonly lastUsedAt = new Map<BeatPattern, number>();

  public readonly output: TalkingStepResult = {
    weight: 0,
    angles: {},
    pitchBias: 0,
    yawBias: 0,
    requestedExplainGesture: false,
    requestedListenNod: false,
    requestedThinkingGlance: false,
  };

  public setTalking(intensity: number): void {
    this.targetIntensity = Math.max(0, Math.min(1, intensity));
  }

  public getIntensity(): number {
    return this.targetIntensity;
  }

  public setListening(on: boolean): void {
    this.isListening = on;
  }

  public setThinking(on: boolean): void {
    this.isThinking = on;
    if (on) {
      this.output.requestedThinkingGlance = true;
    }
  }

  public onSentenceStart(): void {
    this.beatTimer = 0.12;
  }

  public onSentenceEnd(): void {
    this.activeBeat = null;
    this.emphasisBoost = 0;
  }

  public onEmphasis(strength: number): void {
    this.emphasisBoost = Math.max(this.emphasisBoost, Math.min(1.5, strength));
    this.beatTimer = 0.02;
  }

  public step(dtSec: number, rng: () => number): TalkingStepResult {
    this.elapsedSec += dtSec;
    this.output.requestedExplainGesture = false;
    this.output.requestedListenNod = false;
    this.output.requestedThinkingGlance = false;

    // Fade out cleanly in 0.4s when setTalking(0)
    const fadeStep = dtSec / 0.4;
    if (Math.abs(this.targetIntensity - this.intensity) <= fadeStep) {
      this.intensity = this.targetIntensity;
    } else {
      this.intensity += Math.sign(this.targetIntensity - this.intensity) * fadeStep;
    }

    this.emphasisBoost = Math.max(0, this.emphasisBoost - dtSec * 1.4);
    const amp = this.intensity * (1 + this.emphasisBoost * 0.45);
    this.output.weight = this.intensity;

    const a = this.output.angles;
    a.spine = 0;
    a.chest = 0;
    a.neck = 0;
    a.head = 0;
    a.clavicle_L = 0;
    a.clavicle_R = 0;
    a.upper_arm_L = 0;
    a.upper_arm_R = 0;
    a.lower_arm_L = 0;
    a.lower_arm_R = 0;
    a.hand_L = 0;
    a.hand_R = 0;
    this.output.pitchBias = 0;
    this.output.yawBias = 0;

    if (this.intensity > 0.02) {
      // Beat scheduling every 0.35-0.9s without repeating same pattern within 8s
      this.beatTimer -= dtSec;
      if (this.beatTimer <= 0) {
        this.beatTimer = 0.35 + rng() * 0.55;
        const available = ALL_PATTERNS.filter((p) => {
          const prev = this.lastUsedAt.get(p);
          return prev === undefined || this.elapsedSec - prev >= 8.0;
        });
        const pool = available.length > 0 ? available : ALL_PATTERNS;
        const chosen = pool[Math.floor(rng() * pool.length)] ?? 'head_nod';
        this.lastUsedAt.set(chosen, this.elapsedSec);
        this.activeBeat = chosen;
        this.activeBeatTime = 0;
        this.activeBeatDur = 0.38 + rng() * 0.25;
        this.activeBeatSign = rng() > 0.5 ? 1 : -1;
      }

      if (this.activeBeat) {
        this.activeBeatTime += dtSec;
        const u = Math.min(1, this.activeBeatTime / this.activeBeatDur);
        const env = Math.sin(u * Math.PI);

        switch (this.activeBeat) {
          case 'head_nod':
            this.output.pitchBias = (0.18 + 0.14 * env) * amp;
            a.neck = 3.5 * env * amp;
            break;
          case 'head_tilt':
            a.head = 5.0 * this.activeBeatSign * env * amp;
            break;
          case 'shoulder_lift':
            a.clavicle_L = 3.2 * env * amp;
            a.clavicle_R = 3.2 * env * amp;
            break;
          case 'hand_beat_R':
            // Waist-height conversational dead zone
            a.upper_arm_R = -16 * amp;
            a.lower_arm_R = (38 + 8 * env * this.activeBeatSign) * amp;
            a.hand_R = 12 * env * this.activeBeatSign * amp;
            break;
          case 'hand_beat_L':
            a.upper_arm_L = -16 * amp;
            a.lower_arm_L = (38 + 8 * env * this.activeBeatSign) * amp;
            a.hand_L = 12 * env * this.activeBeatSign * amp;
            break;
          case 'torso_lean':
            a.spine = 4.5 * env * amp;
            a.chest = 2.5 * env * amp;
            break;
        }

        if (u >= 1) {
          this.activeBeat = null;
        }
      }

      // Keep hands poised gently near waist height during speech
      a.upper_arm_L = (a.upper_arm_L ?? 0) || -10 * this.intensity;
      a.lower_arm_L = (a.lower_arm_L ?? 0) || 28 * this.intensity;
      a.upper_arm_R = (a.upper_arm_R ?? 0) || -10 * this.intensity;
      a.lower_arm_R = (a.lower_arm_R ?? 0) || 28 * this.intensity;

      // Occasional palm-open explain gesture every 4-8s
      this.explainTimer -= dtSec;
      if (this.explainTimer <= 0) {
        this.explainTimer = 4 + rng() * 4;
        this.output.requestedExplainGesture = true;
      }
    } else if (this.isListening) {
      this.listenNodTimer -= dtSec;
      if (this.listenNodTimer <= 0) {
        this.listenNodTimer = 2 + rng() * 1;
        this.output.requestedListenNod = true;
      }
    }

    if (this.isThinking) {
      this.output.yawBias = -0.35;
      this.output.pitchBias = -0.28;
    }

    return this.output;
  }
}

export const TALKING_GESTURE_TRIGGERS: {
  explain: GestureName;
  listenNod: GestureName;
  thinkGlance: GestureName;
} = {
  explain: 'explain_open_palm',
  listenNod: 'listen_nod',
  thinkGlance: 'glance_away_thinking',
};
