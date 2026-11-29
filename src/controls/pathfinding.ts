import { COLLIDERS, PLAYER_RADIUS, ROOM, type Footprint } from '../scene/layout';

export type Point = [number, number];

/** Grid resolution in metres. 0.25 m gives a 56 × 48 grid: about 2,700 cells. */
const CELL = 0.25;
/** Keep a little extra clearance so the walk never scrapes furniture. */
const CLEARANCE = PLAYER_RADIUS + 0.12;

const COLS = Math.round((ROOM.maxX - ROOM.minX) / CELL);
const ROWS = Math.round((ROOM.maxZ - ROOM.minZ) / CELL);

const toCell = (x: number, z: number): Point => [
  Math.min(COLS - 1, Math.max(0, Math.floor((x - ROOM.minX) / CELL))),
  Math.min(ROWS - 1, Math.max(0, Math.floor((z - ROOM.minZ) / CELL))),
];
const toWorld = (c: number, r: number): Point => [ROOM.minX + (c + 0.5) * CELL, ROOM.minZ + (r + 0.5) * CELL];

function blockedAt(x: number, z: number, obstacles: Footprint[]): boolean {
  if (x < ROOM.minX + CLEARANCE || x > ROOM.maxX - CLEARANCE) return true;
  if (z < ROOM.minZ + CLEARANCE || z > ROOM.maxZ - CLEARANCE) return true;
  return obstacles.some(
    (f) => x > f.minX - CLEARANCE && x < f.maxX + CLEARANCE && z > f.minZ - CLEARANCE && z < f.maxZ + CLEARANCE,
  );
}

/** Which cells the player cannot stand in, computed once. */
const BLOCKED: boolean[] = (() => {
  const grid = new Array<boolean>(COLS * ROWS);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const [x, z] = toWorld(c, r);
      grid[r * COLS + c] = blockedAt(x, z, COLLIDERS);
    }
  }
  return grid;
})();

const isBlocked = (c: number, r: number) => BLOCKED[r * COLS + c]!;

/** Nearest free cell to a point, so goals beside furniture still resolve. */
function nearestFree([c0, r0]: Point): Point {
  if (!isBlocked(c0, r0)) return [c0, r0];
  for (let radius = 1; radius < Math.max(COLS, ROWS); radius++) {
    for (let dr = -radius; dr <= radius; dr++) {
      for (let dc = -radius; dc <= radius; dc++) {
        const c = c0 + dc;
        const r = r0 + dr;
        if (c >= 0 && r >= 0 && c < COLS && r < ROWS && !isBlocked(c, r)) return [c, r];
      }
    }
  }
  return [c0, r0];
}

/** True when the straight segment between two points stays clear of every obstacle. */
export function lineOfSight(a: Point, b: Point): boolean {
  const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL / 2));
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    if (blockedAt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, COLLIDERS)) return false;
  }
  return true;
}

/**
 * Finds a walkable route with A* search, then straightens it.
 *
 * A* explores grid cells in order of f = g + h, where g is the distance
 * walked so far and h is the straight-line distance still to go. Because h
 * never overestimates, the first time the goal is reached the path is the
 * shortest one on the grid.
 *
 * Grid paths zig-zag, so a second pass ("string pulling") drops every
 * waypoint that can be skipped with a clear straight line, leaving the
 * few corners a person would actually walk around.
 *
 * Returns world-space waypoints from start to goal, ending exactly at the goal.
 */
export function findPath(start: Point, goal: Point): Point[] {
  const s = nearestFree(toCell(...start));
  const g = nearestFree(toCell(...goal));
  const key = (c: number, r: number) => r * COLS + c;

  const gScore = new Map<number, number>([[key(...s), 0]]);
  const cameFrom = new Map<number, number>();
  const open = new Set<number>([key(...s)]);
  const fScore = new Map<number, number>([[key(...s), Math.hypot(g[0] - s[0], g[1] - s[1])]]);
  const goalKey = key(...g);

  while (open.size > 0) {
    // The open set is small (hundreds of cells), so a linear scan beats a heap here.
    let current = -1;
    let best = Infinity;
    for (const k of open) {
      const f = fScore.get(k)!;
      if (f < best) {
        best = f;
        current = k;
      }
    }
    if (current === goalKey) break;
    open.delete(current);

    const cc = current % COLS;
    const cr = Math.floor(current / COLS);
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dc === 0 && dr === 0) continue;
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS || isBlocked(nc, nr)) continue;
        // No cutting diagonally between two blocked cells.
        if (dc !== 0 && dr !== 0 && (isBlocked(cc + dc, cr) || isBlocked(cc, cr + dr))) continue;
        const tentative = gScore.get(current)! + Math.hypot(dc, dr);
        const nk = key(nc, nr);
        if (tentative < (gScore.get(nk) ?? Infinity)) {
          cameFrom.set(nk, current);
          gScore.set(nk, tentative);
          fScore.set(nk, tentative + Math.hypot(g[0] - nc, g[1] - nr));
          open.add(nk);
        }
      }
    }
  }

  // Walk back from the goal to rebuild the cell path.
  const cells: Point[] = [];
  let k: number | undefined = goalKey;
  while (k !== undefined) {
    cells.unshift(toWorld(k % COLS, Math.floor(k / COLS)));
    k = cameFrom.get(k);
  }
  if (cells.length === 0 || (cells.length === 1 && goalKey !== key(...s))) return [goal];

  // String pulling: keep only the corners that are actually needed.
  const raw: Point[] = [start, ...cells.slice(1, -1), goal];
  const path: Point[] = [];
  let anchor = raw[0]!;
  for (let i = 1; i < raw.length; i++) {
    const next = raw[i + 1];
    if (next && lineOfSight(anchor, next)) continue;
    path.push(raw[i]!);
    anchor = raw[i]!;
  }
  return path;
}
