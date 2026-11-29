import { GROUND, type CircuitElement, type Netlist, type NodeId } from '../../simulation/circuit';
import { getPart, type PartKind } from './parts';

/**
 * Habitat Module B power distribution, as a ladder:
 *
 *   BAT ─ CB-1 ─ F1 ─┬─ MAIN BUS ──────── SW-HAB ─ F2 ─ R-LIM ─┬─ HAB BUS ──┐
 *                    │                                         │            │
 *                  SW-COM                                     J1           J2
 *                    │                                         │            │
 *                  COMMS                                     LIGHT         FAN
 *                    │                                         │            │
 *   GND ─────────────┴─────────────────────────────────────────┴────────────┘
 *
 * R-LIM is a dropping resistor: it lowers the 28 V main bus to the ~24 V
 * the habitat loads are rated for. (Real stations use DC-DC converters;
 * a resistor keeps Ohm's law visible to the student.)
 */

export const SUPPLY_VOLTS = 28;
export const BATTERY_INTERNAL_OHMS = 0.05;

export type SlotId =
  | 'BAT' | 'CB1' | 'F1' | 'SW_COM' | 'COMMS'
  | 'SW_HAB' | 'F2' | 'R_LIM' | 'J1' | 'J2' | 'LIGHT' | 'FAN';

export type LoadId = 'LIGHT' | 'FAN' | 'COMMS';
export type SwitchId = 'CB1' | 'SW_COM' | 'SW_HAB';
export type ConnectorId = 'J1' | 'J2';

export interface LoadSpec {
  system: string;
  minVolts: number;
  maxVolts: number;
  nominalVolts: number;
}

export interface SlotInfo {
  id: SlotId;
  tag: string;
  name: string;
  role: string;
  terminals: [NodeId, NodeId];
  /** Part family the slot accepts, or null when not field-serviceable. */
  partKind: PartKind | null;
  /** The part the station was built with. */
  nominalPartId: string | null;
  load?: LoadSpec;
  /** Ampacity of the wiring a fuse protects. A larger fuse is a code violation. */
  harnessRatingAmps?: number;
}

export const SLOTS: Record<SlotId, SlotInfo> = {
  BAT: {
    id: 'BAT', tag: 'BAT-1', name: 'Battery bank',
    role: 'Li-ion storage charged by the vertical solar arrays. 28.0 V open-circuit, 0.05 Ω internal resistance.',
    terminals: ['tp1', GROUND], partKind: null, nominalPartId: null,
  },
  CB1: {
    id: 'CB1', tag: 'CB-1', name: 'Main breaker',
    role: 'Isolates the whole panel from the battery. Open it before servicing anything.',
    terminals: ['tp1', 'tp2'], partKind: null, nominalPartId: null,
  },
  F1: {
    id: 'F1', tag: 'F1', name: 'Main fuse',
    role: 'Protects the main bus wiring from overcurrent.',
    terminals: ['tp2', 'tp3'], partKind: 'fuse', nominalPartId: 'fuse-10a', harnessRatingAmps: 12,
  },
  SW_COM: {
    id: 'SW_COM', tag: 'SW-COM', name: 'Comms branch switch',
    role: 'Enables the communications relay branch.',
    terminals: ['tp3', 'tp4'], partKind: 'switch', nominalPartId: 'sw-spst',
  },
  COMMS: {
    id: 'COMMS', tag: 'COMMS', name: 'Comms relay',
    role: 'Earth uplink and station telemetry relay.',
    terminals: ['tp4', GROUND], partKind: 'comms-unit', nominalPartId: 'mod-comms',
    load: { system: 'Communications', minVolts: 20, maxVolts: 30, nominalVolts: 28 },
  },
  SW_HAB: {
    id: 'SW_HAB', tag: 'SW-HAB', name: 'Habitat feeder switch',
    role: 'Enables the feeder to Habitat Module B.',
    terminals: ['tp3', 'tp5'], partKind: 'switch', nominalPartId: 'sw-spst',
  },
  F2: {
    id: 'F2', tag: 'F2', name: 'Habitat feeder fuse',
    role: 'Protects the habitat feeder wiring from overcurrent.',
    terminals: ['tp5', 'tp6'], partKind: 'fuse', nominalPartId: 'fuse-5a', harnessRatingAmps: 6,
  },
  R_LIM: {
    id: 'R_LIM', tag: 'R-LIM', name: 'Dropping resistor',
    role: 'Drops the 28 V main bus to the 24 V habitat bus. Rated 1.0 Ω.',
    terminals: ['tp6', 'tp7'], partKind: 'resistor', nominalPartId: 'res-1r0',
  },
  J1: {
    id: 'J1', tag: 'J1', name: 'Lighting connector',
    role: 'Harness connector feeding the cabin lighting array.',
    terminals: ['tp7', 'tp8'], partKind: 'connector', nominalPartId: 'conn-circ',
  },
  J2: {
    id: 'J2', tag: 'J2', name: 'Scrubber connector',
    role: 'Harness connector feeding the CO₂ scrubber fan.',
    terminals: ['tp7', 'tp9'], partKind: 'connector', nominalPartId: 'conn-circ',
  },
  LIGHT: {
    id: 'LIGHT', tag: 'LIGHT', name: 'Cabin lighting array',
    role: 'Primary illumination for the control room.',
    terminals: ['tp8', GROUND], partKind: 'lighting-module', nominalPartId: 'mod-light',
    load: { system: 'Lighting', minVolts: 22, maxVolts: 26, nominalVolts: 24 },
  },
  FAN: {
    id: 'FAN', tag: 'FAN', name: 'CO₂ scrubber fan',
    role: 'Moves cabin air through the CO₂ sorbent beds.',
    terminals: ['tp9', GROUND], partKind: 'fan-motor', nominalPartId: 'mod-fan',
    load: { system: 'Life support', minVolts: 21, maxVolts: 26, nominalVolts: 24 },
  },
};

export const SLOT_ORDER: SlotId[] = [
  'BAT', 'CB1', 'F1', 'SW_COM', 'COMMS', 'SW_HAB', 'F2', 'R_LIM', 'J1', 'J2', 'LIGHT', 'FAN',
];
export const LOAD_IDS: LoadId[] = ['LIGHT', 'FAN', 'COMMS'];

export interface TestPoint {
  id: NodeId;
  label: string;
  description: string;
}

export const TEST_POINTS: TestPoint[] = [
  { id: 'tp1', label: 'TP1', description: 'Battery terminal' },
  { id: 'tp2', label: 'TP2', description: 'Downstream of CB-1' },
  { id: 'tp3', label: 'TP3', description: 'Main bus' },
  { id: 'tp4', label: 'TP4', description: 'Comms feed' },
  { id: 'tp5', label: 'TP5', description: 'Feeder, after SW-HAB' },
  { id: 'tp6', label: 'TP6', description: 'Feeder, after F2' },
  { id: 'tp7', label: 'TP7', description: 'Habitat bus' },
  { id: 'tp8', label: 'TP8', description: 'Lighting feed' },
  { id: 'tp9', label: 'TP9', description: 'Scrubber feed' },
  { id: GROUND, label: 'GND', description: 'Return bus, 0 V reference' },
];

export function testPointLabel(node: NodeId): string {
  return TEST_POINTS.find((t) => t.id === node)?.label ?? node;
}

/** Hidden degradation applied to one slot by a fault scenario. */
export interface FaultOverride {
  ohms?: number;
  contactOhms?: number;
  open?: boolean;
}

/** Everything about the station that can change during a mission. */
export interface StationConfig {
  installed: Partial<Record<SlotId, string>>;
  switches: Record<SwitchId, boolean>;
  connectors: Record<ConnectorId, boolean>;
  blownFuses: SlotId[];
  faults: Partial<Record<SlotId, FaultOverride>>;
}

export function nominalConfig(): StationConfig {
  const installed: Partial<Record<SlotId, string>> = {};
  for (const id of SLOT_ORDER) {
    const partId = SLOTS[id].nominalPartId;
    if (partId) installed[id] = partId;
  }
  return {
    installed,
    switches: { CB1: true, SW_COM: true, SW_HAB: true },
    connectors: { J1: true, J2: true },
    blownFuses: [],
    faults: {},
  };
}

const CONTACT_OHMS = { switch: 0.003, connector: 0.004, fuse: 0.01 } as const;

/** Derives the solver's netlist from the station configuration. */
export function buildNetlist(config: StationConfig): Netlist {
  const ohmsOf = (slot: SlotId) => getPart(config.installed[slot]!).ohms!;
  const fault = (slot: SlotId) => config.faults[slot];

  const fuse = (slot: 'F1' | 'F2'): CircuitElement => ({
    id: slot, kind: 'fuse', a: SLOTS[slot].terminals[0], b: SLOTS[slot].terminals[1],
    ratingAmps: getPart(config.installed[slot]!).ratingAmps!,
    blown: config.blownFuses.includes(slot) || fault(slot)?.open === true,
    ohms: CONTACT_OHMS.fuse,
  });
  const sw = (slot: SwitchId): CircuitElement => ({
    id: slot, kind: 'switch', a: SLOTS[slot].terminals[0], b: SLOTS[slot].terminals[1],
    closed: config.switches[slot] && fault(slot)?.open !== true,
    contactOhms: fault(slot)?.contactOhms ?? CONTACT_OHMS.switch,
  });
  const connector = (slot: ConnectorId): CircuitElement => ({
    id: slot, kind: 'connector', a: SLOTS[slot].terminals[0], b: SLOTS[slot].terminals[1],
    connected: config.connectors[slot] && fault(slot)?.open !== true,
    ohms: fault(slot)?.ohms ?? CONTACT_OHMS.connector,
  });
  const load = (slot: LoadId): CircuitElement => ({
    id: slot, kind: 'load', a: SLOTS[slot].terminals[0], b: SLOTS[slot].terminals[1],
    ohms: fault(slot)?.ohms ?? ohmsOf(slot),
  });

  return {
    elements: [
      { id: 'BAT', kind: 'source', a: 'bat', b: GROUND, volts: SUPPLY_VOLTS },
      { id: 'R_INT', kind: 'resistor', a: 'bat', b: 'tp1', ohms: BATTERY_INTERNAL_OHMS },
      sw('CB1'),
      fuse('F1'),
      sw('SW_COM'),
      load('COMMS'),
      sw('SW_HAB'),
      fuse('F2'),
      { id: 'R_LIM', kind: 'resistor', a: 'tp6', b: 'tp7', ohms: fault('R_LIM')?.ohms ?? ohmsOf('R_LIM') },
      connector('J1'),
      connector('J2'),
      load('LIGHT'),
      load('FAN'),
    ],
  };
}

/** The resistance a slot is supposed to have when healthy and correctly fitted. */
export function ratedOhms(slot: SlotId): number | null {
  const partId = SLOTS[slot].nominalPartId;
  if (!partId) return null;
  return getPart(partId).ohms ?? null;
}
