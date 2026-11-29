import { solveCircuit } from './solver';
import type { Netlist, NodeId, Solution } from './types';

/** Readings above this are displayed as "OL" (open loop), like a real DMM. */
export const OHMMETER_OVERLOAD = 40e6;

/** Test current a typical handheld ohmmeter pushes through the unknown. */
export const OHMMETER_TEST_AMPS = 1e-3;

export type VoltageReading =
  | { kind: 'value'; volts: number }
  | { kind: 'undefined'; reason: 'floating' };

/**
 * Voltage is always a difference: the potential at the red probe minus the
 * potential at the black probe.
 */
export function measureVoltage(solution: Solution, red: NodeId, black: NodeId): VoltageReading {
  if (solution.floating.has(red) || solution.floating.has(black)) {
    return { kind: 'undefined', reason: 'floating' };
  }
  return {
    kind: 'value',
    volts: (solution.voltages.get(red) ?? 0) - (solution.voltages.get(black) ?? 0),
  };
}

/**
 * Current through one element, as a DC clamp meter reads it: the jaws
 * surround the conductor, so no circuit break is needed.
 */
export function measureCurrent(solution: Solution, elementId: string): number {
  return solution.currents.get(elementId) ?? 0;
}

export type ResistanceReading = { kind: 'value'; ohms: number } | { kind: 'overload' };

/**
 * Resistance between two nodes, measured the way an ohmmeter does it:
 * inject a known test current and read the voltage it produces, R = V / I.
 *
 * Sources are deactivated first (each becomes a 0 V short), so the result
 * is the Thevenin resistance seen between the probes. It includes every
 * parallel path through the rest of the circuit, which is why technicians
 * isolate a component before trusting an in-circuit reading.
 *
 * Callers must ensure the circuit is de-energized. A real ohmmeter on a
 * live circuit returns garbage and can be damaged.
 */
export function measureResistance(netlist: Netlist, red: NodeId, black: NodeId): ResistanceReading {
  if (red === black) return { kind: 'value', ohms: 0 };
  const solution = solveCircuit(netlist, {
    deactivateSources: true,
    injections: [{ into: red, outOf: black, amps: OHMMETER_TEST_AMPS }],
  });
  const volts = (solution.voltages.get(red) ?? 0) - (solution.voltages.get(black) ?? 0);
  const ohms = volts / OHMMETER_TEST_AMPS;
  return ohms > OHMMETER_OVERLOAD ? { kind: 'overload' } : { kind: 'value', ohms };
}
