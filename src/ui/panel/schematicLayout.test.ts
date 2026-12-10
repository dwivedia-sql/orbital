import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../../missions/registry';
import { hitTest, partBox } from './schematicLayout';

describe.each(Object.values(MISSIONS).map((m) => [m.id, m] as const))('%s diagram', (_, mission) => {
  const { schematic: layout, station } = mission;

  it('draws every serviceable part and every test point of the station', () => {
    const drawn = layout.parts.map((p) => p.id);
    for (const id of station.slotOrder) expect(drawn, id).toContain(id);
    const placed = layout.testPoints.map((t) => t.id);
    for (const tp of station.testPoints) expect(placed, tp.id).toContain(tp.id);
  });

  it('finds every part from its centre (used by the VR diagram)', () => {
    // A test point sits on top of a few wires next to parts; parts themselves are never covered at their centre.
    for (const p of layout.parts) expect(hitTest(layout, station, p.x, p.y)).toEqual({ kind: 'part', id: p.id });
  });

  it('finds every test point from its dot and from its label', () => {
    for (const tp of layout.testPoints) {
      expect(hitTest(layout, station, tp.x, tp.y)).toEqual({ kind: 'testPoint', id: tp.id });
      expect(hitTest(layout, station, tp.x + 20, tp.y + 14)).toEqual({ kind: 'testPoint', id: tp.id });
    }
  });

  it('keeps parts from overlapping each other', () => {
    const boxes = layout.parts.map((p) => ({ p, ...partBox(p) }));
    for (const a of boxes) {
      for (const b of boxes) {
        if (a === b) continue;
        const apart = Math.abs(a.p.x - b.p.x) >= (a.w + b.w) / 2 || Math.abs(a.p.y - b.p.y) >= (a.h + b.h) / 2;
        expect(apart, `${a.p.id} and ${b.p.id}`).toBe(true);
      }
    }
  });

  it('returns nothing for empty space', () => {
    expect(hitTest(layout, station, -50, -50)).toBeNull();
    expect(hitTest(layout, station, 1200, 500)).toBeNull();
  });
});
