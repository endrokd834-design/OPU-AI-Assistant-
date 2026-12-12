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

export interface OpuLayerManifestItem {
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

export interface OpuCanvasSpec {
  width: number;
  height: number;
  origin: 'center-bottom';
  headUnitPx: number;
  totalHeads: number;
  anchors?: Record<string, number>;
}

export interface OpuManifest {
  character: string;
  version: string;
  canvas: OpuCanvasSpec;
  palette: Record<string, string>;
  layers: OpuLayerManifestItem[];
}

export interface OpuWorldTransform {
  worldX: number;
  worldY: number;
  worldRotation: number;
}

export interface OpuAssetProblem {
  layerName: string;
  file: string;
  issue: string;
}

export interface OpuAssetValidationResult {
  valid: boolean;
  totalManifestLayers: number;
  totalSvgFiles: number;
  problems: OpuAssetProblem[];
  orphanFiles: string[];
}
