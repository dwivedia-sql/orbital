/**
 * Netlist vocabulary for the circuit engine.
 *
 * Every element connects two nodes, `a` and `b`. Currents reported by the
 * solver are signed in the a → b direction (conventional current). For a
 * voltage source, `a` is the positive terminal, so a source that is
 * delivering power reports a negative a → b current.
 */

export type NodeId = string;

/** The reference node. Every voltage is measured relative to it. */
export const GROUND: NodeId = 'gnd';

interface TwoTerminal {
  id: string;
  a: NodeId;
  b: NodeId;
}

export interface VoltageSource extends TwoTerminal {
  kind: 'source';
  volts: number;
}

export interface Resistor extends TwoTerminal {
  kind: 'resistor';
  ohms: number;
}

/** A powered device modeled as a linear resistance. */
export interface Load extends TwoTerminal {
  kind: 'load';
  ohms: number;
}

export interface Switch extends TwoTerminal {
  kind: 'switch';
  closed: boolean;
  /** Resistance across the contacts when closed. Burned contacts raise it. */
  contactOhms: number;
}

export interface Fuse extends TwoTerminal {
  kind: 'fuse';
  ratingAmps: number;
  blown: boolean;
  ohms: number;
}

export interface Connector extends TwoTerminal {
  kind: 'connector';
  connected: boolean;
  /** Mated-pin resistance. Corrosion raises it. */
  ohms: number;
}

export type CircuitElement = VoltageSource | Resistor | Load | Switch | Fuse | Connector;
export type ElementKind = CircuitElement['kind'];

export interface Netlist {
  elements: CircuitElement[];
}

export interface Solution {
  /** Node potential in volts relative to GROUND (ground itself is 0). */
  voltages: ReadonlyMap<NodeId, number>;
  /** Signed a → b current through each element, in amperes. */
  currents: ReadonlyMap<string, number>;
  /** Nodes with no conductive path to ground. Their potential is undefined. */
  floating: ReadonlySet<NodeId>;
}

export class CircuitSolveError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CircuitSolveError';
  }
}
