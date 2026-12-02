import { bandLanes, frontDepth, nearestBandPoint } from './fit-geometry';
import { defaultMeshFit } from './fit-preference';

describe('Manual fit geometry', () => {
  it('interpolates the editable controls and mirrors every band lane around the chosen center', () => {
    const fit = defaultMeshFit();
    fit.center.x = 4.5;
    const rows = bandLanes(fit);
    expect(rows.length).toBe(288);
    expect(rows[24][2]).toEqual({ x: 26.5, y: 15.5 });
    rows.forEach((row, i) => row.forEach((point, j) => {
      const mirrored = rows[(rows.length - i) % rows.length][j];
      expect(point.x + mirrored.x).toBeCloseTo(fit.center.x * 2, 8);
      expect(point.y).toBeCloseTo(mirrored.y, 8);
    }));
  });

  it('picks the closest band control even when a click misses the handle on either side', () => {
    const fit = defaultMeshFit();
    fit.center.x = 4.5;
    expect(nearestBandPoint(fit, { x: 4.5, y: 33 })).toEqual({ index: 0, distance: 0 });
    expect(nearestBandPoint(fit, { x: 45.5, y: -9 })).toEqual({ index: 2, distance: 5 });
    expect(nearestBandPoint(fit, { x: -37.5, y: -32 })).toEqual({ index: 3, distance: Math.hypot(3, 3) });
  });

  it('samples the nearest front surface from overlapping triangles', () => {
    const depth = frontDepth({
      positions: [0,0,0, 4,0,0, 0,4,0, 0,0,1, 4,0,5, 0,4,1],
      indices: [0,1,2, 3,4,5]
    });
    expect(depth(1, 1)).toBeCloseTo(2);
    expect(depth(3, 3)).toBeUndefined();
  });
});
