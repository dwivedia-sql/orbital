import { describe, expect, it } from 'vitest';
import { COLLIDERS, PLAYER_RADIUS, SPAWNS } from '../scene/layout';
import { findPath, lineOfSight, type Point } from './pathfinding';

const inside = ([x, z]: Point) =>
  COLLIDERS.some((f) => x > f.minX - PLAYER_RADIUS && x < f.maxX + PLAYER_RADIUS && z > f.minZ - PLAYER_RADIUS && z < f.maxZ + PLAYER_RADIUS);

/** Every segment of the route, sampled finely, stays out of the furniture. */
function routeIsClear(start: Point, path: Point[]): boolean {
  const pts = [start, ...path];
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1]!, pts[i]!];
    for (let t = 0; t <= 1; t += 0.02) {
      if (inside([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])) return false;
    }
  }
  return true;
}

describe('click-to-move pathfinding', () => {
  const start: Point = [SPAWNS.start.x, SPAWNS.start.z];

  it('walks straight when nothing is in the way', () => {
    const goal: Point = [SPAWNS.pdu.x, SPAWNS.pdu.z];
    const path = findPath(start, goal);
    expect(path.at(-1)).toEqual(goal);
    expect(routeIsClear(start, path)).toBe(true);
  });

  it('goes around the central console to reach the window', () => {
    const goal: Point = [0, -3.9];
    expect(lineOfSight(start, goal)).toBe(false); // the console blocks the direct line
    const path = findPath(start, goal);
    expect(path.length).toBeGreaterThan(1);
    expect(path.at(-1)).toEqual(goal);
    expect(routeIsClear(start, path)).toBe(true);
  });

  it('reaches every station viewpoint without clipping furniture', () => {
    for (const goal of [[4.55, -2.7], [-3.6, 4.0], [4.7, 3.0], [-4.95, -3.55]] as Point[]) {
      const path = findPath(start, goal);
      expect(path.at(-1)).toEqual(goal);
      expect(routeIsClear(start, path)).toBe(true);
    }
  });
});
