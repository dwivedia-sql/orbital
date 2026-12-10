import type { NodeId } from '../../simulation/circuit';
import { formatOhms } from '../../lib/format';
import { getPart } from '../../missions/powerFailure/parts';
import { SLOTS, testPointLabel, type SlotId, type StationConfig } from '../../missions/powerFailure/station';

/** Schematic coordinate space (SVG viewBox). The diagram is a ladder: supply rail on top, return rail below. */
export const VIEW = { w: 1240, h: 520 };
export const TOP = 96;
export const RETURN = 452;

export type SymbolKind = 'battery' | 'breaker' | 'switch' | 'fuse' | 'resistor' | 'connector' | 'lamp' | 'motor' | 'comms';

export interface SchematicPart {
  id: SlotId;
  x: number;
  y: number;
  orient: 'h' | 'v';
  len: number;
  symbol: SymbolKind;
}

export const PARTS: SchematicPart[] = [
  { id: 'BAT', x: 70, y: 280, orient: 'v', len: 70, symbol: 'battery' },
  { id: 'CB1', x: 185, y: TOP, orient: 'h', len: 70, symbol: 'breaker' },
  { id: 'F1', x: 310, y: TOP, orient: 'h', len: 60, symbol: 'fuse' },
  { id: 'SW_COM', x: 430, y: 190, orient: 'v', len: 60, symbol: 'switch' },
  { id: 'COMMS', x: 430, y: 340, orient: 'v', len: 80, symbol: 'comms' },
  { id: 'SW_HAB', x: 535, y: TOP, orient: 'h', len: 70, symbol: 'switch' },
  { id: 'F2', x: 660, y: TOP, orient: 'h', len: 60, symbol: 'fuse' },
  { id: 'R_LIM', x: 795, y: TOP, orient: 'h', len: 90, symbol: 'resistor' },
  { id: 'J1', x: 940, y: 180, orient: 'v', len: 40, symbol: 'connector' },
  { id: 'LIGHT', x: 940, y: 330, orient: 'v', len: 80, symbol: 'lamp' },
  { id: 'J2', x: 1080, y: 180, orient: 'v', len: 40, symbol: 'connector' },
  { id: 'FAN', x: 1080, y: 330, orient: 'v', len: 80, symbol: 'motor' },
];

export interface TestPointPos {
  id: NodeId;
  x: number;
  y: number;
  caption?: string;
}

export const TEST_POINT_POS: TestPointPos[] = [
  { id: 'tp1', x: 118, y: TOP },
  { id: 'tp2', x: 248, y: TOP },
  { id: 'tp3', x: 372, y: TOP, caption: 'Main bus' },
  { id: 'tp4', x: 430, y: 252 },
  { id: 'tp5', x: 598, y: TOP },
  { id: 'tp6', x: 722, y: TOP },
  { id: 'tp7', x: 878, y: TOP, caption: 'Habitat bus' },
  { id: 'tp8', x: 940, y: 240 },
  { id: 'tp9', x: 1080, y: 240 },
  { id: 'gnd', x: 250, y: RETURN },
];

/**
 * Each wire is drawn in the direction conventional current flows when the
 * circuit is healthy, and carries the signed sum of the element currents
 * listed. Dash animation speed is proportional to that current, so the
 * diagram shows current splitting at junctions (Kirchhoff's current law).
 */
export interface Wire {
  points: [number, number][];
  current: [string, number][];
}

const BAT_TOP = 245;
const BAT_BOTTOM = 315;

export const WIRES: Wire[] = [
  { points: [[70, BAT_TOP], [70, TOP], [150, TOP]], current: [['BAT', -1]] },
  { points: [[220, TOP], [280, TOP]], current: [['CB1', 1]] },
  { points: [[340, TOP], [430, TOP]], current: [['F1', 1]] },
  { points: [[430, TOP], [500, TOP]], current: [['SW_HAB', 1]] },
  { points: [[570, TOP], [630, TOP]], current: [['F2', 1]] },
  { points: [[690, TOP], [750, TOP]], current: [['R_LIM', 1]] },
  { points: [[840, TOP], [940, TOP]], current: [['R_LIM', 1]] },
  { points: [[940, TOP], [1080, TOP]], current: [['J2', 1]] },
  { points: [[430, TOP], [430, 160]], current: [['SW_COM', 1]] },
  { points: [[430, 220], [430, 300]], current: [['COMMS', 1]] },
  { points: [[430, 380], [430, RETURN]], current: [['COMMS', 1]] },
  { points: [[940, TOP], [940, 160]], current: [['J1', 1]] },
  { points: [[940, 200], [940, 290]], current: [['LIGHT', 1]] },
  { points: [[940, 370], [940, RETURN]], current: [['LIGHT', 1]] },
  { points: [[1080, TOP], [1080, 160]], current: [['J2', 1]] },
  { points: [[1080, 200], [1080, 290]], current: [['FAN', 1]] },
  { points: [[1080, 370], [1080, RETURN]], current: [['FAN', 1]] },
  { points: [[1080, RETURN], [940, RETURN]], current: [['FAN', 1]] },
  { points: [[940, RETURN], [430, RETURN]], current: [['LIGHT', 1], ['FAN', 1]] },
  { points: [[430, RETURN], [70, RETURN], [70, BAT_BOTTOM]], current: [['BAT', -1]] },
];

export const JUNCTIONS: [number, number][] = [
  [430, TOP],
  [940, TOP],
  [430, RETURN],
  [940, RETURN],
];

export function pathOf(points: [number, number][]): string {
  return points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x} ${y}`).join(' ');
}

export function pathLength(points: [number, number][]): number {
  let len = 0;
  for (let i = 1; i < points.length; i++) {
    len += Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1]);
  }
  return len;
}

/** The value printed under each part: its rating, setting or switch position. */
export function valueLabel(id: SlotId, config: StationConfig): string {
  const partId = config.installed[id];
  switch (id) {
    case 'BAT':
      return '28.0 V';
    case 'CB1':
    case 'SW_COM':
    case 'SW_HAB':
      return config.switches[id] ? 'CLOSED' : 'OPEN';
    case 'J1':
    case 'J2':
      return config.connectors[id] ? 'PLUGGED IN' : 'UNPLUGGED';
    case 'F1':
    case 'F2':
      return `${getPart(partId!).ratingAmps} A`;
    case 'R_LIM':
      return formatOhms(getPart(partId!).ohms!);
    default:
      return `${SLOTS[id].load!.nominalVolts} V`;
  }
}

/** The clickable box around a part, centred on it. */
export function partBox(part: SchematicPart): { w: number; h: number } {
  return part.orient === 'h' ? { w: part.len + 14, h: 46 } : { w: 58, h: part.len + 14 };
}

export type SchematicHit = { kind: 'testPoint'; id: NodeId } | { kind: 'part'; id: SlotId } | null;

/**
 * What a click at (x, y) in diagram coordinates lands on, using the same
 * hit areas as the desktop diagram: test points (the dot or its label)
 * first, because they are drawn on top, then parts. The VR panel draws the
 * diagram as an image, so it uses this to turn a controller ray into a click.
 */
export function hitTest(x: number, y: number): SchematicHit {
  for (const tp of TEST_POINT_POS) {
    const dx = x - tp.x;
    const dy = y - tp.y;
    if (dx * dx + dy * dy <= 13 * 13) return { kind: 'testPoint', id: tp.id };
    const labelW = testPointLabel(tp.id).length * 7.8 + 8;
    const labelH = tp.id === 'gnd' ? 26 : 22;
    if (dx >= 4 && dx <= 4 + labelW && dy >= 4 && dy <= 4 + labelH) return { kind: 'testPoint', id: tp.id };
  }
  for (const part of PARTS) {
    const { w, h } = partBox(part);
    if (Math.abs(x - part.x) <= w / 2 && Math.abs(y - part.y) <= h / 2) return { kind: 'part', id: part.id };
  }
  return null;
}
