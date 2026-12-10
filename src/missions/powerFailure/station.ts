import { GROUND, type CircuitElement, type Netlist, type NodeId } from '../../simulation/circuit';
import { getPart } from '../engine/parts';
import { builtConfig, ratedOhms as stationRatedOhms, testPointLabel as stationTestPointLabel, thePart as stationThePart } from '../engine/station';
import type { SlotInfo, StationConfig, StationDefinition, TestPoint } from '../types';

export type { FaultOverride, StationConfig } from '../types';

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

export const SLOTS: Record<SlotId, SlotInfo & { id: SlotId }> = {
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
    load: { system: 'Communications', minVolts: 20, maxVolts: 30, nominalVolts: 28, statusLabel: 'Comms', panelLabel: 'Radio' },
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
    load: { system: 'Lighting', minVolts: 22, maxVolts: 26, nominalVolts: 24, statusLabel: 'Lights', panelLabel: 'Lights' },
  },
  FAN: {
    id: 'FAN', tag: 'Fan', name: 'CO₂ scrubber fan',
    role: 'Pushes cabin air through the CO₂ filters.',
    terminals: ['tp9', GROUND], partKind: 'fan-motor', nominalPartId: 'mod-fan',
    load: { system: 'Life support', minVolts: 21, maxVolts: 26, nominalVolts: 24, statusLabel: 'CO₂ scrubber', panelLabel: 'CO₂ fan' },
  },
};

export const SLOT_ORDER: SlotId[] = [
  'BAT', 'CB1', 'F1', 'SW_COM', 'COMMS', 'SW_HAB', 'F2', 'R_LIM', 'J1', 'J2', 'LIGHT', 'FAN',
];
export const LOAD_IDS: LoadId[] = ['LIGHT', 'FAN', 'COMMS'];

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

const CONTACT_OHMS = { switch: 0.003, connector: 0.004, fuse: 0.01 } as const;

/** Derives the solver's netlist from the station configuration. */
export function buildNetlist(config: StationConfig): Netlist {
  const ohmsOf = (slot: SlotId) => getPart(config.installed[slot]!).ohms!;
  const fault = (slot: SlotId) => config.faults[slot];
  const switchOn = (slot: SwitchId) => config.switches[slot] === true;
  const plugged = (slot: ConnectorId) => config.connectors[slot] === true;

  const fuse = (slot: 'F1' | 'F2'): CircuitElement => ({
    id: slot, kind: 'fuse', a: SLOTS[slot].terminals[0], b: SLOTS[slot].terminals[1],
    ratingAmps: getPart(config.installed[slot]!).ratingAmps!,
    blown: config.blownFuses.includes(slot) || fault(slot)?.open === true,
    ohms: CONTACT_OHMS.fuse,
  });
  const sw = (slot: SwitchId): CircuitElement => ({
    id: slot, kind: 'switch', a: SLOTS[slot].terminals[0], b: SLOTS[slot].terminals[1],
    closed: switchOn(slot) && fault(slot)?.open !== true,
    contactOhms: fault(slot)?.contactOhms ?? CONTACT_OHMS.switch,
  });
  const connector = (slot: ConnectorId): CircuitElement => ({
    id: slot, kind: 'connector', a: SLOTS[slot].terminals[0], b: SLOTS[slot].terminals[1],
    connected: plugged(slot) && fault(slot)?.open !== true,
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

export const STATION: StationDefinition = {
  slots: SLOTS,
  slotOrder: SLOT_ORDER,
  loadIds: LOAD_IDS,
  switchIds: ['CB1', 'SW_COM', 'SW_HAB'] satisfies SwitchId[],
  connectorIds: ['J1', 'J2'] satisfies ConnectorId[],
  fuseIds: ['F1', 'F2'],
  testPoints: TEST_POINTS,
  mainBreaker: 'CB1',
  supplyVolts: SUPPLY_VOLTS,
  batteryInternalOhms: BATTERY_INTERNAL_OHMS,
  nodes: { battery: 'tp1', bus: 'tp3' },
  branch: { node: 'tp7', name: 'Habitat bus', screenName: 'HAB BUS', okVolts: [22, 26] },
  locker: [
    'res-0r10', 'res-1r0', 'res-4r7', 'res-10r', 'fuse-2a', 'fuse-5a', 'fuse-10a', 'fuse-15a',
    'sw-spst', 'conn-circ', 'mod-light', 'mod-fan', 'mod-comms',
  ],
  nominalConfig: () => builtConfig(STATION),
  buildNetlist: (config) => buildNetlist(config),
};

// Mission 1's own shorthands for the helpers above, used by its hints, notes and debrief.
export const nominalConfig = (): StationConfig => builtConfig(STATION);
export const thePart = (slot: string, capital = false) => stationThePart(STATION, slot, capital);
export const testPointLabel = (node: NodeId) => stationTestPointLabel(STATION, node);
export const ratedOhms = (slot: string) => stationRatedOhms(STATION, slot);
