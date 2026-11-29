import {
  GROUND,
  measureCurrent,
  solveWithProtection,
  type Netlist,
  type ProtectionEvent,
  type Solution,
} from '../../simulation/circuit';
import { getPart } from './parts';
import {
  buildNetlist,
  LOAD_IDS,
  SLOTS,
  type LoadId,
  type SlotId,
  type StationConfig,
} from './station';

export type LoadState = 'offline' | 'undervoltage' | 'nominal' | 'overvoltage';

/** Plain-English status shown to students. The technical names live in the glossary. */
export const LOAD_STATE_LABEL: Record<LoadState, string> = {
  nominal: 'Working',
  undervoltage: 'Low voltage',
  overvoltage: 'Too much voltage',
  offline: 'No power',
};

export interface LoadStatus {
  id: LoadId;
  volts: number;
  amps: number;
  watts: number;
  /** Delivered power relative to rated power. Drives lighting and fan speed in 3D. */
  powerRatio: number;
  state: LoadState;
}

export interface ProtectionViolation {
  slot: SlotId;
  fuseAmps: number;
  harnessAmps: number;
}

export interface StationStatus {
  batteryVolts: number;
  busVolts: number;
  habBusVolts: number;
  totalAmps: number;
  loads: Record<LoadId, LoadStatus>;
  violations: ProtectionViolation[];
  /** True while the main breaker connects the battery to the panel. */
  energized: boolean;
  /** Every load in its operating window and every fuse correctly sized. */
  restored: boolean;
}

export interface StationSnapshot {
  config: StationConfig;
  netlist: Netlist;
  solution: Solution;
  status: StationStatus;
  /** Fuses that blew as a consequence of this configuration change. */
  events: ProtectionEvent[];
}

const OFFLINE_BELOW_VOLTS = 0.5;

function classify(volts: number, spec: { minVolts: number; maxVolts: number }): LoadState {
  if (volts < OFFLINE_BELOW_VOLTS) return 'offline';
  if (volts < spec.minVolts) return 'undervoltage';
  if (volts > spec.maxVolts) return 'overvoltage';
  return 'nominal';
}

export function evaluate(config: StationConfig, solution: Solution): StationStatus {
  const v = (node: string) => solution.voltages.get(node) ?? 0;

  const loads = {} as Record<LoadId, LoadStatus>;
  for (const id of LOAD_IDS) {
    const slot = SLOTS[id];
    const spec = slot.load!;
    const volts = v(slot.terminals[0]) - v(slot.terminals[1]);
    const amps = measureCurrent(solution, id);
    const ratedWatts = spec.nominalVolts ** 2 / getPart(config.installed[id]!).ohms!;
    loads[id] = {
      id,
      volts,
      amps,
      watts: volts * amps,
      powerRatio: (volts * amps) / ratedWatts,
      state: classify(volts, spec),
    };
  }

  const violations: ProtectionViolation[] = [];
  for (const slot of ['F1', 'F2'] as const) {
    const fuseAmps = getPart(config.installed[slot]!).ratingAmps!;
    const harnessAmps = SLOTS[slot].harnessRatingAmps!;
    if (fuseAmps > harnessAmps) violations.push({ slot, fuseAmps, harnessAmps });
  }

  const allNominal = LOAD_IDS.every((id) => loads[id].state === 'nominal');

  return {
    batteryVolts: v('tp1') - v(GROUND),
    busVolts: v('tp3'),
    habBusVolts: v('tp7'),
    totalAmps: -measureCurrent(solution, 'BAT'),
    loads,
    violations,
    energized: config.switches.CB1,
    restored: allNominal && violations.length === 0,
  };
}

/**
 * Runs the full physical model for a configuration: build the netlist,
 * solve it, let overloaded fuses blow, and record any blown fuse back into
 * the configuration so the damage persists until the fuse is replaced.
 */
export function simulateStation(input: StationConfig): StationSnapshot {
  const { netlist, solution, events } = solveWithProtection(buildNetlist(input));
  const config: StationConfig =
    events.length === 0
      ? input
      : { ...input, blownFuses: [...input.blownFuses, ...events.map((e) => e.fuseId as SlotId)] };
  return { config, netlist, solution, status: evaluate(config, solution), events };
}
