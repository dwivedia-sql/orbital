import { describe, expect, it } from 'vitest';
import { hitTest, PARTS, TEST_POINT_POS } from './schematicLayout';

describe('schematic hit testing (used by the VR diagram)', () => {
  it('finds every part from its centre', () => {
    for (const p of PARTS) {
      const hit = hitTest(p.x, p.y);
      // A test point sits on top of a few wires next to parts; parts themselves are never covered at their centre.
      expect(hit).toEqual({ kind: 'part', id: p.id });
    }
  });

  it('finds every test point from its dot', () => {
    for (const tp of TEST_POINT_POS) expect(hitTest(tp.x, tp.y)).toEqual({ kind: 'testPoint', id: tp.id });
  });

  it('counts the test point label as part of the test point', () => {
    const tp3 = TEST_POINT_POS.find((t) => t.id === 'tp3')!;
    expect(hitTest(tp3.x + 20, tp3.y + 14)).toEqual({ kind: 'testPoint', id: 'tp3' });
  });

  it('returns nothing for empty space', () => {
    expect(hitTest(700, 300)).toBeNull();
    expect(hitTest(-50, -50)).toBeNull();
  });
});
