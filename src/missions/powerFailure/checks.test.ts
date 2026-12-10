import { describe, expect, it } from 'vitest';
import { missedChecks } from '../engine/scoring';
import { CHECKS } from './checks';

describe('understanding checks', () => {
  for (const check of Object.values(CHECKS)) {
    it(`"${check.id}" has exactly one right answer and explains every option`, () => {
      expect(check.options).toHaveLength(3);
      expect(check.options.filter((o) => o.correct)).toHaveLength(1);
      for (const o of check.options) {
        expect(o.why.length).toBeGreaterThan(20);
        expect(o.why.startsWith('Right')).toBe(o.correct);
      }
    });
  }

  it('puts the right answer in different positions, so the first button is not always right', () => {
    const positions = new Set(Object.values(CHECKS).map((c) => c.options.findIndex((o) => o.correct)));
    expect(positions.size).toBeGreaterThan(1);
  });

  it('uses the same numbers the simulation produces for the presentation fault', () => {
    // 24.38 V across the resistor and 518.7 mA through it (see the presentation fault tests).
    expect(24.38 / 0.5187).toBeCloseTo(47, 0);
    expect(CHECKS.ohms.options.find((o) => o.correct)!.label).toMatch(/47 Ω/);
  });

  it('counts only first answers that were wrong', () => {
    expect(missedChecks({})).toBe(0);
    expect(missedChecks({ fuse: true, ohms: false, swap: false, verify: true })).toBe(2);
  });
});
