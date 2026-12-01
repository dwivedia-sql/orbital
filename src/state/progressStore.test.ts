import { describe, expect, it } from 'vitest';
import { bestScore, rankFor, type AttemptSummary } from './progressStore';

const run = (score: number, guided = false): AttemptSummary => ({
  at: 0, missionId: 'power-failure', mode: 'presentation', scenarioId: 'rlim-drift', score, rating: '', durationMs: 60000, guided,
});

describe('ranks', () => {
  it('ignores walkthrough runs, which show every click', () => {
    const attempts = [run(100, true), run(100, true), run(100, true)];
    expect(rankFor(attempts).title).toBe('Cadet Engineer');
    expect(bestScore(attempts)).toBeNull();
  });

  it('counts runs without the walkthrough, including older saves with no guided value', () => {
    const old = { ...run(80) } as AttemptSummary;
    delete old.guided;
    expect(rankFor([old, run(100, true)]).title).toBe('Power Systems Engineer');
    expect(bestScore([old, run(100, true)])).toBe(80);
  });

  it('reaches the top rank only with three unguided runs and a 90+', () => {
    expect(rankFor([run(95), run(60), run(70)]).title).toBe('Lead Station Engineer');
    expect(rankFor([run(95), run(60), run(100, true)]).title).toBe('Power Systems Engineer');
  });
});
