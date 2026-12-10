import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../../missions/registry';
import type { MeterMode } from '../../missions/engine/meter';
import { faultedConfig } from '../../missions/engine/simulate';
import type { SlotId } from '../../missions/types';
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
    const out: TourContext[] = [];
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
              config: { ...base.config, switches: { ...base.config.switches, [station.mainBreaker]: mainOn } },
            });
          }
        }
      }
    }
    return out;
  };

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
