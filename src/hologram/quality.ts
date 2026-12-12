export type QualityTier = 'high' | 'medium' | 'low';

export interface QualityPreset {
  tier: QualityTier;
  maxDpr: number;
  particleCount: number;
  scanlines: boolean;
  chromaticGlitch: boolean;
  bloomHalo: boolean;
  volumetricCone: boolean;
}

export const QUALITY_PRESETS: Record<QualityTier, QualityPreset> = {
  high: {
    tier: 'high',
    maxDpr: 2,
    particleCount: 110,
    scanlines: true,
    chromaticGlitch: true,
    bloomHalo: true,
    volumetricCone: true,
  },
  medium: {
    tier: 'medium',
    maxDpr: 1.5,
    particleCount: 60,
    scanlines: true,
    chromaticGlitch: false,
    bloomHalo: true,
    volumetricCone: true,
  },
  low: {
    tier: 'low',
    maxDpr: 1,
    particleCount: 28,
    scanlines: false,
    chromaticGlitch: false,
    bloomHalo: false,
    volumetricCone: false,
  },
};

/**
 * Measures actual rendered frame time across the first 3 seconds on startup
 * (or after quality reset) and selects the right performance tier for mid-range phones.
 */
export class QualityMonitor {
  private override: 'auto' | QualityTier = 'auto';
  private activeTier: QualityTier = 'high';
  private sampleTimeSec = 0;
  private sampleFrames = 0;
  private finalizedStartup = false;

  public setOverride(mode: 'auto' | QualityTier): void {
    this.override = mode;
    if (mode !== 'auto') {
      this.activeTier = mode;
    } else {
      this.sampleTimeSec = 0;
      this.sampleFrames = 0;
      this.finalizedStartup = false;
    }
  }

  public getOverride(): 'auto' | QualityTier {
    return this.override;
  }

  public getTier(): QualityTier {
    return this.override === 'auto' ? this.activeTier : this.override;
  }

  public getPreset(): QualityPreset {
    return QUALITY_PRESETS[this.getTier()];
  }

  public recordFrame(dtSec: number): QualityTier {
    if (this.override !== 'auto') return this.override;
    if (this.finalizedStartup) return this.activeTier;

    this.sampleTimeSec += Math.min(0.1, Math.max(0.001, dtSec));
    this.sampleFrames++;

    if (this.sampleTimeSec >= 3.0) {
      this.finalizedStartup = true;
      const avgFps = this.sampleFrames / this.sampleTimeSec;
      if (avgFps >= 52) {
        this.activeTier = 'high';
      } else if (avgFps >= 36) {
        this.activeTier = 'medium';
      } else {
        this.activeTier = 'low';
      }
    }
    return this.activeTier;
  }
}
