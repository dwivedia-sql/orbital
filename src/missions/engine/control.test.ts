import { describe, expect, it } from 'vitest';
import { GROUND, type Netlist } from '../../simulation/circuit';
import type { CabinAir, ControllerSpec, StationConfig, StationDefinition } from '../types';
import { getPart, readBands } from './parts';
import { simulateStation, thermostat } from './simulate';
import { builtConfig } from './station';

/**
 * A toy station for the engine's sensor and controller support. Its
 * "sensor" is a source whose voltage equals the cabin temperature, so
 * the controller reads the air exactly unless a fault scales it.
 */
const CONTROL: ControllerSpec = { relay: 'K1', sensor: 'T', onAbove: 24, offBelow: 22 };

const TOY: StationDefinition = {
  slots: {
    BAT: { id: 'BAT', tag: 'Battery', name: 'Battery', role: '', terminals: ['tp1', GROUND], partKind: null, nominalPartId: null },
    CB1: { id: 'CB1', tag: 'Main breaker', name: 'Main breaker', role: '', terminals: ['tp1', 'tp2'], partKind: null, nominalPartId: null },
    K1: { id: 'K1', tag: 'Relay', name: 'Relay', role: '', terminals: ['tp2', 'tp3'], partKind: null, nominalPartId: null },
    PUMP: {
      id: 'PUMP', tag: 'Pump', name: 'Pump', role: '', terminals: ['tp3', GROUND], partKind: 'fan-motor', nominalPartId: 'mod-fan',
      load: { system: 'Cooling', minVolts: 20, maxVolts: 30, nominalVolts: 28, statusLabel: 'Pump', panelLabel: 'Pump', controlledBy: 'K1' },
    },
  },
  slotOrder: ['BAT', 'CB1', 'K1', 'PUMP'],
  loadIds: ['PUMP'],
  switchIds: ['CB1'],
  connectorIds: [],
  fuseIds: [],
  testPoints: [],
  mainBreaker: 'CB1',
  supplyVolts: 28,
  batteryInternalOhms: 0.05,
  nodes: { battery: 'tp1', bus: 'tp2' },
  branch: { node: 'tp3', name: 'Pump feed', screenName: 'PUMP', okVolts: [26, 29] },
  locker: [],
  sensors: [
    {
      id: 'T', label: 'Thermostat', unit: '°C', tolerance: 1,
      // The controller is powered from the bus: no bus, no reading.
      reads: (s) => ((s.voltages.get('tp2') ?? 0) > 5 ? (s.voltages.get('sense') ?? 0) : null),
      truth: (air) => air.tempC,
    },
  ],
  controllers: [CONTROL],
  nominalConfig: () => builtConfig(TOY),
  buildNetlist: (config: StationConfig, air: CabinAir): Netlist => ({
    elements: [
      { id: 'BAT', kind: 'source', a: 'bat', b: GROUND, volts: 28 },
      { id: 'R_INT', kind: 'resistor', a: 'bat', b: 'tp1', ohms: 0.05 },
      { id: 'CB1', kind: 'switch', a: 'tp1', b: 'tp2', closed: config.switches.CB1 === true, contactOhms: 0.003 },
      { id: 'K1', kind: 'switch', a: 'tp2', b: 'tp3', closed: config.switches.K1 === true, contactOhms: 0.003 },
      { id: 'PUMP', kind: 'load', a: 'tp3', b: GROUND, ohms: 16 },
      { id: 'T', kind: 'source', a: 'sense', b: GROUND, volts: air.tempC * (config.faults.T?.scale ?? 1) },
    ],
  }),
};

const air = (tempC: number): CabinAir => ({ co2ppm: 4000, tempC });
const withRelay = (closed: boolean): StationConfig => ({ ...TOY.nominalConfig(), switches: { CB1: true, K1: closed } });

describe('thermostat', () => {
  it('closes at the top of its band, opens at the bottom, and holds in between', () => {
    expect(thermostat(CONTROL, 24, false)).toBe(true);
    expect(thermostat(CONTROL, 23, true)).toBe(true);
    expect(thermostat(CONTROL, 23, false)).toBe(false);
    expect(thermostat(CONTROL, 22, true)).toBe(false);
  });

  it('opens the relay when it has no reading', () => {
    expect(thermostat(CONTROL, null, true)).toBe(false);
  });
});

describe('a station with a sensor and a controller', () => {
  it('switches the relay on when hot and solves the circuit again', () => {
    const snap = simulateStation(TOY, TOY.nominalConfig(), air(27));
    expect(snap.config.switches.K1).toBe(true);
    expect(snap.status.loads.PUMP!.state).toBe('nominal');
    expect(snap.status.sensors.T).toMatchObject({ value: 27, truth: 27, accurate: true });
    expect(snap.status.restored).toBe(true);
    expect(snap.air.tempC).toBe(27);
  });

  it('calls a load its controller switched off "standby", and that counts as working', () => {
    const snap = simulateStation(TOY, withRelay(false), air(21));
    expect(snap.config.switches.K1).toBe(false);
    expect(snap.status.loads.PUMP!.state).toBe('standby');
    expect(snap.status.restored).toBe(true);
  });

  it('keeps the relay where it was inside the dead band', () => {
    expect(simulateStation(TOY, withRelay(true), air(23)).config.switches.K1).toBe(true);
    expect(simulateStation(TOY, withRelay(false), air(23)).config.switches.K1).toBe(false);
  });

  it('is not restored while a sensor reads wrong, even if every load is fine', () => {
    const config = { ...TOY.nominalConfig(), faults: { T: { scale: 0.5 } } };
    const snap = simulateStation(TOY, config, air(30));
    expect(snap.status.sensors.T!.value).toBe(15);
    expect(snap.status.sensors.T!.accurate).toBe(false);
    expect(snap.status.loads.PUMP!.state).toBe('standby');
    expect(snap.status.restored).toBe(false);
  });

  it('shows a dead feed as no power, not standby, and opens the relay with no reading', () => {
    const snap = simulateStation(TOY, { ...withRelay(true), switches: { CB1: false, K1: true } }, air(27));
    expect(snap.config.switches.K1).toBe(false);
    expect(snap.status.sensors.T!.value).toBeNull();
    expect(snap.status.loads.PUMP!.state).toBe('offline');
  });
});

describe('resistor color bands', () => {
  it('spells out the value for small and large resistors', () => {
    expect(readBands(getPart('res-1r0'))).toBe('Brown, black, gold, gold = 1, 0, ×0.1, ±5%');
    expect(readBands(getPart('res-10r'))).toBe('Brown, black, black, gold = 1, 0, ×1, ±5%');
    expect(readBands(getPart('mod-fan'))).toBeNull();
  });
});
