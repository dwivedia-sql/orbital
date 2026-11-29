import { solveCircuit } from './solver';
import type { Fuse, Netlist, Solution } from './types';

export interface ProtectionEvent {
  fuseId: string;
  amps: number;
  ratingAmps: number;
}

export interface ProtectedSolution {
  netlist: Netlist;
  solution: Solution;
  /** Fuses that blew during this evaluation, in the order they cleared. */
  events: ProtectionEvent[];
}

/**
 * Solves the circuit, then lets overloaded fuses blow until the circuit is
 * stable.
 *
 * Only one fuse blows per pass: the one with the highest overload ratio.
 * A fuse's clearing time falls steeply as I/I_rated rises, so the most
 * overloaded fuse opens first, and opening it can relieve every other
 * fuse. Re-solving after each blow captures that cascade deterministically.
 *
 * Returns a new netlist; the input is not mutated.
 */
export function solveWithProtection(input: Netlist): ProtectedSolution {
  let netlist: Netlist = { elements: input.elements.map((e) => ({ ...e })) };
  const events: ProtectionEvent[] = [];

  const maxPasses = netlist.elements.length + 1;
  for (let pass = 0; pass < maxPasses; pass++) {
    const solution = solveCircuit(netlist);

    let worst: { fuse: Fuse; amps: number; ratio: number } | null = null;
    for (const el of netlist.elements) {
      if (el.kind !== 'fuse' || el.blown) continue;
      const amps = Math.abs(solution.currents.get(el.id) ?? 0);
      const ratio = amps / el.ratingAmps;
      if (ratio > 1 && (worst === null || ratio > worst.ratio)) {
        worst = { fuse: el, amps, ratio };
      }
    }

    if (worst === null) return { netlist, solution, events };

    events.push({ fuseId: worst.fuse.id, amps: worst.amps, ratingAmps: worst.fuse.ratingAmps });
    const blownId = worst.fuse.id;
    netlist = {
      elements: netlist.elements.map((e) =>
        e.id === blownId && e.kind === 'fuse' ? { ...e, blown: true } : e,
      ),
    };
  }

  // Unreachable: each pass blows a distinct fuse, so passes are bounded.
  return { netlist, solution: solveCircuit(netlist), events };
}
