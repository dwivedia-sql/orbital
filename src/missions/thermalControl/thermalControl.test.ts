import { beforeEach, describe, expect, it } from 'vitest';
import { measureResistance } from '../../simulation/circuit';
import { useMission } from '../../state/missionStore';
import { getScenario, startingAir } from '../engine/faults';
import { faultedConfig, simulateStation } from '../engine/simulate';
import type { CabinAir, StationConfig } from '../types';
import { THERMAL_CONTROL } from '.';
import { FAULT_SCENARIOS } from './faults';
import { expectedSenseVolts, STATION, thermistorOhms, thermostatReading } from './station';

const air = (tempC: number): CabinAir => ({ co2ppm: 2600, tempC });
const sim = (config: StationConfig, tempC: number) => simulateStation(STATION, config, air(tempC));
const v = (s: ReturnType<typeof sim>, node: string) => s.solution.voltages.get(node) ?? 0;
const started = (id: string) => {
  const scenario = getScenario(THERMAL_CONTROL, id);
  return simulateStation(STATION, faultedConfig(STATION, scenario), startingAir(THERMAL_CONTROL, scenario));
};
const fit = (config: StationConfig, slot: string, partId = STATION.slots[slot]!.nominalPartId!): StationConfig => {
  const faults = { ...config.faults };
  delete faults[slot];
  return { ...config, installed: { ...config.installed, [slot]: partId }, faults };
};

describe('healthy cooling loop', () => {
  it('follows the datasheet: 10 kΩ at 25 °C, about 8 kΩ at 30 °C', () => {
    expect(thermistorOhms(25)).toBeCloseTo(10_000, 0);
    expect(thermistorOhms(30)).toBeCloseTo(8_037, -1);
  });

  it('puts the thermistor’s share of the bus on Point 7, and the thermostat reads the room exactly', () => {
    const s = sim(STATION.nominalConfig(), 30);
    expect(v(s, 'tp7')).toBeCloseTo(expectedSenseVolts(30, v(s, 'tp3')), 3);
    expect(v(s, 'tp7')).toBeCloseTo(12.42, 1);
    expect(s.status.sensors.TEMP!.value).toBeCloseTo(30, 2);
  });

  it('runs the pump above 24 °C and leaves it on standby once the cabin is cool', () => {
    const hot = sim(STATION.nominalConfig(), 30);
    expect(hot.status.loads.PUMP!.state).toBe('nominal');
    expect(hot.status.loads.PUMP!.volts).toBeGreaterThan(27.5);
    const cool = sim(STATION.nominalConfig(), 21);
    expect(cool.status.loads.PUMP!.state).toBe('standby');
    expect(cool.status.restored).toBe(true);
  });

  it('reads the same temperature when the bus sags, because it compares Point 7 with the bus', () => {
    const solution = { voltages: new Map([['tp3', 24], ['tp7', expectedSenseVolts(30, 24)]]), currents: new Map(), floating: new Set<string>() };
    expect(thermostatReading(solution)).toBeCloseTo(30, 3);
  });
});

describe('Learn fault: corroded sensor plug', () => {
  const s = started('j4-corrosion');

  it('fools the thermostat into reading a cool cabin, so the pump never starts', () => {
    expect(s.air.tempC).toBe(30);
    expect(s.status.sensors.TEMP!.value).toBeCloseTo(17.6, 0);
    expect(s.status.loads.PUMP!.state).toBe('standby');
    expect(s.status.restored).toBe(false);
  });

  it('leaves the power side healthy: the cooling feed is a full 28 V', () => {
    expect(s.status.branchVolts).toBeGreaterThan(27.5);
  });

  it('shows about 7 V across a plug that should show almost none', () => {
    expect(v(s, 'tp7') - v(s, 'tp8')).toBeCloseTo(7, 0);
    expect(v(s, 'tp7')).toBeCloseTo(16.35, 1);
  });

  it('is fixed by a new plug, after which the thermostat reads the room and starts the pump', () => {
    const fixed = simulateStation(STATION, fit(s.config, 'J4'), s.air);
    expect(fixed.status.sensors.TEMP!.accurate).toBe(true);
    expect(fixed.status.loads.PUMP!.state).toBe('nominal');
    expect(fixed.status.restored).toBe(true);
  });
});

describe('every fault fools the thermostat in its own way', () => {
  it('reads too cold for extra resistance on the thermistor’s side', () => {
    for (const id of ['j4-corrosion', 'th1-drift']) {
      const s = started(id);
      expect(s.status.sensors.TEMP!.value!).toBeLessThan(s.air.tempC - 5);
    }
  });

  it('reads too hot when the reference resistor grows, and runs the pump in a cold cabin', () => {
    const s = started('rref-drift');
    expect(s.air.tempC).toBeLessThan(18);
    expect(s.status.sensors.TEMP!.value!).toBeGreaterThan(30);
    expect(s.status.loads.PUMP!.state).toBe('nominal');
  });

  it('reads the room correctly when the fault is in the relay, but the pump starves', () => {
    const s = started('k1-contacts');
    expect(s.status.sensors.TEMP!.accurate).toBe(true);
    expect(s.status.loads.PUMP!.state).toBe('undervoltage');
    expect(v(s, 'tp4') - v(s, 'tp5')).toBeGreaterThan(15);
  });

  it('shows SENSOR FAULT and the full bus at Point 7 when the thermistor breaks open', () => {
    const s = started('th1-open');
    expect(s.status.sensors.TEMP!.value).toBeNull();
    expect(v(s, 'tp7')).toBeCloseTo(v(s, 'tp3'), 2);
    expect(v(s, 'tp8')).toBeCloseTo(v(s, 'tp3'), 2);
  });

  it('measures each sensor part on its own with the power off, because the relay opens', () => {
    const s = started('rref-drift');
    const off = simulateStation(STATION, { ...s.config, switches: { ...s.config.switches, CB1: false } }, s.air);
    expect(off.config.switches.K1).toBe(false);
    const ohms = (a: string, b: string) => {
      const r = measureResistance(off.netlist, a, b);
      return r.kind === 'value' ? r.ohms : Infinity;
    };
    expect(ohms('tp3', 'tp7')).toBeCloseTo(22_000, -1);
    expect(ohms('tp8', 'gnd')).toBeCloseTo(thermistorOhms(s.air.tempC), -1);
  });
});

describe('repairs are decided by the solver', () => {
  const s = started('rref-drift');

  it('a 22 kΩ resistor in place of 10 kΩ still reads too hot', () => {
    expect(simulateStation(STATION, fit(s.config, 'R_REF', 'res-22k'), s.air).status.restored).toBe(false);
  });

  it('a 4.7 kΩ resistor reads too cold instead', () => {
    const wrong = simulateStation(STATION, fit(s.config, 'R_REF', 'res-4k7'), s.air);
    expect(wrong.status.sensors.TEMP!.value!).toBeLessThan(s.air.tempC - 5);
    expect(wrong.status.restored).toBe(false);
  });

  it('the 10 kΩ part restores it and the pump rests in the cold cabin', () => {
    const fixed = simulateStation(STATION, fit(s.config, 'R_REF', 'res-10k'), s.air);
    expect(fixed.status.restored).toBe(true);
    expect(fixed.status.loads.PUMP!.state).toBe('standby');
  });

  it('explains a sensor fault with what Point 7 and the thermostat read', () => {
    const start = started('j4-corrosion');
    const fixed = simulateStation(STATION, fit(start.config, 'J4'), start.air);
    const e = THERMAL_CONTROL.explainRepair(start, fixed, getScenario(THERMAL_CONTROL, 'j4-corrosion'));
    expect(e.ohmsBefore).toBeCloseTo(6000, -1);
    expect(e.readings!.map((r) => r.label)).toEqual(['Point 7', 'Thermostat', 'Room']);
    expect(e.paragraphs[0]).toContain('never started the pump');
  });
});

describe('cabin air', () => {
  // The relay's state carries from one moment to the next, as it does in the store.
  const tick = (tempC: number, start: StationConfig, seconds: number) => {
    let a = air(tempC);
    let config = start;
    for (let t = 0; t < seconds; t += 5) {
      const snap = simulateStation(STATION, config, a);
      config = snap.config;
      a = THERMAL_CONTROL.tickAir(a, snap, 5);
    }
    return a.tempC;
  };

  it('cools a 30 °C cabin into the thermostat’s band within about five minutes once the loop works', () => {
    expect(tick(30, STATION.nominalConfig(), 330)).toBeLessThan(23);
  });

  it('keeps warming while a fault holds the pump off', () => {
    const config = faultedConfig(STATION, getScenario(THERMAL_CONTROL, 'j4-corrosion'));
    expect(tick(29, config, 120)).toBeGreaterThan(29);
  });

  it('gets colder than 18 °C while a fault runs the pump nonstop', () => {
    const config = faultedConfig(STATION, getScenario(THERMAL_CONTROL, 'rref-drift'));
    expect(tick(20, config, 600)).toBeLessThan(18);
  });
});

describe('a full Learn run', () => {
  beforeEach(() => {
    useMission.getState().start('presentation', 0, 'thermal-control');
    useMission.getState().begin();
  });

  it('starts the Learn fault in a hot cabin', () => {
    const m = useMission.getState();
    expect(m.def.id).toBe('thermal-control');
    expect(m.scenario.id).toBe('j4-corrosion');
    expect(m.cabinTempC).toBe(30);
  });

  it('scores 100 for a measured, safe, verified repair', () => {
    const m = useMission.getState;
    m().markPanelVisited();
    m().placeProbe('tp3');
    m().placeProbe('tp7');
    expect(m().notes.some((n) => n.id === 'divider')).toBe(true);
    m().selectSlot('J4');
    m().setMeterMode('current');
    m().selectSlot('J4');
    // About 7 V and 1.2 mA: a milliamp sensor current still counts for Ohm's law.
    expect(m().notes.find((n) => n.id === 'ohms-law-J4')?.formula).toMatch(/6\.0\d kΩ$/);
    m().setMeterMode('voltage');
    m().toggleSwitch('CB1');
    expect(m().requestService('J4')).toBe('opened');
    m().installPart('J4', 'conn-circ');
    m().toggleSwitch('CB1');
    expect(m().snapshot.status.restored).toBe(true);
    m().placeProbe('tp7');
    const report = m().submit()!;
    expect(report.total).toBe(100);
  });

  it('follows the cabin temperature without logging readings, until the thermostat switches the pump', () => {
    const m = useMission.getState;
    m().toggleSwitch('CB1');
    m().installPart('J4', 'conn-circ');
    m().toggleSwitch('CB1');
    m().placeProbe('tp7');
    const logged = m().measurements.length;
    const before = m().reading;
    m().tickEnvironment(5);
    m().tickEnvironment(5);
    expect(m().snapshot.air.tempC).toBeLessThan(30);
    expect(m().reading).not.toEqual(before);
    expect(m().measurements.length).toBe(logged);

    for (let i = 0; i < 120 && m().snapshot.config.switches.K1; i++) m().tickEnvironment(5);
    expect(m().snapshot.status.loads.PUMP!.state).toBe('standby');
    expect(m().notes.some((n) => n.id === 'hysteresis')).toBe(true);
    expect(m().measurements.length).toBe(logged + 1);
  });
});

it('uses every fault at least once in a hundred Practice seeds', () => {
  const seen = new Set(Array.from({ length: 100 }, (_, seed) => {
    useMission.getState().start('training', seed, 'thermal-control');
    return useMission.getState().scenario.id;
  }));
  expect([...seen].sort()).toEqual(FAULT_SCENARIOS.map((f) => f.id).sort());
});
