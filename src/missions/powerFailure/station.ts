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
    id: 'BAT', tag: 'Battery', name: 'Battery',
    role: 'Stores energy from the solar panels outside. Supplies 28 V.',
    terminals: ['tp1', GROUND], partKind: null, nominalPartId: null,
  },
  CB1: {
    id: 'CB1', tag: 'Main breaker', name: 'Main breaker',
    role: 'Main power switch for the whole panel. Turn it off before you replace anything.',
    terminals: ['tp1', 'tp2'], partKind: null, nominalPartId: null,
  },
  F1: {
    id: 'F1', tag: 'Main fuse', name: 'Main fuse',
    role: 'Cuts all power if the current gets too high.',
    terminals: ['tp2', 'tp3'], partKind: 'fuse', nominalPartId: 'fuse-10a', harnessRatingAmps: 12,
  },
  SW_COM: {
    id: 'SW_COM', tag: 'Radio switch', name: 'Radio switch',
    role: 'Turns the radio on and off.',
    terminals: ['tp3', 'tp4'], partKind: 'switch', nominalPartId: 'sw-spst',
  },
  COMMS: {
    id: 'COMMS', tag: 'Radio', name: 'Radio to Earth',
    role: 'Radio link to Earth.',
    terminals: ['tp4', GROUND], partKind: 'comms-unit', nominalPartId: 'mod-comms',
    load: { system: 'Communications', minVolts: 20, maxVolts: 30, nominalVolts: 28 },
  },
  SW_HAB: {
    id: 'SW_HAB', tag: 'Habitat switch', name: 'Habitat B switch',
    role: 'Turns power to Habitat B on and off.',
    terminals: ['tp3', 'tp5'], partKind: 'switch', nominalPartId: 'sw-spst',
  },
  F2: {
    id: 'F2', tag: 'Habitat fuse', name: 'Habitat B fuse',
    role: 'Cuts power to Habitat B if the current gets too high.',
    terminals: ['tp5', 'tp6'], partKind: 'fuse', nominalPartId: 'fuse-5a', harnessRatingAmps: 6,
  },
  R_LIM: {
    id: 'R_LIM', tag: 'Resistor', name: 'Dropping resistor',
    role: 'Lowers 28 V to the 24 V the habitat equipment needs. Should be 1.0 Ω.',
    terminals: ['tp6', 'tp7'], partKind: 'resistor', nominalPartId: 'res-1r0',
  },
  J1: {
    id: 'J1', tag: 'Lights plug', name: 'Lights plug',
    role: 'Plug that connects the lights.',
    terminals: ['tp7', 'tp8'], partKind: 'connector', nominalPartId: 'conn-circ',
  },
  J2: {
    id: 'J2', tag: 'Fan plug', name: 'Fan plug',
    role: 'Plug that connects the CO₂ scrubber fan.',
    terminals: ['tp7', 'tp9'], partKind: 'connector', nominalPartId: 'conn-circ',
  },
  LIGHT: {
    id: 'LIGHT', tag: 'Lights', name: 'Cabin lights',
    role: 'Lights the control room.',
    terminals: ['tp8', GROUND], partKind: 'lighting-module', nominalPartId: 'mod-light',
    load: { system: 'Lighting', minVolts: 22, maxVolts: 26, nominalVolts: 24 },
  },
  FAN: {
    id: 'FAN', tag: 'Fan', name: 'CO₂ scrubber fan',
    role: 'Pushes cabin air through the CO₂ filters.',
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
  { id: 'tp1', label: 'Point 1', description: 'Battery terminal' },
  { id: 'tp2', label: 'Point 2', description: 'After the main breaker' },
  { id: 'tp3', label: 'Point 3', description: 'Main bus' },
  { id: 'tp4', label: 'Point 4', description: 'Comms feed' },
  { id: 'tp5', label: 'Point 5', description: 'After the habitat switch' },
  { id: 'tp6', label: 'Point 6', description: 'Feeder, after F2' },
  { id: 'tp7', label: 'Point 7', description: 'Habitat bus' },
  { id: 'tp8', label: 'Point 8', description: 'Lighting feed' },
  { id: 'tp9', label: 'Point 9', description: 'Scrubber feed' },
  { id: GROUND, label: 'Ground', description: 'Return wire, 0 V reference' },
];

/** A part's name for the middle of a sentence: "the resistor", "the habitat fuse". */
export function thePart(slot: SlotId, capital = false): string {
  return `${capital ? 'The' : 'the'} ${SLOTS[slot].tag.toLowerCase()}`;
}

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
