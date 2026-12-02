export const FIT_REGIONS = [
  { key: 'nose', label: 'Nose', x: 32, y: -50, minX: 20, maxX: 50, minY: -70, maxY: -35 },
  { key: 'cheeks', label: 'Cheeks', x: 66, y: 5, minX: 50, maxX: 90, minY: -15, maxY: 25 },
  { key: 'chin', label: 'Chin', x: 46, y: 58, minX: 30, maxX: 70, minY: 35, maxY: 75 }
] as const;

export interface FitPoint { x: number; y: number; }
interface SketchFitPreference {
  version: 1;
  center: { x: 0; y: 0 };
  nose: FitPoint;
  cheeks: FitPoint;
  chin: FitPoint;
}

export function defaultFit(): SketchFitPreference {
  return { version: 1, center: { x: 0, y: 0 }, nose: { x: 32, y: -50 }, cheeks: { x: 66, y: 5 }, chin: { x: 46, y: 58 } };
}

export function isFitPreference(value: unknown): value is FitPreference {
  if (!value || typeof value !== 'object') return false;
  const fit = value as Record<string, unknown>;
  if (fit['version'] === 2) return isMeshFit(fit);
  const center = fit['center'] as FitPoint | undefined;
  return Object.keys(fit).length === 5 && fit['version'] === 1 && center?.x === 0 && center.y === 0 &&
    Object.keys(center).length === 2 && FIT_REGIONS.every(region => {
      const point = fit[region.key] as FitPoint | undefined;
      return !!point && Object.keys(point).length === 2 && Number.isInteger(point.x) && Number.isInteger(point.y) &&
        point.x >= region.minX && point.x <= region.maxX && point.y >= region.minY && point.y <= region.maxY;
    });
}

export const BAND_POINTS = [
  { label: 'Nose bridge', x: 0, y: 33 },
  { label: 'Nose flank', x: 22, y: 15.5 },
  { label: 'Upper cheek', x: 38, y: -5 },
  { label: 'Lower cheek', x: 39, y: -29 },
  { label: 'Jaw', x: 27, y: -49 },
  { label: 'Lower chin', x: 13, y: -55 },
  { label: 'Chin center', x: 0, y: -56 }
] as const;

export interface MeshFitPreference {
  version: 2;
  center: FitPoint;
  half: FitPoint[];
}

export type FitPreference = SketchFitPreference | MeshFitPreference;

export function defaultMeshFit(): MeshFitPreference {
  return { version: 2, center: { x: 0, y: 36 }, half: BAND_POINTS.map(({ x, y }) => ({ x, y })) };
}

export function toMeshFit(value?: FitPreference): MeshFitPreference {
  if (value?.version === 2) return value;
  const fit = defaultMeshFit();
  if (value) {
    // Translate the three sketch offsets relative to their old defaults.
    const original = defaultFit();
    for (const [index, region] of [[1, 'nose'], [3, 'cheeks'], [4, 'chin']] as const) {
      fit.half[index].x += (value[region].x - original[region].x) * .25;
      fit.half[index].y -= (value[region].y - original[region].y) * .25;
    }
  }
  return fit;
}

function validMeshPoint(value: unknown, minX: number, maxX: number, minY: number, maxY: number): boolean {
  if (!value || typeof value !== 'object') return false;
  const point = value as FitPoint;
  return Object.keys(point).length === 2 && point.x >= minX && point.x <= maxX &&
    point.y >= minY && point.y <= maxY && typeof point.x === 'number' && typeof point.y === 'number';
}

function isMeshFit(record: Record<string, unknown>): boolean {
  const half = record['half'];
  return Object.keys(record).length === 3 && validMeshPoint(record['center'], -18, 18, 15, 58) &&
    Array.isArray(half) && half.length === BAND_POINTS.length &&
    BAND_POINTS.every((_, i) => {
      const axis = i === 0 || i === half.length - 1;
      return validMeshPoint(half[i], axis ? 0 : 1, axis ? 0 : 65, -83, 62);
    });
}
