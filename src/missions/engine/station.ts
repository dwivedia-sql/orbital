import type { NodeId, SlotId, StationConfig, StationDefinition } from '../types';
import { getPart } from './parts';

/** A part's name for the middle of a sentence: "the resistor", "the habitat fuse". */
export function thePart(station: StationDefinition, slot: SlotId, capital = false): string {
  return `${capital ? 'The' : 'the'} ${station.slots[slot]!.tag.toLowerCase()}`;
}

export function testPointLabel(station: StationDefinition, node: NodeId): string {
  return station.testPoints.find((t) => t.id === node)?.label ?? node;
}

/** The slot whose two terminals match the probe pair, if any. */
export function slotAcross(station: StationDefinition, red?: NodeId, black?: NodeId): SlotId | null {
  if (!red || !black) return null;
  return (
    station.slotOrder.find((id) => {
      const [a, b] = station.slots[id]!.terminals;
      return (red === a && black === b) || (red === b && black === a);
    }) ?? null
  );
}

/** A plug the player unplugged and has not plugged back in, if any. */
export function unpluggedPlug(station: StationDefinition, config: StationConfig): SlotId | undefined {
  return station.connectorIds.find((id) => config.connectors[id] !== true);
}

/** The hint for a plug left unplugged: equipment behind it gets nothing, whatever else was fixed. */
export function replugHint(station: StationDefinition, slot: SlotId): { id: string; text: string } {
  return {
    id: 'replug',
    text: `${thePart(station, slot, true)} is still unplugged, so nothing behind it gets power. Click it on the diagram, then click Plug back in.`,
  };
}

/** The resistance a slot is supposed to have when healthy and correctly fitted. */
export function ratedOhms(station: StationDefinition, slot: SlotId): number | null {
  const partId = station.slots[slot]?.nominalPartId;
  if (!partId) return null;
  return getPart(partId).ohms ?? null;
}

/** The station as built: every slot fitted with its nominal part, switches closed, plugs mated. */
export function builtConfig(station: StationDefinition): StationConfig {
  const installed: Partial<Record<SlotId, string>> = {};
  for (const id of station.slotOrder) {
    const partId = station.slots[id]!.nominalPartId;
    if (partId) installed[id] = partId;
  }
  return {
    installed,
    switches: Object.fromEntries(station.switchIds.map((id) => [id, true])),
    connectors: Object.fromEntries(station.connectorIds.map((id) => [id, true])),
    blownFuses: [],
    faults: {},
  };
}
