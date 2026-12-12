import { BlurFilter, ColorMatrixFilter, Container, Graphics } from 'pixi.js';
import type { EmotionName } from '../face/params.ts';
import { HologramParticleSystem } from './particles.ts';
import { QualityMonitor, type QualityTier } from './quality.ts';

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Full holographic presentation layer around OPU:
 * - Subtle translucency (0.92 alpha) + cyan/violet rim glow halo
 * - Volumetric light projector beam behind character
 * - Ground circular hologram emitter ring reacting to hoverOffset.y & speaking
 * - 8% opacity scrolling scanlines + 1.5% organic brightness flicker
 * - Rare (20-40s) 80ms holographic slice/chromatic glitch
 * - Subtle emotion hue tint (<= 10% tint on love/sad/angry)
 * - Auto-adaptive quality tiers (high/medium/low)
 */
export class HologramEffectsLayer {
  public readonly backContainer = new Container();
  public readonly frontContainer = new Container();
  public readonly quality = new QualityMonitor();
  public readonly particles = new HologramParticleSystem();

  private readonly coneGfx = new Graphics();
  private readonly floorRingGfx = new Graphics();
  private readonly scanlineGfx = new Graphics();
  private readonly glitchGfx = new Graphics();
  private readonly rimAuraFilter = new BlurFilter({ strength: 3, quality: 1 });
  private readonly tintFilter = new ColorMatrixFilter();

  private characterContainer: Container | null = null;
  private scanOffsetPx = 0;
  private elapsedSec = 0;
  private nextGlitchSec = 26;
  private glitchActiveSec = -1;
  private brightness = 1.0;
  private tintMix = 0;
  private viewportW = 900;
  private viewportH = 1200;
  private lastScanlineH = 0;
  private lastScanlineW = 0;

  constructor() {
    this.backContainer.label = 'hologram_back_fx';
    this.frontContainer.label = 'hologram_front_fx';
    this.backContainer.eventMode = 'none';
    this.frontContainer.eventMode = 'none';

    this.coneGfx.blendMode = 'add';
    this.floorRingGfx.blendMode = 'add';
    this.scanlineGfx.blendMode = 'add';
    this.glitchGfx.blendMode = 'add';

    this.backContainer.addChild(this.coneGfx, this.floorRingGfx, this.particles.graphics);
    this.frontContainer.addChild(this.scanlineGfx, this.glitchGfx);
  }

  public attachCharacterContainer(container: Container | null): void {
    this.characterContainer = container;
    if (container) {
      container.alpha = 0.92;
      this.syncFilters();
    }
  }

  public setBrightness(b: number): void {
    this.brightness = Math.max(0.65, Math.min(1.25, b));
  }

  public setQualityOverride(mode: 'auto' | QualityTier): void {
    this.quality.setOverride(mode);
    this.syncFilters();
  }

  public setViewport(width: number, height: number): void {
    this.viewportW = Math.max(320, width);
    this.viewportH = Math.max(400, height);
    this.particles.setBounds(this.viewportW, this.viewportH);
  }

  private syncFilters(): void {
    if (!this.characterContainer) return;
    const preset = this.quality.getPreset();
    if (preset.bloomHalo) {
      this.rimAuraFilter.enabled = true;
      this.characterContainer.filters = [this.tintFilter];
    } else {
      this.characterContainer.filters = [this.tintFilter];
    }
  }

  private updateScanlines(w: number, h: number, enabled: boolean): void {
    this.scanlineGfx.visible = enabled;
    if (!enabled) return;

    const halfW = w * 0.65;
    if (Math.abs(this.lastScanlineH - h) > 20 || Math.abs(this.lastScanlineW - w) > 20) {
      this.lastScanlineH = h;
      this.lastScanlineW = w;
      this.scanlineGfx.clear();
      const top = -h * 1.15;
      for (let y = top; y < 80; y += 6) {
        this.scanlineGfx
          .rect(-halfW, y, halfW * 2, 2)
          .fill({ color: 0x00f0ff, alpha: 0.08 });
      }
    }
    this.scanlineGfx.position.y = this.scanOffsetPx;
  }

  public step(
    dtSec: number,
    options: {
      emotion: EmotionName;
      hoverOffsetY: number;
      speechWeight: number;
      listening: boolean;
    }
  ): void {
    if (dtSec <= 0) return;
    this.elapsedSec += dtSec;

    const tier = this.quality.recordFrame(dtSec);
    const preset = this.quality.getPreset();
    this.particles.setTargetCount(preset.particleCount);

    // 1. Subtle 1-2% organic brightness flicker + 0.92 hologram translucency
    const flicker =
      0.985 +
      0.015 * Math.sin(this.elapsedSec * 7.3) * Math.cos(this.elapsedSec * 19.1);
    if (this.characterContainer) {
      this.characterContainer.alpha = Math.min(1, 0.92 * flicker * this.brightness);
    }

    // 2. Subtle <= 10% emotion hue tint
    this.tintFilter.reset();
    let targetTint = 0;
    let rShift = 1;
    let gShift = 1;
    let bShift = 1;
    if (options.emotion === 'love' || options.emotion === 'shy') {
      targetTint = 0.09;
      rShift = 1.09;
      gShift = 0.96;
      bShift = 1.04;
    } else if (options.emotion === 'sad' || options.emotion === 'crying_soft') {
      targetTint = 0.09;
      rShift = 0.91;
      gShift = 0.98;
      bShift = 1.1;
    } else if (options.emotion === 'angry' || options.emotion === 'annoyed') {
      targetTint = 0.09;
      rShift = 1.1;
      gShift = 0.93;
      bShift = 1.03;
    }
    this.tintMix = lerp(this.tintMix, targetTint, Math.min(1, dtSec * 4));
    const scaleM = 1 - this.tintMix;
    const mat = this.tintFilter.matrix;
    mat[0] = (scaleM + this.tintMix * rShift) * flicker;
    mat[6] = (scaleM + this.tintMix * gShift) * flicker;
    mat[12] = (scaleM + this.tintMix * bShift) * flicker;

    // 3. Faint volumetric projector cone + dynamic floor ring
    const hoverScale = 1 - options.hoverOffsetY * 0.0025;
    const pulse = 1 + options.speechWeight * 0.08 + (options.listening ? 0.05 : 0);
    const ringRadiusX = 300 * hoverScale * pulse;
    const ringRadiusY = 58 * hoverScale * pulse;

    this.coneGfx.visible = preset.volumetricCone;
    if (preset.volumetricCone) {
      this.coneGfx.clear();
      this.coneGfx
        .moveTo(-ringRadiusX * 0.88, 12)
        .lineTo(-ringRadiusX * 1.48, -2100)
        .lineTo(ringRadiusX * 1.48, -2100)
        .lineTo(ringRadiusX * 0.88, 12)
        .closePath()
        .fill({ color: 0x00d9ff, alpha: 0.045 * flicker });
      this.coneGfx
        .moveTo(-ringRadiusX * 0.5, 12)
        .lineTo(-ringRadiusX * 0.9, -2000)
        .lineTo(ringRadiusX * 0.9, -2000)
        .lineTo(ringRadiusX * 0.5, 12)
        .closePath()
        .fill({ color: 0x9b5cff, alpha: 0.03 * flicker });
    }

    this.floorRingGfx.clear();
    const outerAlpha = (0.34 + options.speechWeight * 0.24) * flicker;
    this.floorRingGfx
      .ellipse(0, 18, ringRadiusX, ringRadiusY)
      .stroke({ color: 0x00f0ff, width: 4, alpha: outerAlpha })
      .ellipse(0, 18, ringRadiusX * 0.78, ringRadiusY * 0.78)
      .stroke({ color: 0x9b5cff, width: 2.5, alpha: outerAlpha * 0.85 })
      .ellipse(0, 18, ringRadiusX * 0.48, ringRadiusY * 0.48)
      .fill({ color: 0x00f0ff, alpha: 0.08 + options.speechWeight * 0.06 });

    // 4. Scrolling scanlines
    this.scanOffsetPx = (this.scanOffsetPx + dtSec * 36) % 6;
    this.updateScanlines(this.viewportW, Math.max(2400, this.viewportH), preset.scanlines);

    // 5. Particles
    this.particles.step(
      dtSec,
      options.emotion,
      options.speechWeight + (options.listening ? 0.35 : 0)
    );

    // 6. Rare subtle 80ms digital glitch (only high tier)
    this.glitchGfx.clear();
    if (preset.chromaticGlitch && tier === 'high') {
      if (this.glitchActiveSec >= 0) {
        this.glitchActiveSec += dtSec;
        if (this.glitchActiveSec >= 0.08) {
          this.glitchActiveSec = -1;
          this.nextGlitchSec = 20 + ((this.elapsedSec * 17.3) % 20);
          if (this.characterContainer) {
            this.characterContainer.position.x = 0;
          }
        } else {
          const bandY = -420 - ((this.glitchActiveSec * 7000) % 1300);
          const jitterX = Math.sin(this.glitchActiveSec * 220) * 6;
          this.glitchGfx
            .rect(-340 + jitterX, bandY, 680, 14)
            .fill({ color: 0x00f0ff, alpha: 0.16 })
            .rect(-340 - jitterX, bandY + 18, 680, 7)
            .fill({ color: 0xff2fb9, alpha: 0.14 });
        }
      } else {
        this.nextGlitchSec -= dtSec;
        if (this.nextGlitchSec <= 0) {
          this.glitchActiveSec = 0;
        }
      }
    }
  }

  public destroy(): void {
    this.particles.destroy();
    this.backContainer.destroy({ children: true });
    this.frontContainer.destroy({ children: true });
    this.rimAuraFilter.destroy();
    this.tintFilter.destroy();
  }
}
