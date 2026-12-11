import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../../missions/registry';
import type { MeterMode } from '../../missions/engine/meter';
import { partsOfKind } from '../../missions/engine/parts';
import { faultedConfig } from '../../missions/engine/simulate';
import type { SlotId, StationConfig } from '../../missions/types';
import type { TourContext } from './steps';
import { TOURS } from './tours';

/**
 * Every walkthrough must point at things its own mission has. A stale part
 * or test point id would only show up halfway through a guided run, as an
 * outline around nothing, so these tests try each step's target in many
 * situations and check every id it names.
 */
describe.each(Object.values(MISSIONS).map((m) => [m.id, m] as const))('walkthrough for %s', (id, mission) => {
  const tour = TOURS[id];
  const { station, schematic } = mission;
  const learn = mission.scenarios.find((s) => s.id === mission.presentationScenarioId)!;

  const contexts = (): TourContext[] => {
    const base: TourContext = {
      screen: 'station',
      overlay: null,
      navMode: 'click',
      pointerLocked: false,
      meterMode: 'voltage',
      selected: null,
      serviceTarget: null,
      config: faultedConfig(station, learn),
      restored: false,
      measurements: [],
      restoredSinceMs: null,
      checksPassed: [],
      sensors: {},
      vr: false,
    };
    const modes: MeterMode[] = ['voltage', 'current', 'resistance', 'off'];
    const slots: (SlotId | null)[] = [null, ...station.slotOrder];
    // Mistakes a player can make: each plug unplugged, each wrong part fitted, each fuse blown.
    const configs: StationConfig[] = [base.config];
    for (const plug of station.connectorIds) configs.push({ ...base.config, connectors: { ...base.config.connectors, [plug]: false } });
    for (const slot of station.slotOrder) {
      const { partKind, nominalPartId } = station.slots[slot]!;
      const wrong = partKind ? partsOfKind(partKind, station.locker).find((p) => p.id !== nominalPartId) : undefined;
      if (wrong) configs.push({ ...base.config, installed: { ...base.config.installed, [slot]: wrong.id } });
    }
    for (const fuse of station.fuseIds) configs.push({ ...base.config, blownFuses: [fuse] });
    const out: TourContext[] = [];
    for (const config of configs) {
      for (const overlay of [null, 'panel', 'inspect'] as const) {
        for (const meterMode of modes) {
          for (const selected of slots) {
            for (const mainOn of [true, false]) {
              out.push({
                ...base,
                overlay,
                meterMode,
                selected,
                serviceTarget: selected,
                config: { ...config, switches: { ...config.switches, [station.mainBreaker]: mainOn } },
              });
            }
          }
        }
      }
    }
    return out;
  };

  const at = (stepId: string) => tour.find((s) => s.id === stepId)!;
  const inPanel = (patch: Partial<TourContext> & { config?: StationConfig }): TourContext => ({
    ...contexts()[0]!,
    overlay: 'panel',
    ...patch,
  });
  const powered = (config: StationConfig, on: boolean): StationConfig => ({ ...config, switches: { ...config.switches, [station.mainBreaker]: on } });

  it('sends a player who closed the panel mid-step back to it', () => {
    const c = { ...inPanel({}), overlay: null };
    expect(at('battery').text(c)).toMatch(/power panel is closed/);
    expect(at('battery').target!(c)).toBe('goto-pdu');
    expect(at('battery').beacon!(c)).toBe('pdu');
  });

  it('asks for the power back on before a reading, instead of accepting 0 V', () => {
    const off = inPanel({ config: powered(faultedConfig(station, learn), false) });
    expect(at('battery').target!(off)).toBe('part-CB1');
    expect(at('battery').text(off)).toMatch(/power is off/);
    expect(at('battery').target!({ ...off, selected: station.mainBreaker })).toBe('inspector-toggle');
    const reading = { seq: 1, atMs: 1, mode: 'voltage' as const, red: 'tp3', black: 'gnd', value: 0, stationRestored: false };
    expect(at('battery').done!({ ...off, measurements: [{ ...reading, energized: false }] })).toBe(false);
    expect(at('battery').done!({ ...off, measurements: [{ ...reading, value: 28, energized: true }] })).toBe(true);
  });

  it('points at a plug left unplugged before the power-on step can finish', () => {
    const plug = station.connectorIds[0]!;
    const fixed = { ...station.nominalConfig(), connectors: { ...station.nominalConfig().connectors, [plug]: false } };
    const c = inPanel({ config: fixed });
    expect(at('power-on').target!(c)).toBe(`part-${plug}`);
    expect(at('power-on').text(c)).toMatch(/unplugged/);
    expect(at('power-on').target!({ ...c, selected: plug })).toBe('inspector-plug');
  });

  it('walks a player through swapping back a wrong part before finishing', () => {
    const slot = station.slotOrder.find((id) => {
      const { partKind, nominalPartId } = station.slots[id]!;
      return partKind && partsOfKind(partKind, station.locker).some((p) => p.id !== nominalPartId);
    })!;
    const { partKind, nominalPartId } = station.slots[slot]!;
    const wrong = partsOfKind(partKind!, station.locker).find((p) => p.id !== nominalPartId)!;
    const config = { ...station.nominalConfig(), installed: { ...station.nominalConfig().installed, [slot]: wrong.id } };
    const finish = at('finish');
    expect(finish.target!(inPanel({ config }))).toBe('part-CB1');
    expect(finish.text(inPanel({ config }))).toMatch(/wrong part/);
    const off = powered(config, false);
    expect(finish.target!(inPanel({ config: off }))).toBe(`part-${slot}`);
    expect(finish.target!(inPanel({ config: off, selected: slot }))).toBe('inspector-replace');
    expect(finish.target!(inPanel({ config: off, selected: slot, serviceTarget: slot }))).toBe(`install-${nominalPartId}`);
    // In the room, the finish step still just says to go back to the panel.
    expect(finish.target!({ ...inPanel({ config }), overlay: null })).toBe('goto-pdu');
  });

  it('has unique step ids and ends on the finish step', () => {
    const ids = tour.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.at(-1)).toBe('finish');
  });

  it('only outlines parts, test points, spare parts and controllers this mission has', () => {
    const testPoints = new Set(schematic.testPoints.map((t) => t.id));
    const drawnParts = new Set(schematic.parts.map((p) => p.id));
    const controllers = new Set((schematic.controllers ?? []).map((c) => c.sensor));
    const targets = new Set<string>();
    for (const c of contexts()) {
      for (const step of tour) {
        const t = step.target?.(c);
        if (t) targets.add(t);
      }
    }
    expect(targets.size).toBeGreaterThan(5);
    for (const t of targets) {
      const [kind, ...rest] = t.split('-');
      const ref = rest.join('-');
      if (kind === 'tp') expect(testPoints, t).toContain(ref);
      if (kind === 'part') expect(drawnParts, t).toContain(ref);
      if (kind === 'install') expect(station.locker, t).toContain(ref);
      if (kind === 'controller') expect(controllers, t).toContain(ref);
    }
  });

  it('asks only this mission’s questions, each with exactly one right answer', () => {
    const asked = tour.filter((s) => s.check).map((s) => s.check!);
    expect(asked.length).toBeGreaterThan(0);
    for (const check of asked) {
      expect(Object.values(mission.checks)).toContain(check);
      expect(check.options.filter((o) => o.correct)).toHaveLength(1);
    }
  });

  it('does not reward guessing the first answer', () => {
    const asked = tour.filter((s) => s.check).map((s) => s.check!);
    const firstIsRight = asked.filter((c) => c.options[0]!.correct).length;
    expect(firstIsRight).toBeLessThanOrEqual(asked.length / 2);
  });
});
