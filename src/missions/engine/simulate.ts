import { GROUND, measureCurrent, solveWithProtection, type Solution } from '../../simulation/circuit';
import type {
  CabinAir,
  LoadState,
  LoadStatus,
  ProtectionViolation,
  SlotId,
  StationConfig,
  StationDefinition,
  StationSnapshot,
  StationStatus,
} from '../types';
import { DEFAULT_AIR } from './cabin';
import { getPart } from './parts';

/** Plain-English status shown to students. The technical names live in the glossary. */
export const LOAD_STATE_LABEL: Record<LoadState, string> = {
  nominal: 'Working',
  undervoltage: 'Low voltage',
  overvoltage: 'Too much voltage',
  offline: 'No power',
};

const OFFLINE_BELOW_VOLTS = 0.5;

function classify(volts: number, spec: { minVolts: number; maxVolts: number }): LoadState {
  if (volts < OFFLINE_BELOW_VOLTS) return 'offline';
  if (volts < spec.minVolts) return 'undervoltage';
  if (volts > spec.maxVolts) return 'overvoltage';
  return 'nominal';
}

export function evaluate(station: StationDefinition, config: StationConfig, solution: Solution): StationStatus {
  const v = (node: string) => solution.voltages.get(node) ?? 0;

  const loads: Record<SlotId, LoadStatus> = {};
  for (const id of station.loadIds) {
    const slot = station.slots[id]!;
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
  for (const slot of station.fuseIds) {
    const harnessAmps = station.slots[slot]!.harnessRatingAmps;
    if (harnessAmps === undefined) continue;
    const fuseAmps = getPart(config.installed[slot]!).ratingAmps!;
    if (fuseAmps > harnessAmps) violations.push({ slot, fuseAmps, harnessAmps });
  }

  const allNominal = station.loadIds.every((id) => loads[id]!.state === 'nominal');

  return {
    batteryVolts: v(station.nodes.battery) - v(GROUND),
    busVolts: v(station.nodes.bus),
    branchVolts: v(station.branch.node),
    totalAmps: -measureCurrent(solution, 'BAT'),
    loads,
    violations,
    energized: config.switches[station.mainBreaker] === true,
    restored: allNominal && violations.length === 0,
  };
}

/**
 * Runs the full physical model for a configuration: build the netlist,
 * solve it, let overloaded fuses blow, and record any blown fuse back into
 * the configuration so the damage persists until the fuse is replaced.
 */
export function simulateStation(
  station: StationDefinition,
  input: StationConfig,
  air: CabinAir = DEFAULT_AIR,
): StationSnapshot {
  const { netlist, solution, events } = solveWithProtection(station.buildNetlist(input, air));
  const config: StationConfig =
    events.length === 0
      ? input
      : { ...input, blownFuses: [...input.blownFuses, ...events.map((e) => e.fuseId)] };
  return { config, netlist, solution, status: evaluate(station, config, solution), events };
}

/** The station as a fault scenario leaves it, before the player touches anything. */
export function faultedConfig(station: StationDefinition, scenario: { slot: SlotId; override: StationConfig['faults'][SlotId] }): StationConfig {
  return { ...station.nominalConfig(), faults: { [scenario.slot]: scenario.override } };
}
