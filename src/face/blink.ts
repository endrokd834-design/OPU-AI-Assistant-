import { createSeededRng } from '../motion/idle.ts';

export type SpecialEyeAction = 'wink_L' | 'wink_R' | 'eyeRoll' | 'quick_glance' | 'tear_up';

export interface BlinkOutput {
  /** Multiplier 0..1 applied directly to left lidOpen */
  lidScaleL: number;
  /** Multiplier 0..1 applied directly to right lidOpen */
  lidScaleR: number;
  /** Additive gaze X offset from eyeRoll or quick_glance */
  lookOffsetX: number;
  /** Additive gaze Y offset from eyeRoll or quick_glance */
  lookOffsetY: number;
  /** Tear-up lower lid raise & shine intensity 0..1 */
  tearShine: number;
  /** True on the exact frame a normal blink reaches peak closure (for body dip hook) */
  justBlinked: boolean;
}

const CLOSE_SEC = 0.06;
const HOLD_SEC = 0.02;
const OPEN_SEC = 0.06;
const TOTAL_BLINK_SEC = CLOSE_SEC + HOLD_SEC + OPEN_SEC; // 140 ms

export class BlinkController {
  private readonly rng: () => number;
  private nextBlinkTimer = 2.8;
  private blinkElapsed = -1;
  private blinkDurationScale = 1;
  private doubleBlinkQueued = false;
  private blinkHookFired = false;

  // Special eye action timers
  private activeWink: { side: 'L' | 'R'; elapsed: number; duration: number } | null = null;
  private eyeRollElapsed = -1;
  private quickGlanceElapsed = -1;
  private quickGlanceDir = 1;
  private tearActive = false;
  private tearIntensity = 0;

  public readonly output: BlinkOutput = {
    lidScaleL: 1,
    lidScaleR: 1,
    lookOffsetX: 0,
    lookOffsetY: 0,
    tearShine: 0,
    justBlinked: false,
  };

  constructor(seed = 2026) {
    this.rng = createSeededRng(seed + 887);
    this.nextBlinkTimer = 2.2 + this.rng() * 3.8;
  }

  public triggerBlink(): void {
    if (this.blinkElapsed < 0) {
      this.blinkElapsed = 0;
      this.blinkHookFired = false;
      this.doubleBlinkQueued = this.rng() < 0.15;
    }
  }

  public triggerSpecial(action: SpecialEyeAction): void {
    if (action === 'wink_L') {
      this.activeWink = { side: 'L', elapsed: 0, duration: 0.35 };
    } else if (action === 'wink_R') {
      this.activeWink = { side: 'R', elapsed: 0, duration: 0.35 };
    } else if (action === 'eyeRoll') {
      this.eyeRollElapsed = 0;
    } else if (action === 'quick_glance') {
      this.quickGlanceElapsed = 0;
      this.quickGlanceDir = this.rng() < 0.5 ? -1 : 1;
    } else if (action === 'tear_up') {
      this.tearActive = true;
    }
  }

  public setTearActive(on: boolean): void {
    this.tearActive = on;
  }

  public step(
    dtSec: number,
    targetLidL: number,
    targetLidR: number,
    paceScale = 1
  ): void {
    if (dtSec <= 0) return;

    const out = this.output;
    out.lidScaleL = 1;
    out.lidScaleR = 1;
    out.lookOffsetX = 0;
    out.lookOffsetY = 0;
    out.justBlinked = false;

    const suppressed = targetLidL < 0.25 && targetLidR < 0.25;
    this.blinkDurationScale = 1 / Math.max(0.65, Math.min(1.5, paceScale));

    // Automatic blink scheduling
    if (!suppressed && this.blinkElapsed < 0 && !this.activeWink) {
      this.nextBlinkTimer -= dtSec;
      if (this.nextBlinkTimer <= 0) {
        this.triggerBlink();
        this.nextBlinkTimer = 2.2 + this.rng() * 3.8;
      }
    }

    // Active normal blink progression (140 ms default: 60 close / 20 hold / 60 open)
    if (this.blinkElapsed >= 0) {
      this.blinkElapsed += dtSec / this.blinkDurationScale;
      const t = this.blinkElapsed;

      if (t >= TOTAL_BLINK_SEC) {
        this.blinkElapsed = -1;
        if (this.doubleBlinkQueued && !suppressed) {
          this.doubleBlinkQueued = false;
          this.blinkElapsed = 0;
          this.blinkHookFired = false;
        }
      } else {
        let openness = 1;
        if (t < CLOSE_SEC) {
          const u = t / CLOSE_SEC;
          openness = 1 - u * u;
        } else if (t < CLOSE_SEC + HOLD_SEC) {
          openness = 0.04;
          if (!this.blinkHookFired) {
            this.blinkHookFired = true;
            out.justBlinked = true;
          }
        } else {
          const u = (t - CLOSE_SEC - HOLD_SEC) / OPEN_SEC;
          openness = u * (2 - u);
        }
        out.lidScaleL *= openness;
        out.lidScaleR *= openness;
      }
    }

    // Wink L / R (0.35 s)
    if (this.activeWink) {
      this.activeWink.elapsed += dtSec;
      if (this.activeWink.elapsed >= this.activeWink.duration) {
        this.activeWink = null;
      } else {
        const u = this.activeWink.elapsed / this.activeWink.duration;
        const closeAmt = Math.sin(Math.PI * u);
        const lidOpen = 1 - closeAmt * 0.94;
        if (this.activeWink.side === 'L') {
          out.lidScaleL = Math.min(out.lidScaleL, lidOpen);
        } else {
          out.lidScaleR = Math.min(out.lidScaleR, lidOpen);
        }
      }
    }

    // Eye roll (full circle in 0.8 s)
    if (this.eyeRollElapsed >= 0) {
      this.eyeRollElapsed += dtSec;
      if (this.eyeRollElapsed >= 0.8) {
        this.eyeRollElapsed = -1;
      } else {
        const u = this.eyeRollElapsed / 0.8;
        const env = Math.sin(Math.PI * u);
        const theta = Math.PI * 0.5 + u * Math.PI * 2;
        out.lookOffsetX += Math.cos(theta) * 0.65 * env;
        out.lookOffsetY += Math.sin(theta) * 0.65 * env;
      }
    }

    // Quick glance (aside & back in 0.5 s)
    if (this.quickGlanceElapsed >= 0) {
      this.quickGlanceElapsed += dtSec;
      if (this.quickGlanceElapsed >= 0.5) {
        this.quickGlanceElapsed = -1;
      } else {
        const u = this.quickGlanceElapsed / 0.5;
        const env = Math.sin(Math.PI * u);
        out.lookOffsetX += this.quickGlanceDir * 0.72 * env;
        out.lookOffsetY -= 0.1 * env;
      }
    }

    // Tear shine smooth envelope
    const tearTarget = this.tearActive ? 1 : 0;
    this.tearIntensity += (tearTarget - this.tearIntensity) * Math.min(1, dtSec * 4);
    out.tearShine = this.tearIntensity;
  }
}
