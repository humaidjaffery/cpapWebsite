import type { FitPoint, MeshFitPreference } from './fit-preference';

export function mirroredControls({ center, half }: MeshFitPreference): FitPoint[] {
  return [
    ...half.map(({ x, y }) => ({ x: center.x + x, y })),
    ...half.slice(1, -1).reverse().map(({ x, y }) => ({ x: center.x - x, y }))
  ];
}

export function nearestBandPoint(fit: MeshFitPreference, point: FitPoint) {
  const controls = mirroredControls(fit);
  let index = 0;
  let distance = Infinity;
  for (const [i, control] of controls.entries()) {
    const gap = Math.hypot(point.x - control.x, point.y - control.y);
    if (gap < distance) {
      distance = gap;
      index = Math.min(i, controls.length - i);
    }
  }
  return { index, distance };
}

export function bandLanes(fit: MeshFitPreference): FitPoint[][] {
  const points = mirroredControls(fit);
  const count = points.length;
  // Uniform periodic cubic spline used by the manual fit visualizer. Solve for its knot tangents.
  const matrix = points.map((_, i) => {
    const previous = (i + count - 1) % count;
    const next = (i + 1) % count;
    return [
      ...points.map((_, j) => j === i ? 4 : j === previous || j === next ? 1 : 0),
      3 * (points[next].x - points[previous].x),
      3 * (points[next].y - points[previous].y)
    ];
  });
  for (let i = 0; i < count; i++) {
    const pivot = matrix[i][i];
    for (let j = i; j < count + 2; j++) matrix[i][j] /= pivot;
    for (let row = 0; row < count; row++) {
      if (row === i) continue;
      const factor = matrix[row][i];
      for (let j = i; j < count + 2; j++) matrix[row][j] -= factor * matrix[i][j];
    }
  }

  return points.flatMap((a, i) => {
    const next = (i + 1) % count;
    const b = points[next];
    const [ax, ay] = matrix[i].slice(count);
    const [bx, by] = matrix[next].slice(count);
    return Array.from({ length: 24 }, (_, sample) => {
      const t = sample / 24;
      const u = 1 - t;
      const blend = t * t * (3 - 2 * t);
      const x = a.x + (b.x - a.x) * blend + ax * t * u * u - bx * t * t * u;
      const y = a.y + (b.y - a.y) * blend + ay * t * u * u - by * t * t * u;
      const dx = 6 * t * u * (b.x - a.x) + ax * u * (1 - 3 * t) + bx * t * (3 * t - 2);
      const dy = 6 * t * u * (b.y - a.y) + ay * u * (1 - 3 * t) + by * t * (3 * t - 2);
      const length = Math.hypot(dx, dy);
      return [-3, -1.5, 0, 1.5, 3].map(offset => ({
        x: x - offset * dy / length,
        y: y + offset * dx / length
      }));
    });
  });
}

export interface TemplateMesh { positions: number[]; indices: number[]; }

export function frontDepth({ positions, indices }: TemplateMesh) {
  const cells = new Map<string, number[]>();
  const cell = (n: number) => Math.floor(n / 8);
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i], indices[i + 1], indices[i + 2]].map(index => index * 3);
    const xs = [positions[a], positions[b], positions[c]];
    const ys = [positions[a + 1], positions[b + 1], positions[c + 1]];
    for (let x = cell(Math.min(...xs)); x <= cell(Math.max(...xs)); x++) {
      for (let y = cell(Math.min(...ys)); y <= cell(Math.max(...ys)); y++) {
        const key = x + ',' + y;
        let triangles = cells.get(key);
        if (!triangles) cells.set(key, triangles = []);
        triangles.push(i);
      }
    }
  }

  return (x: number, y: number): number | undefined => {
    let depth = -Infinity;
    for (const i of cells.get(cell(x) + ',' + cell(y)) ?? []) {
      const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
      const px = x - positions[a], py = y - positions[a + 1];
      const bx = positions[b] - positions[a], by = positions[b + 1] - positions[a + 1];
      const cx = positions[c] - positions[a], cy = positions[c + 1] - positions[a + 1];
      const det = bx * cy - by * cx;
      if (Math.abs(det) < 1e-9) continue;
      const u = (px * cy - py * cx) / det, v = (bx * py - by * px) / det;
      if (u >= -1e-8 && v >= -1e-8 && u + v <= 1 + 1e-8) {
        depth = Math.max(depth, positions[a + 2] * (1 - u - v) + positions[b + 2] * u + positions[c + 2] * v);
      }
    }
    return Number.isFinite(depth) ? depth : undefined;
  };
}
