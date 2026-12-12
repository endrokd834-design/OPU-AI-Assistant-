import fs from 'node:fs';
import path from 'node:path';

export type OpuRegion =
  | 'head'
  | 'face'
  | 'hair'
  | 'headset'
  | 'torso'
  | 'arms'
  | 'hands'
  | 'legs'
  | 'boots'
  | 'gown'
  | 'glow';

export interface ManifestEntry {
  name: string;
  file: string;
  width: number;
  height: number;
  x: number;
  y: number;
  pivotX: number;
  pivotY: number;
  zIndex: number;
  parent: string;
  glow: boolean;
  region: OpuRegion;
  hidden?: boolean;
  comment?: string;
  toeBendPivot?: { x: number; y: number };
}

/**
 * Global Measurement System:
 * H = 440 px (crown to chin), Total height = 7.5H = 3300 px.
 * Origin: center-bottom of 2048 x 4096 canvas (upward is negative Y).
 */
export const H = 440;
export const atH = (headsFromTop: number): number =>
  Number(((headsFromTop - 7.5) * H).toFixed(2));

export const ANCHOR = {
  CROWN_Y: atH(0),        // -3300
  CHIN_Y: atH(1.0),       // -2860
  NECK_BASE_Y: atH(1.28), // -2736.8
  SHOULDER_Y: atH(1.45),  // -2662
  CHEST_CORE_Y: atH(1.9), // -2464
  BUST_Y: atH(1.95),      // -2442
  WAIST_Y: atH(3.0),      // -1980
  HIP_Y: atH(3.7),        // -1672
  CROTCH_Y: atH(3.9),     // -1584
  KNEE_Y: atH(5.6),       // -836
  CALF_Y: atH(6.1),       // -616
  GOWN_FRONT_Y: atH(5.45),// -902 (hi-low front ends mid-thigh/above knee guard)
  ANKLE_Y: atH(7.2),      // -132
  SOLE_Y: atH(7.5),       // 0
} as const;

export const OPU_PALETTE = {
  // Primary Neon & Suit Colors (boosted luminance + saturation)
  electricCyan: '#00F0FF',
  aquaCyan: '#26F3FF',
  neonBlue: '#2D6BFF',
  royalBlue: '#1B3FB8',
  deepIndigo: '#0E1F7A',
  vividViolet: '#A56BFF',
  lavenderSilver: '#D8CCFF',
  hotMagenta: '#FF3EC0',
  hairPinkTip: '#FF6AD5',
  sunnyGold: '#FFD23F',
  limeMint: '#3DFFA2',
  coralOrange: '#FF7A45',
  white: '#FFFFFF',
  // Skin & Hair
  skinBase: '#FFDCC2',
  skinShadow: '#F5B896',
  skinHighlight: '#FFF3E8',
  skinOutline: '#C97E63',
  hairBase: '#F3C77A',
  hairHighlight: '#FFE3A0',
  hairShadow: '#C98F4A',
  hairOutline: '#9A6329',
  // Iris & Suit Outline
  irisBright: '#34F59A',
  irisDeep: '#0FA06A',
  inkSuit: '#101B5C',
} as const;

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface LayerDef {
  name: string;
  x: number;
  y: number;
  zIndex: number;
  parent: string;
  region: OpuRegion;
  glow?: boolean;
  hidden?: boolean;
  comment?: string;
  toeBendPivot?: { x: number; y: number };
  bounds: Bounds;
  render: (uid: string) => string;
}

export const OUT_DIR = path.resolve(process.cwd(), 'src/assets/opu');
export const MANIFEST_ENTRIES: ManifestEntry[] = [];

export function cleanOutputDir(): void {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const existing of fs.readdirSync(OUT_DIR)) {
    if (existing.endsWith('.svg') || existing === 'manifest.json') {
      fs.unlinkSync(path.join(OUT_DIR, existing));
    }
  }
}

export function f(n: number): string {
  return Number(n.toFixed(2)).toString();
}

export function registerLayer(def: LayerDef): void {
  const width = Math.max(4, Math.ceil(def.bounds.maxX - def.bounds.minX));
  const height = Math.max(4, Math.ceil(def.bounds.maxY - def.bounds.minY));
  const pivotX = Number((def.x - def.bounds.minX).toFixed(2));
  const pivotY = Number((def.y - def.bounds.minY).toFixed(2));
  const file = `${def.name}.svg`;
  const uid = def.name.replace(/[^a-zA-Z0-9_]/g, '_');

  const body = def.render(uid);
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none">`,
    `  <g transform="translate(${f(-def.bounds.minX)} ${f(-def.bounds.minY)})">`,
    body,
    `  </g>`,
    `</svg>`,
    '',
  ].join('\n');

  fs.writeFileSync(path.join(OUT_DIR, file), svg, 'utf8');

  const entry: ManifestEntry = {
    name: def.name,
    file,
    width,
    height,
    x: Number(def.x.toFixed(2)),
    y: Number(def.y.toFixed(2)),
    pivotX,
    pivotY,
    zIndex: def.zIndex,
    parent: def.parent,
    glow: Boolean(def.glow),
    region: def.region,
  };
  if (def.hidden) entry.hidden = true;
  if (def.comment) entry.comment = def.comment;
  if (def.toeBendPivot) entry.toeBendPivot = def.toeBendPivot;

  MANIFEST_ENTRIES.push(entry);
}

// ---------------------------------------------------------------------------
// Shared SVG Filters & Texture Pattern Defs (reused across layers for 60fps)
// ---------------------------------------------------------------------------

export function glowFilter(id: string, stdDev = 10): string {
  return `<filter id="${id}" x="-45%" y="-45%" width="190%" height="190%">
    <feGaussianBlur stdDeviation="${stdDev}" result="blur"/>
    <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>`;
}

export function blurFilter(id: string, stdDev = 4): string {
  return `<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%">
    <feGaussianBlur stdDeviation="${stdDev}"/>
  </filter>`;
}

export function aoFilter(id: string, stdDev = 5): string {
  return blurFilter(id, stdDev);
}

export function specFilter(id: string, stdDev = 2): string {
  return blurFilter(id, stdDev);
}

export function rimFilter(id: string, stdDev = 3): string {
  return blurFilter(id, stdDev);
}

/**
 * Fine hexagonal nano-mesh SVG pattern for torso, upper arms, and thighs.
 */
export function nanoMeshPattern(id: string, opacity = 0.22): string {
  return `<pattern id="${id}" width="18" height="15.6" patternUnits="userSpaceOnUse">
    <path d="M 4.5 0 L 13.5 0 L 18 7.8 L 13.5 15.6 L 4.5 15.6 L 0 7.8 Z" fill="none" stroke="#26F3FF" stroke-width="0.7" opacity="${opacity}"/>
    <circle cx="9" cy="7.8" r="0.8" fill="#FFFFFF" opacity="${opacity * 0.85}"/>
  </pattern>`;
}

/**
 * Subtle diagonal carbon-fiber weave SVG pattern for forearms and calves.
 */
export function carbonWeavePattern(id: string, opacity = 0.22): string {
  return `<pattern id="${id}" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
    <rect x="0" y="0" width="6" height="12" fill="#0A144D" opacity="${opacity}"/>
    <rect x="6" y="0" width="6" height="6" fill="#5CA8FF" opacity="${opacity * 0.7}"/>
    <line x1="0" y1="0" x2="12" y2="0" stroke="#26F3FF" stroke-width="0.6" opacity="${opacity * 0.65}"/>
  </pattern>`;
}

/**
 * Dense multi-color galaxy starfield pattern for hi-low gown panels.
 */
export function galaxyStarPattern(id: string): string {
  return `<pattern id="${id}" width="110" height="110" patternUnits="userSpaceOnUse">
    <circle cx="12" cy="18" r="1.4" fill="#FFFFFF" opacity="0.92"/>
    <circle cx="34" cy="11" r="0.9" fill="#26F3FF" opacity="0.88"/>
    <circle cx="58" cy="24" r="1.7" fill="#FF6AD5" opacity="0.85"/>
    <circle cx="88" cy="14" r="1.1" fill="#FFFFFF" opacity="0.85"/>
    <circle cx="101" cy="37" r="1.5" fill="#26F3FF" opacity="0.9"/>
    <circle cx="23" cy="46" r="1.2" fill="#FF6AD5" opacity="0.82"/>
    <circle cx="47" cy="54" r="0.8" fill="#FFFFFF" opacity="0.78"/>
    <circle cx="72" cy="43" r="1.6" fill="#FFFFFF" opacity="0.94"/>
    <circle cx="93" cy="66" r="1.0" fill="#FF6AD5" opacity="0.85"/>
    <circle cx="14" cy="78" r="1.8" fill="#26F3FF" opacity="0.9"/>
    <circle cx="39" cy="84" r="1.1" fill="#FFFFFF" opacity="0.82"/>
    <circle cx="64" cy="76" r="1.3" fill="#FF6AD5" opacity="0.88"/>
    <circle cx="82" cy="94" r="1.5" fill="#FFFFFF" opacity="0.95"/>
    <circle cx="104" cy="99" r="0.9" fill="#26F3FF" opacity="0.85"/>
    <circle cx="28" cy="102" r="1.2" fill="#FFFFFF" opacity="0.8"/>
    <circle cx="51" cy="98" r="1.4" fill="#26F3FF" opacity="0.86"/>
    <circle cx="6" cy="55" r="1.0" fill="#FFFFFF" opacity="0.75"/>
    <circle cx="76" cy="68" r="0.9" fill="#26F3FF" opacity="0.8"/>
  </pattern>`;
}

export function sparkleStar(
  cx: number,
  cy: number,
  r: number,
  color = '#FFFFFF',
  opacity = 0.95
): string {
  const ir = r * 0.24;
  return `<path d="M ${f(cx)} ${f(cy - r)} Q ${f(cx + ir)} ${f(cy - ir)} ${f(cx + r)} ${f(cy)} Q ${f(cx + ir)} ${f(cy + ir)} ${f(cx)} ${f(cy + r)} Q ${f(cx - ir)} ${f(cy + ir)} ${f(cx - r)} ${f(cy)} Q ${f(cx - ir)} ${f(cy - ir)} ${f(cx)} ${f(cy - r)} Z" fill="${color}" opacity="${opacity}"/>`;
}
