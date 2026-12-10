import { describe, expect, it } from 'vitest';
import { getPart } from './engine/parts';
import { startingAir } from './engine/faults';
import { faultedConfig, simulateStation } from './engine/simulate';
import { MISSIONS } from './registry';
import type { MissionDefinition, StationConfig } from './types';

/**
 * The contract every mission must meet. A new mission is checked by these
 * tests the moment it is added to the registry, before anyone plays it.
 */

/** Fits the original part in a slot and clears it from the blown-fuse list, as a repair does. */
function fit(mission: MissionDefinition, config: StationConfig, slot: string): StationConfig {
  const faults = { ...config.faults };
  delete faults[slot];
  return {
    ...config,
    installed: { ...config.installed, [slot]: mission.station.slots[slot]!.nominalPartId! },
    blownFuses: config.blownFuses.filter((f) => f !== slot),
    faults,
  };
}

describe.each(Object.values(MISSIONS).map((m) => [m.id, m] as const))('mission %s', (_, mission) => {
  const { station } = mission;
  const slotIds = Object.keys(station.slots);

  it('lists every slot exactly once, and every list names real slots', () => {
    expect([...station.slotOrder].sort()).toEqual([...slotIds].sort());
    for (const id of [...station.loadIds, ...station.switchIds, ...station.connectorIds, ...station.fuseIds]) {
      expect(slotIds).toContain(id);
    }
    expect(station.switchIds).toContain(station.mainBreaker);
    for (const id of slotIds) expect(station.slots[id]!.id).toBe(id);
  });

  it('gives every load an operating window and both of its names', () => {
    for (const id of station.loadIds) {
      const load = station.slots[id]!.load!;
      expect(load.minVolts).toBeLessThan(load.nominalVolts);
      expect(load.nominalVolts).toBeLessThan(load.maxVolts);
      expect(load.statusLabel.length).toBeGreaterThan(0);
      expect(load.panelLabel.length).toBeGreaterThan(0);
    }
  });

  it('has a test point on every slot terminal, and stocks every original part', () => {
    const points = new Set(station.testPoints.map((t) => t.id));
    expect(points.has('gnd')).toBe(true);
    for (const id of slotIds) {
      const slot = station.slots[id]!;
      // The battery's positive terminal sits behind its internal resistance, so it has no test point of its own.
      if (id !== 'BAT') for (const node of slot.terminals) expect(points, `${id} terminal ${node}`).toContain(node);
      if (slot.nominalPartId) {
        expect(() => getPart(slot.nominalPartId!)).not.toThrow();
        if (slot.partKind) expect(station.locker, `${id} spare`).toContain(slot.nominalPartId);
      }
    }
  });

  it('works when nothing is broken', () => {
    const { status } = simulateStation(station, station.nominalConfig(), mission.initialAir);
    expect(status.restored).toBe(true);
    expect(status.energized).toBe(true);
    expect(status.busVolts).toBeGreaterThan(station.supplyVolts * 0.9);
  });

  it.each(mission.scenarios.map((s) => [s.id, s] as const))('fault %s breaks the station, and fixing that part restores it', (_, scenario) => {
    expect(slotIds).toContain(scenario.slot);
    const air = startingAir(mission, scenario);
    const start = simulateStation(station, faultedConfig(station, scenario), air);
    expect(start.status.restored).toBe(false);
    let fixed = fit(mission, start.config, scenario.slot);
    for (const fuse of fixed.blownFuses) fixed = fit(mission, fixed, fuse);
    expect(simulateStation(station, fixed, air).status.restored).toBe(true);
  });

  it('lets controllers work relays the player cannot reach, from sensors that exist', () => {
    const sensorIds = (station.sensors ?? []).map((s) => s.id);
    for (const c of station.controllers ?? []) {
      expect(slotIds).toContain(c.relay);
      expect(station.switchIds).not.toContain(c.relay);
      expect(sensorIds).toContain(c.sensor);
      expect(c.offBelow).toBeLessThan(c.onAbove);
    }
    for (const id of station.loadIds) {
      const relay = station.slots[id]!.load!.controlledBy;
      if (relay) expect((station.controllers ?? []).map((c) => c.relay)).toContain(relay);
    }
  });

  it('uses one of its own faults in Learn mode', () => {
    expect(mission.scenarios.map((s) => s.id)).toContain(mission.presentationScenarioId);
  });

  it('asks questions with exactly one right answer, each explained', () => {
    const questions = [...Object.values(mission.checks), ...mission.transfer];
    expect(questions.length).toBeGreaterThan(0);
    for (const q of questions) {
      expect(q.options.filter((o) => o.correct)).toHaveLength(1);
      for (const o of q.options) expect(o.why.length).toBeGreaterThan(10);
    }
  });

  it('starts its work order unfinished', () => {
    const snap = simulateStation(station, faultedConfig(station, mission.scenarios[0]!), mission.initialAir);
    const objectives = mission.workOrder({
      panelVisited: false, lockedOut: false, measurements: [], interventions: [], status: snap.status, restoredSinceMs: null,
    });
    expect(objectives.length).toBeGreaterThan(0);
    expect(objectives.every((o) => !o.done)).toBe(true);
  });
});
