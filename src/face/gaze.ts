import { createSeededRng } from '../motion/idle.ts';
import type { GazeMode } from './params.ts';

export interface GazeOutput {
  x: number;
  y: number;
}

export class GazeController {
  private readonly rng: () => number;
  private mode: GazeMode = 'user';
  private overrideTarget: { x: number; y: number } | null = null;
  private saccadeTimer = 1.6;
  private saccadeX = 0;
  private saccadeY = 0;
  private currentX = 0;
  private currentY = 0;

  public readonly output: GazeOutput = { x: 0, y: 0 };

  constructor(seed = 2026) {
    this.rng = createSeededRng(seed + 557);
  }

  public setMode(mode: GazeMode): void {
    this.mode = mode;
  }

  public setLookOverride(x: number, y: number): void {
    this.overrideTarget = {
      x: Math.max(-1, Math.min(1, x)),
      y: Math.max(-1, Math.min(1, y)),
    };
  }

  public clearLookOverride(): void {
    this.overrideTarget = null;
  }

  public step(dtSec: number, isListening: boolean): void {
    if (dtSec <= 0) return;

    this.saccadeTimer -= dtSec;
    if (this.saccadeTimer <= 0) {
      this.saccadeTimer = 0.8 + this.rng() * 2.7; // 0.8-3.5 s
      const amp = isListening ? 0.045 : 0.06 + this.rng() * 0.1; // ~1-4 deg equivalent
      if (this.rng() < 0.6) {
        // 60% back near center/user focus
        this.saccadeX = (this.rng() - 0.5) * amp * 0.45;
        this.saccadeY = (this.rng() - 0.5) * amp * 0.45;
      } else {
        const theta = this.rng() * Math.PI * 2;
        this.saccadeX = Math.cos(theta) * amp;
        this.saccadeY = Math.sin(theta) * amp * 0.7;
      }
    }

    let baseX = 0;
    let baseY = 0;
    if (this.overrideTarget) {
      baseX = this.overrideTarget.x;
      baseY = this.overrideTarget.y;
    } else if (this.mode === 'thinking') {
      baseX = -0.5;
      baseY = 0.42;
    } else if (this.mode === 'away') {
      baseX = 0.48;
      baseY = 0.08;
    } else if (this.mode === 'down') {
      baseX = 0.2;
      baseY = -0.35;
    } else if (this.mode === 'up') {
      baseX = 0;
      baseY = 0.42;
    }

    const tx = Math.max(-1, Math.min(1, baseX + this.saccadeX));
    const ty = Math.max(-1, Math.min(1, baseY + this.saccadeY));

    // Smooth pursuit
    const alpha = Math.min(1, dtSec * 14);
    this.currentX += (tx - this.currentX) * alpha;
    this.currentY += (ty - this.currentY) * alpha;
    this.output.x = this.currentX;
    this.output.y = this.currentY;
  }
}
