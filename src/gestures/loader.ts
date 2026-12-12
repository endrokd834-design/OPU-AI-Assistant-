import { BONE_DEFS } from '../rig/constants';
import type { GestureDefinition, GestureName } from '../types/rig';

const rawGestureModules = import.meta.glob<GestureDefinition>('./*.json', {
  import: 'default',
  eager: true,
});

const gestureRegistry = new Map<GestureName, GestureDefinition>();

for (const [, raw] of Object.entries(rawGestureModules)) {
  if (raw && raw.name) {
    gestureRegistry.set(raw.name, raw);
  }
}

export const ALL_GESTURE_NAMES = Array.from(gestureRegistry.keys()).sort() as GestureName[];

export function getGestureDefinition(name: GestureName): GestureDefinition | null {
  return gestureRegistry.get(name) ?? null;
}

export function getAllGestureDefinitions(): GestureDefinition[] {
  return ALL_GESTURE_NAMES.map((n) => gestureRegistry.get(n)!);
}

export interface GestureValidationIssue {
  gesture: string;
  issue: string;
}

export function validateGestureDefinitions(
  defs: GestureDefinition[] = getAllGestureDefinitions()
): GestureValidationIssue[] {
  const issues: GestureValidationIssue[] = [];

  for (const def of defs) {
    if (!def.name) {
      issues.push({ gesture: '(unknown)', issue: 'Missing gesture name' });
      continue;
    }
    if (def.duration <= 0) {
      issues.push({ gesture: def.name, issue: `Invalid duration ${def.duration}` });
    }
    if (!def.phases || def.phases.anticipation < 0 || def.phases.settle > def.duration) {
      issues.push({ gesture: def.name, issue: 'Invalid phases timing bounds' });
    }

    const declaredBones = new Set(def.bones ?? []);
    for (const b of declaredBones) {
      if (!(b in BONE_DEFS)) {
        issues.push({ gesture: def.name, issue: `Unknown declared bone "${b}"` });
      }
    }

    for (const tr of def.tracks) {
      if (!(tr.bone in BONE_DEFS)) {
        issues.push({ gesture: def.name, issue: `Unknown track bone "${tr.bone}"` });
      }
      if (!declaredBones.has(tr.bone)) {
        issues.push({ gesture: def.name, issue: `Track bone "${tr.bone}" missing from bones[]` });
      }
      if (tr.keys.length < 2) {
        issues.push({ gesture: def.name, issue: `Track "${tr.bone}" has fewer than 2 keyframes` });
      }
      let prevT = -1;
      for (const k of tr.keys) {
        if (k.t <= prevT) {
          issues.push({
            gesture: def.name,
            issue: `Non-increasing keyframe time t=${k.t} after ${prevT} on bone "${tr.bone}"`,
          });
        }
        if (k.t < 0 || k.t > def.duration + 1e-6) {
          issues.push({
            gesture: def.name,
            issue: `Keyframe time t=${k.t} outside [0, ${def.duration}] on bone "${tr.bone}"`,
          });
        }
        prevT = k.t;
      }
    }
  }

  return issues;
}
