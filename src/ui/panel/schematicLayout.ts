import type { NodeId } from '../../simulation/circuit';
import { formatOhms } from '../../lib/format';
import { DIAGRAM } from '../../missions/engine/diagram';
import { getPart } from '../../missions/engine/parts';
import { testPointLabel } from '../../missions/engine/station';
import type { SchematicLayout, SchematicPart, SlotId, StationConfig, StationDefinition } from '../../missions/types';

export type { SchematicController, SchematicLayout, SchematicPart, SymbolKind, TestPointPos, Wire } from '../../missions/types';

/** Schematic coordinate space (SVG viewBox). Each mission's layout is drawn in it. */
export const VIEW = { w: DIAGRAM.w, h: DIAGRAM.h };

/** Below this, a wire shows no moving current. Sensor circuits carry about a milliamp, so they still crawl. */
export const FLOW_MIN_AMPS = 0.0005;

/** Symbols drawn upright as a body with leads above and below, rather than along a wire. */
export const LOAD_LIKE = new Set(['lamp', 'motor', 'pump', 'comms', 'battery']);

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

/** Signed current along a wire, in amps. */
export function wireAmps(layout: SchematicLayout, index: number, currents: ReadonlyMap<string, number>): number {
  return layout.wires[index]!.current.reduce((sum, [id, sign]) => sum + sign * (currents.get(id) ?? 0), 0);
}

/** The value printed under each part: its rating, setting or switch position. */
export function valueLabel(station: StationDefinition, id: SlotId, config: StationConfig): string {
  const slot = station.slots[id]!;
  if (slot.partKind === null && !station.switchIds.includes(id)) return `${station.supplyVolts.toFixed(1)} V`;
  if (station.switchIds.includes(id) || slot.partKind === 'relay') return config.switches[id] ? 'CLOSED' : 'OPEN';
  if (station.connectorIds.includes(id)) return config.connectors[id] ? 'PLUGGED IN' : 'UNPLUGGED';
  const part = getPart(config.installed[id]!);
  if (station.fuseIds.includes(id)) return `${part.ratingAmps} A`;
  if (slot.partKind === 'resistor') return formatOhms(part.ohms!);
  if (slot.partKind === 'thermistor') return `${formatOhms(part.ohms!)} at 25 °C`;
  return `${slot.load?.nominalVolts ?? ''} V`;
}

/** The clickable box around a part, centred on it. */
export function partBox(part: SchematicPart): { w: number; h: number } {
  return part.orient === 'h' ? { w: part.len + 14, h: 46 } : { w: 58, h: part.len + 14 };
}

/** A test point's label hit area, relative to its dot. */
export function labelBox(station: StationDefinition, id: NodeId): { w: number; h: number } {
  return { w: testPointLabel(station, id).length * 7.8 + 8, h: id === 'gnd' ? 26 : 22 };
}

export type SchematicHit = { kind: 'testPoint'; id: NodeId } | { kind: 'part'; id: SlotId } | null;

/**
 * What a click at (x, y) in diagram coordinates lands on, using the same
 * hit areas as the desktop diagram: test points (the dot or its label)
 * first, because they are drawn on top, then parts. The VR panel draws the
 * diagram as an image, so it uses this to turn a controller ray into a click.
 */
export function hitTest(layout: SchematicLayout, station: StationDefinition, x: number, y: number): SchematicHit {
  for (const tp of layout.testPoints) {
    const dx = x - tp.x;
    const dy = y - tp.y;
    if (dx * dx + dy * dy <= 13 * 13) return { kind: 'testPoint', id: tp.id };
    const label = labelBox(station, tp.id);
    if (dx >= 4 && dx <= 4 + label.w && dy >= 4 && dy <= 4 + label.h) return { kind: 'testPoint', id: tp.id };
  }
  for (const part of layout.parts) {
    const { w, h } = partBox(part);
    if (Math.abs(x - part.x) <= w / 2 && Math.abs(y - part.y) <= h / 2) return { kind: 'part', id: part.id };
  }
  return null;
}

/** What a controller box shows: its sensor's reading, or the fault it reports. */
export function controllerReading(value: number | null | undefined, unit: string): string {
  return value === null || value === undefined ? 'SENSOR FAULT' : `${value.toFixed(1)} ${unit}`;
}
