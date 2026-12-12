import fs from 'node:fs';
import path from 'node:path';
import { buildArmsAndHandsLayers } from './opu/armsAndHands';
import { buildHeadAndFaceLayers } from './opu/headAndFace';
import { buildLegsAndBootsLayers } from './opu/legsAndBoots';
import {
  ANCHOR,
  H,
  MANIFEST_ENTRIES,
  OPU_PALETTE,
  OUT_DIR,
  cleanOutputDir,
} from './opu/shared';
import { buildTorsoAndGownLayers } from './opu/torsoAndGown';

cleanOutputDir();

buildHeadAndFaceLayers();
buildTorsoAndGownLayers();
buildArmsAndHandsLayers();
buildLegsAndBootsLayers();

MANIFEST_ENTRIES.sort((a, b) => a.zIndex - b.zIndex || a.name.localeCompare(b.name));

const manifestPayload = {
  character: 'OPU',
  version: '2.2.0-step1-rev3',
  canvas: {
    width: 2048,
    height: 4096,
    origin: 'center-bottom',
    headUnitPx: H,
    totalHeads: 7.5,
    anchors: ANCHOR,
  },
  palette: OPU_PALETTE,
  layers: MANIFEST_ENTRIES,
};

fs.writeFileSync(
  path.join(OUT_DIR, 'manifest.json'),
  JSON.stringify(manifestPayload, null, 2) + '\n',
  'utf8'
);

console.log(`Generated ${MANIFEST_ENTRIES.length} layers and manifest.json in ${OUT_DIR}`);
