import { describe, expect, it } from 'vitest';
import { solveLinearSystem } from './linearSolve';
import {
  CircuitSolveError,
  GROUND,
  measureCurrent,
  measureResistance,
  measureVoltage,
  solveCircuit,
  solveWithProtection,
  type CircuitElement,
  type Netlist,
} from './index';

const net = (...elements: CircuitElement[]): Netlist => ({ elements });
const battery = (volts: number, a = 'p'): CircuitElement => ({ id: 'V', kind: 'source', a, b: GROUND, volts });
const R = (id: string, a: string, b: string, ohms: number): CircuitElement => ({ id, kind: 'resistor', a, b, ohms });

const volts = (n: Netlist, red: string, black = GROUND) => {
  const r = measureVoltage(solveCircuit(n), red, black);
  if (r.kind !== 'value') throw new Error('expected a voltage');
  return r.volts;
};

describe('Gaussian elimination', () => {
  it('solves the Algebra 2 example from the linearSolve comment', () => {
    // x + y = 10, 2x + 3y = 25  →  x = 5, y = 5
    const [x, y] = solveLinearSystem([[1, 1], [2, 3]], [10, 25]);
    expect(x).toBeCloseTo(5, 12);
    expect(y).toBeCloseTo(5, 12);
  });

  it('solves the worked MNA example from the solver comment', () => {
    // Rows: KCL at p, KCL at m, battery. Unknowns: v_p, v_m, j.
    const [vp, vm, j] = solveLinearSystem(
      [[0.5, -0.5, 1], [-0.5, 0.75, 0], [1, 0, 0]],
      [0, 0, 12],
    );
    expect(vp).toBeCloseTo(12, 12);
    expect(vm).toBeCloseTo(8, 12);
    expect(j).toBeCloseTo(-2, 12);
  });
});

describe('Ohm’s law, single resistor', () => {
  it('12 V across 4 Ω drives 3 A', () => {
    const n = net(battery(12), R('R1', 'p', GROUND, 4));
    const s = solveCircuit(n);
    expect(measureCurrent(s, 'R1')).toBeCloseTo(3, 6);
    expect(volts(n, 'p')).toBeCloseTo(12, 6);
  });

  it('reports source current as negative a→b when the source delivers power', () => {
    const s = solveCircuit(net(battery(12), R('R1', 'p', GROUND, 4)));
    expect(measureCurrent(s, 'V')).toBeCloseTo(-3, 6);
  });
});

describe('series circuits', () => {
  // 12 V → 2 Ω → 4 Ω → ground. I = 12 / 6 = 2 A.
  const n = net(battery(12), R('R1', 'p', 'm', 2), R('R2', 'm', GROUND, 4));

  it('carries the same current through every element', () => {
    const s = solveCircuit(n);
    expect(measureCurrent(s, 'R1')).toBeCloseTo(2, 6);
    expect(measureCurrent(s, 'R2')).toBeCloseTo(2, 6);
  });

  it('divides voltage in proportion to resistance', () => {
    expect(volts(n, 'm')).toBeCloseTo(8, 6); // 2 A × 4 Ω
    expect(volts(n, 'p', 'm')).toBeCloseTo(4, 6); // 2 A × 2 Ω
  });

  it('satisfies Kirchhoff’s voltage law: drops sum to the supply', () => {
    expect(volts(n, 'p', 'm') + volts(n, 'm')).toBeCloseTo(12, 6);
  });
});

describe('parallel circuits', () => {
  // 12 V across 6 Ω ‖ 3 Ω. Equivalent 2 Ω, total 6 A, branches 2 A and 4 A.
  const n = net(battery(12), R('R1', 'p', GROUND, 6), R('R2', 'p', GROUND, 3));

  it('splits current inversely to resistance (Kirchhoff’s current law)', () => {
    const s = solveCircuit(n);
    expect(measureCurrent(s, 'R1')).toBeCloseTo(2, 6);
    expect(measureCurrent(s, 'R2')).toBeCloseTo(4, 6);
    expect(-measureCurrent(s, 'V')).toBeCloseTo(6, 6);
  });

  it('keeps one branch alive when the other is disconnected', () => {
    const cut = net(
      battery(12),
      R('R1', 'p', GROUND, 6),
      { id: 'J', kind: 'connector', a: 'p', b: 'q', connected: false, ohms: 0.001 },
      R('R2', 'q', GROUND, 3),
    );
    const s = solveCircuit(cut);
    expect(measureCurrent(s, 'R1')).toBeCloseTo(2, 6);
    expect(measureCurrent(s, 'R2')).toBeCloseTo(0, 6);
  });
});

describe('switches and continuity', () => {
  const loop = (closed: boolean) =>
    net(
      battery(24),
      { id: 'S', kind: 'switch', a: 'p', b: 'q', closed, contactOhms: 0.001 },
      R('L', 'q', GROUND, 12),
    );

  it('a closed switch drops almost no voltage', () => {
    expect(volts(loop(true), 'p', 'q')).toBeLessThan(0.01);
    expect(measureCurrent(solveCircuit(loop(true)), 'L')).toBeCloseTo(2, 3);
  });

  it('an open switch interrupts current and the full supply appears across it', () => {
    const n = loop(false);
    expect(measureCurrent(solveCircuit(n), 'L')).toBeCloseTo(0, 6);
    expect(volts(n, 'p', 'q')).toBeCloseTo(24, 4);
  });
});

describe('fuse protection', () => {
  it('blows a fuse whose current exceeds its rating and stops the current', () => {
    const n = net(
      battery(24),
      { id: 'F', kind: 'fuse', a: 'p', b: 'q', ratingAmps: 2, blown: false, ohms: 0.01 },
      R('L', 'q', GROUND, 6), // would draw 4 A
    );
    const result = solveWithProtection(n);
    expect(result.events).toHaveLength(1);
    expect(result.events[0]!.fuseId).toBe('F');
    expect(result.events[0]!.amps).toBeCloseTo(24 / 6.01, 6);
    expect(measureCurrent(result.solution, 'L')).toBeCloseTo(0, 6);
    expect(n.elements[1]).toMatchObject({ blown: false }); // input untouched
  });

  it('blows only the most overloaded fuse when that relieves the others', () => {
    // Main fuse 5 A feeds two branches; branch B fuse is 1 A and B draws 4 A.
    // Total 6 A overloads the main (1.2×) but branch B is far worse (4×).
    // Once B clears, the main carries 2 A and survives.
    const n = net(
      battery(12),
      { id: 'FM', kind: 'fuse', a: 'p', b: 'bus', ratingAmps: 5, blown: false, ohms: 0.001 },
      R('RA', 'bus', GROUND, 6),
      { id: 'FB', kind: 'fuse', a: 'bus', b: 'b', ratingAmps: 1, blown: false, ohms: 0.001 },
      R('RB', 'b', GROUND, 3),
    );
    const result = solveWithProtection(n);
    expect(result.events.map((e) => e.fuseId)).toEqual(['FB']);
    expect(measureCurrent(result.solution, 'RA')).toBeCloseTo(2, 2);
  });
});

describe('ohmmeter', () => {
  it('reads series resistance as the sum', () => {
    const n = net(R('R1', 'a', 'm', 100), R('R2', 'm', 'b', 47));
    const r = measureResistance(n, 'a', 'b');
    expect(r.kind).toBe('value');
    if (r.kind === 'value') expect(r.ohms).toBeCloseTo(147, 3);
  });

  it('includes parallel paths in an in-circuit reading', () => {
    // 47 Ω in parallel with 100 Ω reads 31.97 Ω, not 47 Ω.
    const n = net(R('R1', 'a', 'b', 47), R('R2', 'a', 'b', 100));
    const r = measureResistance(n, 'a', 'b');
    if (r.kind !== 'value') throw new Error('expected a value');
    expect(r.ohms).toBeCloseTo((47 * 100) / 147, 3);
  });

  it('shows overload across an open circuit', () => {
    const n = net(
      R('R1', 'a', 'm', 10),
      { id: 'S', kind: 'switch', a: 'm', b: 'b', closed: false, contactOhms: 0.001 },
    );
    expect(measureResistance(n, 'a', 'b').kind).toBe('overload');
  });

  it('treats deactivated voltage sources as shorts (Thevenin resistance)', () => {
    // From p to ground: 10 Ω in series with the source (shorted) → 10 Ω
    // in parallel with the 40 Ω load → 8 Ω.
    const n = net(
      { id: 'V', kind: 'source', a: 's', b: GROUND, volts: 28 },
      R('Rs', 's', 'p', 10),
      R('L', 'p', GROUND, 40),
    );
    const r = measureResistance(n, 'p', GROUND);
    if (r.kind !== 'value') throw new Error('expected a value');
    expect(r.ohms).toBeCloseTo(8, 3);
  });
});

describe('robustness', () => {
  it('flags nodes with no path to ground as floating', () => {
    const n = net(
      battery(12),
      R('R1', 'p', GROUND, 10),
      R('Risland', 'x', 'y', 10),
    );
    const s = solveCircuit(n);
    expect(s.floating.has('x')).toBe(true);
    expect(s.floating.has('p')).toBe(false);
    expect(measureVoltage(s, 'x', GROUND).kind).toBe('undefined');
  });

  it('rejects a loop of ideal voltage sources', () => {
    const n = net(
      { id: 'V1', kind: 'source', a: 'p', b: GROUND, volts: 12 },
      { id: 'V2', kind: 'source', a: 'p', b: GROUND, volts: 9 },
    );
    expect(() => solveCircuit(n)).toThrow(CircuitSolveError);
  });
});
