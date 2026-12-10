import { GROUND, type CircuitElement, type Netlist, type NodeId, type Solution } from '../../simulation/circuit';
import { getPart } from '../engine/parts';
import { builtConfig, ratedOhms as stationRatedOhms, testPointLabel as stationTestPointLabel, thePart as stationThePart } from '../engine/station';
import type { CabinAir, SlotInfo, StationConfig, StationDefinition, TestPoint } from '../types';

/**
 * The control room's cooling loop, as a ladder:
 *
 *   BAT ─ CB-1 ─ F1 ─┬─ MAIN BUS ── F3 ── K1 (relay) ── J3 ──┐
 *                    │                                     PUMP
 *                  R-REF 10 kΩ                               │
 *                    │                                       │
 *                SENSE (Point 7) ──▶ thermostat ┄┄ drives K1 │
 *                    │                                       │
 *                   J4                                       │
 *                    │                                       │
 *                  TH1 (thermistor)                          │
 *                    │                                       │
 *   GND ─────────────┴───────────────────────────────────────┘
 *
 * R-REF and the thermistor are a voltage divider. The thermistor's
 * resistance falls as the cabin warms, so the voltage at the sense point
 * falls too. The thermostat turns that voltage back into a temperature
 * and closes the pump relay when the cabin is too warm.
 *
 * The thermostat never sees the room. It only sees Point 7, so anything
 * that changes the divider (a corroded plug, a drifted sensor, the wrong
 * resistor) changes what it believes.
 */

export const SUPPLY_VOLTS = 28;
export const BATTERY_INTERNAL_OHMS = 0.05;

/** The thermistor's datasheet: 10 kΩ at 25 °C, B = 3950 K. */
export const THERMISTOR = { r25: 10_000, beta: 3950, t25K: 298.15 } as const;
/** The reference resistor the thermostat assumes is fitted. */
export const R_REF_OHMS = 10_000;

/** A healthy thermistor's resistance at a temperature, in ohms. */
export function thermistorOhms(tempC: number): number {
  return THERMISTOR.r25 * Math.exp(THERMISTOR.beta * (1 / (tempC + 273.15) - 1 / THERMISTOR.t25K));
}

/** The temperature a thermistor resistance means, in °C. */
export function tempFromOhms(ohms: number): number {
  return 1 / (Math.log(ohms / THERMISTOR.r25) / THERMISTOR.beta + 1 / THERMISTOR.t25K) - 273.15;
}

/** What Point 7 should read in a healthy divider at this temperature and bus voltage. */
export function expectedSenseVolts(tempC: number, busVolts: number): number {
  const rt = thermistorOhms(tempC);
  return (busVolts * rt) / (R_REF_OHMS + rt);
}

/**
 * The thermostat's reading. It compares Point 7 with the main bus (so a
 * sagging battery does not fool it), works out the thermistor resistance
 * that would give that share, and looks up the temperature. Readings at
 * the ends of the range mean an open or shorted sensor, not a real room.
 */
export function thermostatReading(solution: Solution): number | null {
  const bus = solution.voltages.get('tp3') ?? 0;
  const sense = solution.voltages.get('tp7') ?? 0;
  if (bus < 5) return null;
  const share = sense / bus;
  if (share < 0.02 || share > 0.98) return null;
  return tempFromOhms((R_REF_OHMS * share) / (1 - share));
}

export const THERMOSTAT = { onAbove: 24, offBelow: 22 } as const;

export type SlotId = 'BAT' | 'CB1' | 'F1' | 'F3' | 'K1' | 'J3' | 'PUMP' | 'R_REF' | 'J4' | 'TH1';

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
  F3: {
    id: 'F3', tag: 'Cooling fuse', name: 'Cooling fuse',
    role: 'Cuts power to the pump if the current gets too high.',
    terminals: ['tp3', 'tp4'], partKind: 'fuse', nominalPartId: 'fuse-5a', harnessRatingAmps: 6,
  },
  K1: {
    id: 'K1', tag: 'Pump relay', name: 'Pump relay',
    role: 'A switch the thermostat works, not you. It closes to run the pump when the cabin is warm.',
    terminals: ['tp4', 'tp5'], partKind: 'relay', nominalPartId: 'relay-10a',
  },
  J3: {
    id: 'J3', tag: 'Pump plug', name: 'Pump plug',
    role: 'Plug that connects the coolant pump.',
    terminals: ['tp5', 'tp6'], partKind: 'connector', nominalPartId: 'conn-circ',
  },
  PUMP: {
    id: 'PUMP', tag: 'Pump', name: 'Coolant pump',
    role: 'Pushes cold coolant through the plates behind the consoles, which cools the cabin air.',
    terminals: ['tp6', GROUND], partKind: 'pump-motor', nominalPartId: 'mod-pump',
    load: {
      system: 'Thermal control', minVolts: 24, maxVolts: 30, nominalVolts: 28,
      statusLabel: 'Coolant pump', panelLabel: 'Pump', controlledBy: 'K1',
    },
  },
  R_REF: {
    id: 'R_REF', tag: 'Reference resistor', name: 'Reference resistor',
    role: 'A fixed 10 kΩ resistor. It shares the bus voltage with the thermistor, so the voltage between them follows the temperature.',
    terminals: ['tp3', 'tp7'], partKind: 'resistor', nominalPartId: 'res-10k',
  },
  J4: {
    id: 'J4', tag: 'Sensor plug', name: 'Sensor plug',
    role: 'Plug that connects the temperature sensor.',
    terminals: ['tp7', 'tp8'], partKind: 'connector', nominalPartId: 'conn-circ',
  },
  TH1: {
    id: 'TH1', tag: 'Thermistor', name: 'Temperature sensor (thermistor)',
    role: 'A resistor that changes with temperature: 10 kΩ at 25 °C, less when warmer, more when colder.',
    terminals: ['tp8', GROUND], partKind: 'thermistor', nominalPartId: 'ntc-10k',
  },
};

export const SLOT_ORDER: SlotId[] = ['BAT', 'CB1', 'F1', 'F3', 'K1', 'J3', 'PUMP', 'R_REF', 'J4', 'TH1'];

export const TEST_POINTS: TestPoint[] = [
  { id: 'tp1', label: 'Point 1', description: 'Battery terminal' },
  { id: 'tp2', label: 'Point 2', description: 'After the main breaker' },
  { id: 'tp3', label: 'Point 3', description: 'Main bus' },
  { id: 'tp4', label: 'Point 4', description: 'Cooling feed, after F3' },
  { id: 'tp5', label: 'Point 5', description: 'After the pump relay' },
  { id: 'tp6', label: 'Point 6', description: 'Pump feed' },
  { id: 'tp7', label: 'Point 7', description: 'Sense point: what the thermostat reads' },
  { id: 'tp8', label: 'Point 8', description: 'Thermistor' },
  { id: GROUND, label: 'Ground', description: 'Return wire, 0 V reference' },
];

const CONTACT_OHMS = { relay: 0.02, connector: 0.004, fuse: 0.01, breaker: 0.003 } as const;

/** Derives the solver's netlist from the station configuration and the cabin air the thermistor sits in. */
export function buildNetlist(config: StationConfig, air: CabinAir): Netlist {
  const fault = (slot: SlotId) => config.faults[slot];
  const ohmsOf = (slot: SlotId) => fault(slot)?.ohms ?? getPart(config.installed[slot]!).ohms!;
  const ends = (slot: SlotId) => ({ a: SLOTS[slot].terminals[0], b: SLOTS[slot].terminals[1] });

  const fuse = (slot: 'F1' | 'F3'): CircuitElement => ({
    id: slot, kind: 'fuse', ...ends(slot),
    ratingAmps: getPart(config.installed[slot]!).ratingAmps!,
    blown: config.blownFuses.includes(slot) || fault(slot)?.open === true,
    ohms: CONTACT_OHMS.fuse,
  });
  const connector = (slot: 'J3' | 'J4'): CircuitElement => ({
    id: slot, kind: 'connector', ...ends(slot),
    connected: config.connectors[slot] === true && fault(slot)?.open !== true,
    ohms: fault(slot)?.ohms ?? CONTACT_OHMS.connector,
  });
  // A cracked thermistor is open: modeled as a resistance far past what the ohmmeter can read.
  const th1 = fault('TH1')?.open
    ? 1e12
    : (fault('TH1')?.ohms ?? thermistorOhms(air.tempC)) * (fault('TH1')?.scale ?? 1);

  return {
    elements: [
      { id: 'BAT', kind: 'source', a: 'bat', b: GROUND, volts: SUPPLY_VOLTS },
      { id: 'R_INT', kind: 'resistor', a: 'bat', b: 'tp1', ohms: BATTERY_INTERNAL_OHMS },
      { id: 'CB1', kind: 'switch', ...ends('CB1'), closed: config.switches.CB1 === true, contactOhms: CONTACT_OHMS.breaker },
      fuse('F1'),
      fuse('F3'),
      {
        id: 'K1', kind: 'switch', ...ends('K1'),
        closed: config.switches.K1 === true && fault('K1')?.open !== true,
        contactOhms: fault('K1')?.contactOhms ?? CONTACT_OHMS.relay,
      },
      connector('J3'),
      { id: 'PUMP', kind: 'load', ...ends('PUMP'), ohms: ohmsOf('PUMP') },
      { id: 'R_REF', kind: 'resistor', ...ends('R_REF'), ohms: ohmsOf('R_REF') },
      connector('J4'),
      { id: 'TH1', kind: 'resistor', ...ends('TH1'), ohms: th1 },
    ],
  };
}

export const STATION: StationDefinition = {
  slots: SLOTS,
  slotOrder: SLOT_ORDER,
  loadIds: ['PUMP'],
  switchIds: ['CB1'],
  connectorIds: ['J3', 'J4'],
  fuseIds: ['F1', 'F3'],
  testPoints: TEST_POINTS,
  mainBreaker: 'CB1',
  supplyVolts: SUPPLY_VOLTS,
  batteryInternalOhms: BATTERY_INTERNAL_OHMS,
  nodes: { battery: 'tp1', bus: 'tp3' },
  // The power side is healthy in every Mission 02 fault, so the room's screens show it as fine: the problem is information.
  branch: { node: 'tp4', name: 'Cooling feed', screenName: 'COOL FEED', okVolts: [26, 29] },
  locker: ['res-4k7', 'res-10k', 'res-22k', 'ntc-10k', 'relay-10a', 'fuse-5a', 'fuse-10a', 'conn-circ', 'mod-pump'],
  sensors: [
    { id: 'TEMP', label: 'Thermostat', unit: '°C', tolerance: 1, reads: thermostatReading, truth: (air) => air.tempC },
  ],
  controllers: [{ relay: 'K1', sensor: 'TEMP', ...THERMOSTAT }],
  nominalConfig: () => builtConfig(STATION),
  buildNetlist,
};

export const nominalConfig = (): StationConfig => builtConfig(STATION);
export const thePart = (slot: string, capital = false) => stationThePart(STATION, slot, capital);
export const testPointLabel = (node: NodeId) => stationTestPointLabel(STATION, node);
export const ratedOhms = (slot: string) => stationRatedOhms(STATION, slot);
