import { Graphics } from 'pixi.js';
import type { EmotionName } from '../face/params.ts';

interface ParticleSlot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: number;
  isHeart: boolean;
}

const MAX_POOL = 120;
const HOLO_COLORS = [0x00f0ff, 0x2d6bff, 0x9b5cff, 0x70f8ff, 0xff6bd6];

/**
 * Pooled additive hologram sparkles & optional mini-hearts on 'love' emotion (0 per-frame heap allocations).
 */
export class HologramParticleSystem {
  public readonly graphics = new Graphics();
  private readonly slots: ParticleSlot[] = [];
  private activeCount = 90;
  private width = 1000;
  private height = 1200;
  private seed = 9187;

  constructor() {
    this.graphics.label = 'hologram_sparkles';
    this.graphics.blendMode = 'add';
    this.graphics.eventMode = 'none';
    for (let i = 0; i < MAX_POOL; i++) {
      const slot: ParticleSlot = {
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 2,
        alpha: 0.5,
        life: 0,
        maxLife: 4,
        color: HOLO_COLORS[i % HOLO_COLORS.length],
        isHeart: false,
      };
      this.respawn(slot, true, false);
      this.slots.push(slot);
    }
  }

  private nextRand(): number {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  public setBounds(width: number, height: number): void {
    this.width = Math.max(300, width);
    this.height = Math.max(400, height);
  }

  public setTargetCount(count: number): void {
    this.activeCount = Math.max(0, Math.min(MAX_POOL, Math.round(count)));
  }

  private respawn(s: ParticleSlot, initial: boolean, loveMode: boolean): void {
    const spreadX = this.width * 0.44;
    s.x = (this.nextRand() - 0.5) * 2 * spreadX;
    s.y = initial
      ? -this.nextRand() * this.height * 0.85
      : -40 - this.nextRand() * this.height * 0.2;
    s.vx = (this.nextRand() - 0.5) * 18;
    s.vy = -(22 + this.nextRand() * 44);
    s.size = 1.6 + this.nextRand() * 3.1;
    s.maxLife = 2.6 + this.nextRand() * 3.8;
    s.life = initial ? this.nextRand() * s.maxLife : 0;
    s.isHeart = loveMode && this.nextRand() < 0.42;
    s.color = s.isHeart
      ? this.nextRand() < 0.65
        ? 0xff5ec4
        : 0x00f0ff
      : HOLO_COLORS[Math.floor(this.nextRand() * HOLO_COLORS.length)];
    s.alpha = 0.25 + this.nextRand() * 0.55;
  }

  public step(dtSec: number, emotion: EmotionName, energyBoost = 0): void {
    if (dtSec <= 0) return;
    const loveMode = emotion === 'love' || emotion === 'shy';
    const speedScale = 1 + energyBoost * 0.45;
    const g = this.graphics;
    g.clear();

    for (let i = 0; i < this.activeCount; i++) {
      const s = this.slots[i];
      s.life += dtSec;
      if (s.life >= s.maxLife || s.y < -this.height * 0.95) {
        this.respawn(s, false, loveMode);
      }

      s.x += (s.vx + Math.sin(s.life * 2.1 + i) * 7) * dtSec * speedScale;
      s.y += s.vy * dtSec * speedScale;

      const t = s.life / s.maxLife;
      const env = t < 0.2 ? t / 0.2 : t > 0.75 ? (1 - t) / 0.25 : 1;
      const a = Math.max(0, Math.min(1, s.alpha * env));
      if (a <= 0.02) continue;

      if (s.isHeart) {
        const hs = s.size * 2.2;
        g.circle(s.x - hs * 0.35, s.y - hs * 0.2, hs * 0.42)
          .circle(s.x + hs * 0.35, s.y - hs * 0.2, hs * 0.42)
          .moveTo(s.x - hs * 0.76, s.y - hs * 0.05)
          .lineTo(s.x, s.y + hs * 0.85)
          .lineTo(s.x + hs * 0.76, s.y - hs * 0.05)
          .closePath()
          .fill({ color: s.color, alpha: a * 0.85 });
      } else {
        g.circle(s.x, s.y, s.size).fill({ color: s.color, alpha: a });
      }
    }
  }

  public destroy(): void {
    this.graphics.destroy();
  }
}
