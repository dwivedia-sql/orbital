/**
 * Control room floor plan, in metres. Origin at floor centre, −Z faces the
 * observation window (north), −X is the power distribution wall (west).
 */

export const ROOM = { minX: -7, maxX: 7, minZ: -6, maxZ: 6, height: 3.6 } as const;
export const EYE_HEIGHT = 1.65;
export const PLAYER_RADIUS = 0.32;

export const WINDOW = { x0: -4.2, x1: 4.2, y0: 0.95, y1: 3.0 } as const;

export interface SpawnPose {
  x: number;
  z: number;
  /** Radians; 0 faces −Z (the window). */
  yaw: number;
}

export const SPAWNS: Record<'start' | 'pdu', SpawnPose> = {
  start: { x: 0.6, z: 3.6, yaw: 0.12 },
  pdu: { x: -3.75, z: -1.0, yaw: Math.PI / 2 },
};

/**
 * Where click-to-move stands the player for each interactive object, and
 * which way they face (yaw 0 faces −Z, +π/2 faces −X, −π/2 faces +X).
 */
export interface Viewpoint extends SpawnPose {
  pitch: number;
  label: string;
}

export const VIEWPOINTS: Record<string, Viewpoint> = {
  pdu: { ...SPAWNS.pdu, pitch: -0.04, label: 'Power panel' },
  scrubber: { x: 4.55, z: -2.7, yaw: -Math.PI / 2, pitch: -0.05, label: 'CO₂ scrubber' },
  telemetry: { x: 0, z: 1.25, yaw: 0, pitch: -0.18, label: 'Telemetry console' },
  window: { x: 0, z: -3.9, yaw: 0, pitch: 0.04, label: 'Observation window' },
  comms: { x: -3.6, z: 4.0, yaw: Math.PI, pitch: -0.15, label: 'Comms relay' },
  battery: { x: -4.9, z: 2.4, yaw: Math.PI / 2, pitch: -0.2, label: 'Battery bank' },
  spares: { x: -4.95, z: -3.55, yaw: Math.PI / 2, pitch: -0.1, label: 'Spare parts' },
  thermal: { x: 4.9, z: 0.5, yaw: -Math.PI / 2, pitch: -0.1, label: 'Thermal loop' },
  water: { x: 4.7, z: 3.0, yaw: -Math.PI / 2, pitch: -0.1, label: 'Water recovery' },
};

/** Axis-aligned footprints the player cannot walk through. */
export interface Footprint {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const PROPS = {
  pdu: { x: -6.62, z: -1.0, width: 2.8, depth: 0.7, height: 2.3 },
  battery: { x: -6.55, z: 2.4, width: 1.9, depth: 0.85 },
  spares: { x: -6.6, z: -3.55, width: 0.9, depth: 0.75 },
  scrubber: { x: 6.4, z: -2.7, width: 1.8, depth: 1.2 },
  thermal: { x: 6.55, z: 0.5, width: 1.6, depth: 0.9 },
  water: { x: 6.35, z: 3.0, width: 2.0, depth: 1.3 },
  console: { x: 0, z: -0.6, width: 2.6, depth: 1.0 },
  comms: { x: -3.6, z: 5.45, width: 2.4, depth: 1.0 },
  racks: { x: 3.9, z: 5.5, width: 2.2, depth: 0.9 },
  bench: { x: 0, z: -5.55, width: 8.4, depth: 0.8 },
} as const;

/** Footprints derived from prop placements, with props rotated so width runs along the wall. */
export const COLLIDERS: Footprint[] = [
  wallProp(PROPS.pdu, 'x'),
  wallProp(PROPS.battery, 'x'),
  wallProp(PROPS.spares, 'x'),
  wallProp(PROPS.scrubber, 'x'),
  wallProp(PROPS.thermal, 'x'),
  wallProp(PROPS.water, 'x'),
  wallProp(PROPS.comms, 'z'),
  wallProp(PROPS.racks, 'z'),
  wallProp(PROPS.bench, 'z'),
  { minX: -1.35, maxX: 1.35, minZ: -1.15, maxZ: -0.05 },
];

function wallProp(p: { x: number; z: number; width: number; depth: number }, wallAxis: 'x' | 'z'): Footprint {
  const [hx, hz] = wallAxis === 'x' ? [p.depth / 2, p.width / 2] : [p.width / 2, p.depth / 2];
  return { minX: p.x - hx, maxX: p.x + hx, minZ: p.z - hz, maxZ: p.z + hz };
}

/**
 * Pushes a circle (the player) out of the room walls and every footprint.
 * Resolving along the axis of least penetration lets the player slide
 * along surfaces instead of sticking to them.
 */
export function resolveCollisions(x: number, z: number, r = PLAYER_RADIUS): [number, number] {
  let px = Math.min(ROOM.maxX - r, Math.max(ROOM.minX + r, x));
  let pz = Math.min(ROOM.maxZ - r, Math.max(ROOM.minZ + r, z));
  for (const f of COLLIDERS) {
    const cx = Math.max(f.minX, Math.min(px, f.maxX));
    const cz = Math.max(f.minZ, Math.min(pz, f.maxZ));
    const dx = px - cx;
    const dz = pz - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-9) {
      const d = Math.sqrt(d2);
      px = cx + (dx / d) * r;
      pz = cz + (dz / d) * r;
    } else {
      // centre is inside the footprint: exit through the nearest face
      const exits = [
        [f.minX - r - px, 0],
        [f.maxX + r - px, 0],
        [0, f.minZ - r - pz],
        [0, f.maxZ + r - pz],
      ] as const;
      const best = exits.reduce((a, b) => (Math.hypot(...a) < Math.hypot(...b) ? a : b));
      px += best[0];
      pz += best[1];
    }
  }
  return [px, pz];
}
