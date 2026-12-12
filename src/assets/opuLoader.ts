import { ImageSource, Texture } from 'pixi.js';
import rawManifest from './opu/manifest.json';
import type {
  OpuAssetProblem,
  OpuAssetValidationResult,
  OpuLayerManifestItem,
  OpuManifest,
  OpuWorldTransform,
} from '../types/opuAsset';

export const OPU_MANIFEST: OpuManifest = rawManifest as OpuManifest;

// Eagerly bundle all SVG sources from ./opu/*.svg relative to src/assets/opuLoader.ts
const rawSvgModules = import.meta.glob<string>('./opu/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
});

// Normalize keys by filename so Vite path prefix differences never break lookup
const svgByFileName = new Map<string, string>();
for (const [modulePath, svgMarkup] of Object.entries(rawSvgModules)) {
  const fileName = modulePath.split('/').pop();
  if (fileName) {
    svgByFileName.set(fileName, svgMarkup);
  }
}

export function getLayerSvgMarkup(file: string): string | null {
  return svgByFileName.get(file) ?? null;
}

/**
 * Audits every layer in manifest.json against the bundled SVG assets and
 * returns the complete list of issues without stopping on the first error.
 */
export function validateOpuAssets(): OpuAssetValidationResult {
  const problems: OpuAssetProblem[] = [];
  const manifestNames = new Set(OPU_MANIFEST.layers.map((l) => l.name));
  const seenNames = new Set<string>();
  const referencedFiles = new Set<string>();

  for (const layer of OPU_MANIFEST.layers) {
    if (seenNames.has(layer.name)) {
      problems.push({
        layerName: layer.name,
        file: layer.file,
        issue: 'Duplicate layer name in manifest.json',
      });
    }
    seenNames.add(layer.name);
    referencedFiles.add(layer.file);

    const expectedFile = `${layer.name}.svg`;
    if (layer.file !== expectedFile) {
      problems.push({
        layerName: layer.name,
        file: layer.file,
        issue: `Filename "${layer.file}" does not match layer name "${expectedFile}"`,
      });
    }

    if (typeof layer.glow !== 'boolean') {
      problems.push({
        layerName: layer.name,
        file: layer.file,
        issue: 'Missing boolean "glow" property in manifest.json',
      });
    }

    if (layer.width <= 0 || layer.height <= 0) {
      problems.push({
        layerName: layer.name,
        file: layer.file,
        issue: `Invalid dimensions ${layer.width}x${layer.height}`,
      });
    }

    if (layer.parent !== 'root' && !manifestNames.has(layer.parent)) {
      problems.push({
        layerName: layer.name,
        file: layer.file,
        issue: `Missing parent layer "${layer.parent}"`,
      });
    }

    const markup = svgByFileName.get(layer.file);
    if (!markup) {
      problems.push({
        layerName: layer.name,
        file: layer.file,
        issue: `Missing SVG asset markup for "${layer.file}"`,
      });
      continue;
    }

    const trimmed = markup.trim();
    if (!trimmed.startsWith('<svg') || !trimmed.endsWith('</svg>')) {
      problems.push({
        layerName: layer.name,
        file: layer.file,
        issue: `Malformed or truncated SVG markup in "${layer.file}"`,
      });
    } else if (!/<(path|circle|ellipse|rect|line|polygon|polyline)\b/.test(trimmed)) {
      problems.push({
        layerName: layer.name,
        file: layer.file,
        issue: `SVG contains no drawable shapes in "${layer.file}"`,
      });
    }
  }

  const orphanFiles = Array.from(svgByFileName.keys())
    .filter((f) => !referencedFiles.has(f))
    .sort();

  return {
    valid: problems.length === 0 && orphanFiles.length === 0,
    totalManifestLayers: OPU_MANIFEST.layers.length,
    totalSvgFiles: svgByFileName.size,
    problems,
    orphanFiles,
  };
}

const textureCache = new Map<string, Promise<Texture | null>>();

/**
 * Rasterizes an inline SVG asset via the browser's native SVG engine into an
 * offscreen canvas backed PixiJS Texture. Never rejects on a single missing/bad
 * asset: logs a clear warning with the filename and resolves null so remaining
 * layers continue rendering.
 */
export function loadLayerTexture(
  layer: OpuLayerManifestItem,
  scaleFactor = 0.5
): Promise<Texture | null> {
  const cacheKey = `${layer.file}@${scaleFactor}`;
  const existing = textureCache.get(cacheKey);
  if (existing) {
    return existing;
  }

  const promise = (async (): Promise<Texture | null> => {
    const svgText = getLayerSvgMarkup(layer.file);
    if (!svgText) {
      console.warn(
        `[OPU Loader] Missing SVG markup for layer "${layer.name}" (${layer.file}). Skipping layer.`
      );
      return null;
    }

    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);

    try {
      const img = new Image();
      img.decoding = 'async';
      img.src = blobUrl;
      await img.decode();

      const targetW = Math.max(2, Math.ceil(layer.width * scaleFactor));
      const targetH = Math.max(2, Math.ceil(layer.height * scaleFactor));
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        console.warn(
          `[OPU Loader] Failed to create 2D canvas context for "${layer.file}". Skipping layer.`
        );
        return null;
      }
      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, layer.width * scaleFactor, layer.height * scaleFactor);

      const source = new ImageSource({
        resource: canvas,
        resolution: scaleFactor,
      });
      return new Texture({ source });
    } catch (err) {
      console.warn(
        `[OPU Loader] Failed to decode/rasterize "${layer.file}" for layer "${layer.name}":`,
        err
      );
      return null;
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
  })();

  textureCache.set(cacheKey, promise);
  return promise;
}

export function textureScaleForLayer(layer: OpuLayerManifestItem): number {
  if (
    layer.region === 'hands' ||
    layer.name.startsWith('lower_arm_') ||
    layer.name.startsWith('wrist_ring_') ||
    layer.name.startsWith('wrist_band') ||
    layer.name.startsWith('hand_')
  ) {
    return 1.5;
  }
  return 0.5;
}

export async function loadAllOpuTextures(
  layers: OpuLayerManifestItem[],
  onProgress?: (loaded: number, total: number) => void
): Promise<{ textures: Map<string, Texture>; problems: OpuAssetProblem[] }> {
  const textures = new Map<string, Texture>();
  const problems: OpuAssetProblem[] = [];
  let loaded = 0;

  await Promise.all(
    layers.map(async (layer) => {
      const tex = await loadLayerTexture(layer, textureScaleForLayer(layer));
      loaded += 1;
      onProgress?.(loaded, layers.length);
      if (!tex) {
        problems.push({
          layerName: layer.name,
          file: layer.file,
          issue: `Failed to load or decode SVG texture "${layer.file}"`,
        });
        return;
      }
      textures.set(layer.name, tex);
    })
  );

  return { textures, problems };
}

/**
 * Resolves hierarchical parent-child world transforms from the manifest with
 * optional per-joint local rotation deltas (in radians) so every part
 * positions and bends around its joint pivot accurately.
 */
export function computeHierarchyTransforms(
  layers: OpuLayerManifestItem[],
  jointAnglesRad?: Record<string, number>
): Map<string, OpuWorldTransform> {
  const byName = new Map<string, OpuLayerManifestItem>();
  for (const layer of layers) {
    byName.set(layer.name, layer);
  }

  const resolved = new Map<string, OpuWorldTransform>();
  const visiting = new Set<string>();

  const resolve = (name: string): OpuWorldTransform => {
    const cached = resolved.get(name);
    if (cached) return cached;

    const item = byName.get(name);
    if (!item || visiting.has(name)) {
      return { worldX: 0, worldY: 0, worldRotation: 0 };
    }
    visiting.add(name);

    const localAngle = jointAnglesRad?.[item.name] ?? 0;

    if (item.parent === 'root') {
      const tr: OpuWorldTransform = {
        worldX: item.x,
        worldY: item.y,
        worldRotation: localAngle,
      };
      visiting.delete(name);
      resolved.set(name, tr);
      return tr;
    }

    const parentItem = byName.get(item.parent);
    const parentTr = resolve(item.parent);
    const localDx = parentItem ? item.x - parentItem.x : item.x;
    const localDy = parentItem ? item.y - parentItem.y : item.y;

    const cos = Math.cos(parentTr.worldRotation);
    const sin = Math.sin(parentTr.worldRotation);
    const tr: OpuWorldTransform = {
      worldX: parentTr.worldX + localDx * cos - localDy * sin,
      worldY: parentTr.worldY + localDx * sin + localDy * cos,
      worldRotation: parentTr.worldRotation + localAngle,
    };
    visiting.delete(name);
    resolved.set(name, tr);
    return tr;
  };

  for (const layer of layers) {
    resolve(layer.name);
  }

  return resolved;
}

export function computeNeutralHierarchyTransforms(
  layers: OpuLayerManifestItem[]
): Map<string, OpuWorldTransform> {
  return computeHierarchyTransforms(layers);
}
