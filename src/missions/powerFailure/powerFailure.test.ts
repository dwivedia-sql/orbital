import { describe, expect, it } from 'vitest';
import { measureResistance, measureVoltage } from '../../simulation/circuit';
import { INITIAL_METER, readMeter, type MeterState } from '../engine/meter';
import {
  classifyIntervention as classifyFor,
  PENALTY_PER_HINT,
  PENALTY_PER_MISSED_CHECK,
  scoreMission as scoreFor,
  type MissionRecord,
} from '../engine/scoring';
import { simulateStation as simulateFor } from '../engine/simulate';
import type { FaultScenario, InterventionRecord, MeasurementRecord, StationConfig } from '../types';
import { POWER_FAILURE } from '.';
import { getScenario, scenarioForSeed, FAULT_SCENARIOS } from './faults';
import { nominalConfig, STATION } from './station';
import { nextHint } from './hints';
import { explainRepair } from './debrief';

// The shared engine, bound to Mission 1's station.
const simulateStation = (config: StationConfig) => simulateFor(STATION, config);
const scoreMission = (record: MissionRecord) => scoreFor(POWER_FAILURE, record);
const classifyIntervention = (scenario: FaultScenario, config: StationConfig, slot: string, partId: string) =>
  classifyFor(STATION, scenario, config, slot, partId);
type SlotId = string;

const faulted = (scenarioId: string): StationConfig => {
  const s = getScenario(scenarioId);
  return { ...nominalConfig(), faults: { [s.slot]: s.override } };
};

const replace = (config: StationConfig, slot: SlotId, partId: string): StationConfig => {
  const faults = { ...config.faults };
  delete faults[slot];
  return {
    ...config,
    installed: { ...config.installed, [slot]: partId },
    blownFuses: config.blownFuses.filter((f) => f !== slot),
    faults,
  };
};

describe('nominal station', () => {
  const { status } = simulateStation(nominalConfig());

  it('runs every load inside its operating window', () => {
    expect(status.loads.LIGHT!.state).toBe('nominal');
    expect(status.loads.FAN!.state).toBe('nominal');
    expect(status.loads.COMMS!.state).toBe('nominal');
    expect(status.restored).toBe(true);
  });

  it('drops the 28 V bus to about 24 V across R-LIM', () => {
    expect(status.busVolts).toBeGreaterThan(27.6);
    expect(status.busVolts).toBeLessThan(28);
    expect(status.branchVolts).toBeCloseTo(24.2, 1);
  });

  it('obeys Ohm’s law at the loads', () => {
    expect(status.loads.LIGHT!.amps).toBeCloseTo(status.loads.LIGHT!.volts / 12, 6);
    expect(status.loads.FAN!.amps).toBeCloseTo(status.loads.FAN!.volts / 16, 6);
  });
});

describe('presentation fault: R-LIM drifted to 47 Ω', () => {
  const snap = simulateStation(faulted('rlim-drift'));

  it('starves both habitat loads while comms stays up', () => {
    expect(snap.status.loads.LIGHT!.state).toBe('undervoltage');
    expect(snap.status.loads.FAN!.state).toBe('undervoltage');
    expect(snap.status.loads.COMMS!.state).toBe('nominal');
    expect(snap.status.restored).toBe(false);
  });

  it('puts most of the bus voltage across R-LIM', () => {
    const v = measureVoltage(snap.solution, 'tp6', 'tp7');
    expect(v.kind === 'value' && v.volts).toBeGreaterThan(24);
  });

  it('lets the student derive 47 Ω from V and I', () => {
    const v = measureVoltage(snap.solution, 'tp6', 'tp7');
    const i = snap.solution.currents.get('R_LIM')!;
    expect(v.kind === 'value' && v.volts / i).toBeCloseTo(47, 6);
  });

  it('shows near-zero volts across the healthy fuse and switch', () => {
    const f2 = measureVoltage(snap.solution, 'tp5', 'tp6');
    const sw = measureVoltage(snap.solution, 'tp3', 'tp5');
    expect(f2.kind === 'value' && Math.abs(f2.volts)).toBeLessThan(0.01);
    expect(sw.kind === 'value' && Math.abs(sw.volts)).toBeLessThan(0.01);
  });
});

describe('repair outcomes are decided by the solver', () => {
  const locked = (c: StationConfig): StationConfig => ({ ...c, switches: { ...c.switches, CB1: false } });
  const energize = (c: StationConfig): StationConfig => ({ ...c, switches: { ...c.switches, CB1: true } });

  it('correct 1.0 Ω part restores the station', () => {
    const fixed = energize(replace(locked(faulted('rlim-drift')), 'R_LIM', 'res-1r0'));
    expect(simulateStation(fixed).status.restored).toBe(true);
  });

  it('0.1 Ω part overvolts the loads', () => {
    const s = simulateStation(energize(replace(faulted('rlim-drift'), 'R_LIM', 'res-0r10'))).status;
    expect(s.loads.LIGHT!.state).toBe('overvoltage');
    expect(s.restored).toBe(false);
  });

  it('10 Ω part leaves the loads undervoltage', () => {
    const s = simulateStation(energize(replace(faulted('rlim-drift'), 'R_LIM', 'res-10r'))).status;
    expect(s.loads.LIGHT!.state).toBe('undervoltage');
  });

  it('a 2 A fuse in F2 blows as soon as power returns', () => {
    const snap = simulateStation(energize(replace(nominalConfig(), 'F2', 'fuse-2a')));
    expect(snap.events.map((e) => e.fuseId)).toEqual(['F2']);
    expect(snap.config.blownFuses).toContain('F2');
    expect(snap.status.loads.LIGHT!.state).toBe('offline');
  });

  it('a 15 A fuse in F2 works electrically but fails protection review', () => {
    const s = simulateStation(replace(nominalConfig(), 'F2', 'fuse-15a')).status;
    expect(s.loads.LIGHT!.state).toBe('nominal');
    expect(s.violations).toHaveLength(1);
    expect(s.restored).toBe(false);
  });

  it('replacing a healthy load does not fix the real fault', () => {
    const s = simulateStation(replace(faulted('rlim-drift'), 'LIGHT', 'mod-light')).status;
    expect(s.restored).toBe(false);
  });

  it('opening a branch switch interrupts only that branch', () => {
    const c = nominalConfig();
    const s = simulateStation({ ...c, switches: { ...c.switches, SW_COM: false } }).status;
    expect(s.loads.COMMS!.state).toBe('offline');
    expect(s.loads.LIGHT!.state).toBe('nominal');
  });

  it('disconnecting J1 kills the lights and leaves the fan running', () => {
    const c = nominalConfig();
    const s = simulateStation({ ...c, connectors: { ...c.connectors, J1: false } }).status;
    expect(s.loads.LIGHT!.state).toBe('offline');
    expect(s.loads.FAN!.state).not.toBe('offline');
  });
});

/** Replaces a part with its original and, like the store, clears it from the blown-fuse list. */
const fit = (config: StationConfig, slot: SlotId): StationConfig => {
  const next = replace(config, slot, STATION.slots[slot]!.nominalPartId!);
  return { ...next, blownFuses: next.blownFuses.filter((f) => f !== slot) };
};

describe('every fault scenario', () => {
  it.each(FAULT_SCENARIOS.map((s) => [s.id, s] as const))('%s breaks the station and its fix restores it', (_, s) => {
    const start = simulateStation(faulted(s.id));
    expect(start.status.restored).toBe(false);
    // Fix the broken part, then replace any fuse it blew.
    let fixed = fit(start.config, s.slot);
    for (const fuse of fixed.blownFuses) fixed = fit(fixed, fuse);
    expect(simulateStation(fixed).status.restored).toBe(true);
  });

  it('seeded selection is reproducible', () => {
    expect(scenarioForSeed(1234).id).toBe(scenarioForSeed(1234).id);
    const seen = new Set(Array.from({ length: 200 }, (_, i) => scenarioForSeed(i).id));
    expect(seen.size).toBe(FAULT_SCENARIOS.length);
  });
});

describe('short-circuit fault: shorted fan motor', () => {
  const start = simulateStation(faulted('fan-short'));
  const powerOff = (config: StationConfig): StationConfig => ({ ...config, switches: { ...config.switches, CB1: false } });

  it('blows the habitat fuse at the start, so it looks just like a blown fuse', () => {
    expect(start.config.blownFuses).toEqual(['F2']);
    expect(start.status.loads.COMMS!.state).toBe('nominal');
    expect(start.status.loads.LIGHT!.state).toBe('offline');
    expect(start.status.loads.FAN!.state).toBe('offline');
  });

  it('shows 0 V across the fan, so the biggest reading points at the fuse, not the fault', () => {
    const fuse = measureVoltage(start.solution, 'tp5', 'tp6');
    const fan = measureVoltage(start.solution, 'tp9', 'gnd');
    expect(fuse.kind === 'value' && fuse.volts).toBeGreaterThan(20);
    expect(fan.kind === 'value' && Math.abs(fan.volts)).toBeLessThan(0.1);
  });

  it('blows a new fuse again while the short is still there', () => {
    const fuseOnly = simulateStation(fit(start.config, 'F2'));
    expect(fuseOnly.events.map((e) => e.fuseId)).toEqual(['F2']);
    expect(fuseOnly.events[0]!.amps).toBeGreaterThan(15);
    expect(fuseOnly.status.restored).toBe(false);
  });

  it('reads almost 0 Ω across the fan with the power off, and unplugging it separates it from the lights', () => {
    const off = simulateStation(powerOff(start.config));
    const fan = measureResistance(off.netlist, 'tp9', 'gnd');
    const lights = measureResistance(off.netlist, 'tp8', 'gnd');
    expect(fan.kind === 'value' && fan.ohms).toBeLessThan(0.5);
    // Plugged in, the lights share the fan's short through the two plugs.
    expect(lights.kind === 'value' && lights.ohms).toBeLessThan(0.5);
    const unplugged = simulateStation({ ...powerOff(start.config), connectors: { J1: true, J2: false } });
    const fanAlone = measureResistance(unplugged.netlist, 'tp9', 'gnd');
    const lightsAlone = measureResistance(unplugged.netlist, 'tp8', 'gnd');
    expect(fanAlone.kind === 'value' && fanAlone.ohms).toBeLessThan(0.5);
    expect(lightsAlone.kind === 'value' && lightsAlone.ohms).toBeCloseTo(12, 0);
  });

  it('is fixed by replacing the fan motor, then the fuse', () => {
    expect(simulateStation(fit(fit(start.config, 'FAN'), 'F2')).status.restored).toBe(true);
  });

  it('explains the repair with the current the short tried to draw', () => {
    const final = simulateStation(fit(fit(start.config, 'FAN'), 'F2'));
    const e = explainRepair(start, final, getScenario('fan-short'));
    expect(e.ampsBefore).toBeGreaterThan(15);
    expect(e.paragraphs.join(' ')).toMatch(/shorted/);
    expect(e.paragraphs.join(' ')).toMatch(/blows again/);
    expect(e.beforeNote).toMatch(/tried to flow/);
  });

  it('teaches resistance testing in its hints, since voltage readings cannot find it', () => {
    const base = {
      scenario: getScenario('fan-short'), panelVisited: true, lockedOut: false, interventions: [] as InterventionRecord[],
      status: start.status, restoredSinceMs: null, config: start.config, hintsUsed: [] as string[],
    };
    const v = (red: string): MeasurementRecord => ({ seq: 1, atMs: 1, mode: 'voltage', red, black: 'gnd', value: 1, stationRestored: false });
    const traced = { ...base, measurements: [v('tp3'), v('tp5')] };
    expect(nextHint(traced).text).toMatch(/Ω/);
    expect(nextHint({ ...traced, hintsUsed: ['isolate-1'] }).text).toMatch(/Unplug/);
  });
});

describe('virtual multimeter', () => {
  const snap = simulateStation(faulted('rlim-drift'));
  const read = (m: Partial<MeterState>, s = snap) => readMeter({ ...INITIAL_METER, ...m }, s.netlist, s.solution);

  it('reads node voltage against GND', () => {
    const r = read({ mode: 'voltage', red: 'tp3' });
    expect(r.kind === 'voltage' && r.volts).toBeGreaterThan(27.5);
  });

  it('clamps current through a component', () => {
    const r = read({ mode: 'current', clampTarget: 'R_LIM' });
    expect(r.kind === 'current' && r.amps).toBeCloseTo(snap.solution.currents.get('R_LIM')!, 9);
  });

  it('refuses resistance readings on a live circuit', () => {
    expect(read({ mode: 'resistance', red: 'tp6', black: 'tp7' }).kind).toBe('live');
  });

  it('reads resistance once CB-1 is open, including parallel paths', () => {
    const c = faulted('rlim-drift');
    const dead = simulateStation({ ...c, switches: { ...c.switches, CB1: false } });
    const r = read({ mode: 'resistance', red: 'tp6', black: 'tp7' }, dead);
    expect(r.kind).toBe('resistance');
    // 47 Ω in parallel with the loop back through SW-HAB, COMMS and the loads.
    if (r.kind === 'resistance') expect(r.ohms!).toBeLessThan(47);

    const isolated = simulateStation({ ...c, switches: { ...c.switches, CB1: false, SW_HAB: false } });
    const r2 = read({ mode: 'resistance', red: 'tp6', black: 'tp7' }, isolated);
    if (r2.kind === 'resistance') expect(r2.ohms!).toBeCloseTo(47, 3);
  });
});

describe('scoring', () => {
  const scenario = getScenario('rlim-drift');
  const m = (atMs: number, extra: Partial<MeasurementRecord>): MeasurementRecord => ({
    seq: atMs, atMs, mode: 'voltage', value: 1, stationRestored: false, ...extra,
  });
  const fix: InterventionRecord = { atMs: 5000, slot: 'R_LIM', partId: 'res-1r0', kind: 'fix' };

  const perfect: MissionRecord = {
    scenario,
    measurements: [
      m(1000, { red: 'tp6', black: 'tp7', value: 24.4 }),
      m(2000, { mode: 'current', target: 'R_LIM', value: 0.52 }),
      m(9000, { red: 'tp7', black: 'gnd', value: 24.2, stationRestored: true }),
    ],
    interventions: [fix],
    safetyViolations: 0,
    hintsUsed: 0,
    restored: true,
    restoredSinceMs: 8000,
  };

  it('awards 100 for an evidence-led, verified, clean repair', () => {
    const report = scoreMission(perfect);
    expect(report.total).toBe(100);
    expect(report.rating).toBe('Exemplary');
  });

  it('deducts 3 per walkthrough question missed on the first try, more than a hint', () => {
    const report = scoreMission({ ...perfect, checksMissed: 2 });
    expect(report.total).toBe(94);
    expect(report.lines.find((l) => l.id === 'efficiency')!.detail).toMatch(/2 questions missed/);
    expect(PENALTY_PER_MISSED_CHECK).toBeGreaterThan(PENALTY_PER_HINT);
  });

  it('never takes the careful-work line below zero', () => {
    const report = scoreMission({ ...perfect, checksMissed: 4, hintsUsed: 3 });
    expect(report.lines.find((l) => l.id === 'efficiency')!.earned).toBe(0);
  });

  it('deducts for replacing a healthy part first', () => {
    const report = scoreMission({
      ...perfect,
      interventions: [{ atMs: 3000, slot: 'LIGHT', partId: 'mod-light', kind: 'unnecessary' }, fix],
    });
    expect(report.lines.find((l) => l.id === 'diagnosis')!.earned).toBe(12);
    expect(report.lines.find((l) => l.id === 'efficiency')!.earned).toBe(10);
    expect(report.total).toBe(87);
  });

  it('gives no evidence credit when the part was swapped on a guess', () => {
    const report = scoreMission({ ...perfect, measurements: perfect.measurements.slice(2) });
    expect(report.lines.find((l) => l.id === 'evidence')!.earned).toBe(0);
  });

  it('accepts two node voltages that bracket the fault as isolation', () => {
    const report = scoreMission({
      ...perfect,
      measurements: [m(1000, { red: 'tp6', black: 'gnd' }), m(1500, { red: 'tp7', black: 'gnd' }), ...perfect.measurements.slice(1)],
    });
    expect(report.lines.find((l) => l.id === 'evidence')!.earned).toBe(15);
  });

  it('requires a measurement after restoration for verification credit', () => {
    const report = scoreMission({ ...perfect, measurements: perfect.measurements.slice(0, 2) });
    expect(report.lines.find((l) => l.id === 'verification')!.earned).toBe(0);
  });

  it('charges safety violations against efficiency', () => {
    const report = scoreMission({ ...perfect, safetyViolations: 2 });
    expect(report.lines.find((l) => l.id === 'efficiency')!.earned).toBe(5);
  });

  it('classifies interventions from the station state', () => {
    const c = faulted('rlim-drift');
    expect(classifyIntervention(scenario, c, 'R_LIM', 'res-1r0')).toBe('fix');
    expect(classifyIntervention(scenario, c, 'R_LIM', 'res-10r')).toBe('incorrect-part');
    expect(classifyIntervention(scenario, c, 'F2', 'fuse-5a')).toBe('unnecessary');
    const blown = { ...c, blownFuses: ['F2' as SlotId] };
    expect(classifyIntervention(scenario, blown, 'F2', 'fuse-5a')).toBe('repair');
  });
});

describe('hints', () => {
  const scenario = getScenario('rlim-drift');
  const base = {
    scenario,
    panelVisited: true,
    lockedOut: false,
    measurements: [] as MeasurementRecord[],
    interventions: [] as InterventionRecord[],
    status: simulateStation(faulted('rlim-drift')).status,
    restoredSinceMs: null,
    config: faulted('rlim-drift'),
    hintsUsed: [] as string[],
  };
  const v = (red: string, black = 'gnd'): MeasurementRecord => ({
    seq: 1, atMs: 1, mode: 'voltage', red, black, value: 1, stationRestored: false,
  });

  it('follows the troubleshooting method step by step', () => {
    expect(nextHint({ ...base, panelVisited: false }).id).toBe('access');
    expect(nextHint(base).id).toBe('supply');
    expect(nextHint({ ...base, measurements: [v('tp3')] }).id).toBe('trace');
    expect(nextHint({ ...base, measurements: [v('tp3'), v('tp5')] }).id).toBe('isolate-1');
  });

  it('goes one level deeper on a second request, but never names the part', () => {
    const h = nextHint({ ...base, measurements: [v('tp3'), v('tp5')], hintsUsed: ['isolate-1'] });
    expect(h.id).toBe('isolate-2');
    expect(h.text).toContain('Point 3');
    for (const hintText of [h.text, nextHint(base).text]) {
      expect(hintText).not.toMatch(/resistor/i);
    }
  });

  it('asks for lockout once the fault is isolated', () => {
    expect(nextHint({ ...base, measurements: [v('tp3'), v('tp6', 'tp7')] }).id).toBe('lockout');
  });

  it('charges 2 points per hint in the efficiency line', () => {
    const report = scoreMission({
      scenario, measurements: [], interventions: [], safetyViolations: 0, hintsUsed: 3, restored: false, restoredSinceMs: null,
    });
    expect(report.lines.find((l) => l.id === 'efficiency')!.earned).toBe(9);
  });
});
