import { solveLinearSystem } from './linearSolve';
import {
  GROUND,
  type CircuitElement,
  type Netlist,
  type NodeId,
  type Solution,
  type VoltageSource,
} from './types';

/**
 * A tiny conductance from every node to ground, borrowed from SPICE (GMIN).
 * It keeps the matrix solvable when part of the circuit is cut off by an
 * open switch, and it doubles as a model of a real voltmeter's ~1 GΩ input:
 * a node isolated from ground but still tied to the supply reads the
 * supply voltage, exactly as it would on a bench.
 */
export const GMIN = 1e-9;

/** Conductance of a passive element in siemens, or null when it is open. */
export function conductanceOf(el: CircuitElement): number | null {
  switch (el.kind) {
    case 'resistor':
    case 'load':
      return 1 / el.ohms;
    case 'switch':
      return el.closed ? 1 / el.contactOhms : null;
    case 'fuse':
      return el.blown ? null : 1 / el.ohms;
    case 'connector':
      return el.connected ? 1 / el.ohms : null;
    case 'source':
      return null;
  }
}

export interface CurrentInjection {
  /** Current enters the circuit at this node... */
  into: NodeId;
  /** ...and leaves at this one. */
  outOf: NodeId;
  amps: number;
}

export interface SolveOptions {
  /** Replace every source with 0 V (a short). Used for resistance measurement. */
  deactivateSources?: boolean;
  injections?: CurrentInjection[];
}

/**
 * Solves a DC circuit with Modified Nodal Analysis.
 *
 * Unknowns: the potential of every non-ground node, plus the current
 * through every voltage source. For N nodes and M sources the system is
 *
 *   ┌ G  B ┐ ┌ v ┐   ┌ i ┐
 *   └ Bᵀ 0 ┘ └ j ┘ = └ e ┘
 *
 * G (N×N): conductance matrix. Each element of conductance g between
 *          nodes a and b adds +g on the two diagonals and −g off-diagonal.
 *          This is Kirchhoff's current law at every node, with Ohm's law
 *          (I = G·V) supplying each branch current.
 * B (N×M): +1 at a source's positive node, −1 at its negative node.
 * e (M):   the source voltages, enforcing v(a) − v(b) = V for each source.
 * i (N):   injected currents (only used by the ohmmeter).
 *
 * Solving yields every node voltage at once; element currents follow
 * from Ohm's law on each branch.
 */
export function solveCircuit(netlist: Netlist, options: SolveOptions = {}): Solution {
  const nodeIds = collectNodes(netlist);
  const index = new Map<NodeId, number>();
  nodeIds.forEach((id, i) => index.set(id, i));

  const sources = netlist.elements.filter((e): e is VoltageSource => e.kind === 'source');
  const n = nodeIds.length;
  const size = n + sources.length;

  const matrix = Array.from({ length: size }, () => new Array<number>(size).fill(0));
  const rhs = new Array<number>(size).fill(0);

  const add = (r: number | undefined, c: number | undefined, value: number) => {
    if (r === undefined || c === undefined) return; // ground row/column is eliminated
    matrix[r]![c]! += value;
  };

  for (let i = 0; i < n; i++) add(i, i, GMIN);

  for (const el of netlist.elements) {
    const g = conductanceOf(el);
    if (g === null) continue;
    const a = index.get(el.a);
    const b = index.get(el.b);
    add(a, a, g);
    add(b, b, g);
    add(a, b, -g);
    add(b, a, -g);
  }

  sources.forEach((src, k) => {
    const row = n + k;
    const pos = index.get(src.a);
    const neg = index.get(src.b);
    add(pos, row, 1);
    add(row, pos, 1);
    add(neg, row, -1);
    add(row, neg, -1);
    rhs[row] = options.deactivateSources ? 0 : src.volts;
  });

  for (const inj of options.injections ?? []) {
    const into = index.get(inj.into);
    const outOf = index.get(inj.outOf);
    if (into !== undefined) rhs[into]! += inj.amps;
    if (outOf !== undefined) rhs[outOf]! -= inj.amps;
  }

  const x = solveLinearSystem(matrix, rhs);

  const voltages = new Map<NodeId, number>([[GROUND, 0]]);
  nodeIds.forEach((id, i) => voltages.set(id, x[i]!));

  const currents = new Map<string, number>();
  for (const el of netlist.elements) {
    if (el.kind === 'source') continue;
    const g = conductanceOf(el);
    const dv = voltages.get(el.a)! - voltages.get(el.b)!;
    currents.set(el.id, g === null ? 0 : dv * g);
  }
  sources.forEach((src, k) => currents.set(src.id, x[n + k]!));

  return { voltages, currents, floating: findFloatingNodes(netlist) };
}

function collectNodes(netlist: Netlist): NodeId[] {
  const seen = new Set<NodeId>();
  for (const el of netlist.elements) {
    if (el.a !== GROUND) seen.add(el.a);
    if (el.b !== GROUND) seen.add(el.b);
  }
  return [...seen].sort();
}

/**
 * Union-find over every element that currently conducts (sources count,
 * since they pass current). Any node not in ground's set has no path to
 * the reference, so a voltmeter referenced to ground cannot give it a
 * meaningful reading.
 */
export function findFloatingNodes(netlist: Netlist): Set<NodeId> {
  const parent = new Map<NodeId, NodeId>();
  const find = (x: NodeId): NodeId => {
    let root = x;
    while (parent.get(root) !== root) root = parent.get(root)!;
    let cur = x;
    while (parent.get(cur) !== root) {
      const next = parent.get(cur)!;
      parent.set(cur, root);
      cur = next;
    }
    return root;
  };
  const union = (x: NodeId, y: NodeId) => parent.set(find(x), find(y));

  parent.set(GROUND, GROUND);
  for (const el of netlist.elements) {
    if (!parent.has(el.a)) parent.set(el.a, el.a);
    if (!parent.has(el.b)) parent.set(el.b, el.b);
  }
  for (const el of netlist.elements) {
    if (el.kind === 'source' || conductanceOf(el) !== null) union(el.a, el.b);
  }

  const groundRoot = find(GROUND);
  const floating = new Set<NodeId>();
  for (const node of parent.keys()) {
    if (find(node) !== groundRoot) floating.add(node);
  }
  return floating;
}
