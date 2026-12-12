import { Graphics } from 'pixi.js';
import type { QualityTier } from './quality.ts';

export interface HologramCalibrationSettings {
  mirrorFlip: boolean;
  scale: number;
  verticalOffset: number;
  brightness: number;
  showGrid: boolean;
  qualityOverride: 'auto' | QualityTier;
}

export const DEFAULT_CALIBRATION: HologramCalibrationSettings = {
  mirrorFlip: false,
  scale: 1.0,
  verticalOffset: 0,
  brightness: 1.0,
  showGrid: false,
  qualityOverride: 'auto',
};

const STORAGE_KEY_CAL = 'opu_hologram_calibration_v1';

export function loadCalibrationSettings(): HologramCalibrationSettings {
  try {
    if (typeof window === 'undefined') return { ...DEFAULT_CALIBRATION };
    const raw = window.localStorage.getItem(STORAGE_KEY_CAL);
    if (!raw) return { ...DEFAULT_CALIBRATION };
    const parsed = JSON.parse(raw) as Partial<HologramCalibrationSettings>;
    return {
      mirrorFlip: Boolean(parsed.mirrorFlip),
      scale:
        typeof parsed.scale === 'number' && Number.isFinite(parsed.scale)
          ? Math.max(0.6, Math.min(1.4, parsed.scale))
          : 1.0,
      verticalOffset:
        typeof parsed.verticalOffset === 'number' && Number.isFinite(parsed.verticalOffset)
          ? Math.max(-240, Math.min(240, parsed.verticalOffset))
          : 0,
      brightness:
        typeof parsed.brightness === 'number' && Number.isFinite(parsed.brightness)
          ? Math.max(0.65, Math.min(1.25, parsed.brightness))
          : 1.0,
      showGrid: Boolean(parsed.showGrid),
      qualityOverride:
        parsed.qualityOverride === 'high' ||
        parsed.qualityOverride === 'medium' ||
        parsed.qualityOverride === 'low'
          ? parsed.qualityOverride
          : 'auto',
    };
  } catch {
    return { ...DEFAULT_CALIBRATION };
  }
}

export function saveCalibrationSettings(settings: HologramCalibrationSettings): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY_CAL, JSON.stringify(settings));
    }
  } catch {
    // Ignore storage quota failures
  }
}

/**
 * Draws an alignment crosshair & pyramid safe-zone frame for hologram projection calibration.
 */
export function drawCalibrationGrid(
  gfx: Graphics,
  width: number,
  height: number,
  show: boolean
): void {
  gfx.clear();
  if (!show) return;

  const cx = width * 0.5;
  const cy = height * 0.5;
  const r = Math.min(width, height) * 0.42;

  gfx
    .rect(cx - r, cy - r, r * 2, r * 2)
    .stroke({ color: 0x00f0ff, width: 1.5, alpha: 0.45 })
    .circle(cx, cy, r * 0.72)
    .stroke({ color: 0x9b5cff, width: 1.2, alpha: 0.35 })
    .moveTo(cx - r, cy)
    .lineTo(cx + r, cy)
    .moveTo(cx, cy - r)
    .lineTo(cx, cy + r)
    .stroke({ color: 0x00f0ff, width: 1, alpha: 0.5 })
    // Diagonal pyramid guide lines
    .moveTo(cx - r, cy - r)
    .lineTo(cx + r, cy + r)
    .moveTo(cx + r, cy - r)
    .lineTo(cx - r, cy + r)
    .stroke({ color: 0x3dffa2, width: 1, alpha: 0.25 });
}
