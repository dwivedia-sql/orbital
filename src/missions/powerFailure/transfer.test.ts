import { describe, expect, it } from 'vitest';
import { TRANSFER_QUESTIONS } from './transfer';

describe('transfer questions (new circuits)', () => {
  for (const q of TRANSFER_QUESTIONS) {
    it(`"${q.id}" has one right answer and explains every option`, () => {
      expect(q.options.filter((o) => o.correct)).toHaveLength(1);
      for (const o of q.options) expect(o.why.startsWith('Right')).toBe(o.correct);
    });
  }

  it('includes a question the "biggest reading" shortcut gets wrong', () => {
    const q = TRANSFER_QUESTIONS.find((t) => t.id === 'fan-connector')!;
    if (q.diagram.kind !== 'series') throw new Error('expected a series circuit');
    const parts = [...q.diagram.top, q.diagram.bottom];
    const biggest = parts.reduce((a, b) => (parseFloat(b.reading!) > parseFloat(a.reading!) ? b : a));
    const answer = q.options.find((o) => o.correct)!;
    expect(answer.label.toLowerCase()).not.toContain(biggest.label.toLowerCase());
  });

  it('has readings that obey the voltage rule: they add up to the battery around a series loop', () => {
    for (const q of TRANSFER_QUESTIONS) {
      if (q.diagram.kind !== 'series') continue;
      const sum = [...q.diagram.top, q.diagram.bottom].reduce((s, p) => s + parseFloat(p.reading!), 0);
      expect(sum).toBe(parseFloat(q.diagram.battery));
    }
  });
});
