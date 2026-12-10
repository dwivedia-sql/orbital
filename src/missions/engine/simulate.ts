import { GROUND, measureCurrent, solveWithProtection, type Solution } from '../../simulation/circuit';
import type {
  CabinAir,
  ControllerSpec,
  LoadState,
  LoadStatus,
  ProtectionViolation,
  SensorStatus,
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
  standby: 'Standby',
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

/** Working as intended: running in its window, or switched off on purpose by its controller. */
export const loadIsFine = (state: LoadState) => state === 'nominal' || state === 'standby';

export function evaluate(
  station: StationDefinition,
  config: StationConfig,
  solution: Solution,
  air: CabinAir = DEFAULT_AIR,
): StationStatus {
  const v = (node: string) => solution.voltages.get(node) ?? 0;

  const loads: Record<SlotId, LoadStatus> = {};
  for (const id of station.loadIds) {
    const slot = station.slots[id]!;
    const spec = slot.load!;
    const volts = v(slot.terminals[0]) - v(slot.terminals[1]);
    const amps = measureCurrent(solution, id);
    const ratedWatts = spec.nominalVolts ** 2 / getPart(config.installed[id]!).ohms!;
    const relay = spec.controlledBy;
    const standby =
      relay !== undefined &&
      config.switches[relay] !== true &&
      v(station.slots[relay]!.terminals[0]) > OFFLINE_BELOW_VOLTS &&
      volts < OFFLINE_BELOW_VOLTS;
    loads[id] = {
      id,
      volts,
      amps,
      watts: volts * amps,
      powerRatio: (volts * amps) / ratedWatts,
      state: standby ? 'standby' : classify(volts, spec),
    };
  }

  const sensors: Record<string, SensorStatus> = {};
  for (const sensor of station.sensors ?? []) {
    const value = sensor.reads(solution);
    const truth = sensor.truth(air);
    sensors[sensor.id] = {
      id: sensor.id,
      value,
      truth,
      accurate: value !== null && Math.abs(value - truth) <= sensor.tolerance,
    };
  }

  const violations: ProtectionViolation[] = [];
  for (const slot of station.fuseIds) {
    const harnessAmps = station.slots[slot]!.harnessRatingAmps;
    if (harnessAmps === undefined) continue;
    const fuseAmps = getPart(config.installed[slot]!).ratingAmps!;
    if (fuseAmps > harnessAmps) violations.push({ slot, fuseAmps, harnessAmps });
  }

  const allLoadsFine = station.loadIds.every((id) => loadIsFine(loads[id]!.state));
  const allSensorsTrue = Object.values(sensors).every((x) => x.accurate);

  return {
    batteryVolts: v(station.nodes.battery) - v(GROUND),
    busVolts: v(station.nodes.bus),
    branchVolts: v(station.branch.node),
    totalAmps: -measureCurrent(solution, 'BAT'),
    loads,
    sensors,
    violations,
    energized: config.switches[station.mainBreaker] === true,
    restored: allLoadsFine && allSensorsTrue && violations.length === 0,
  };
}

/**
 * What each controller does with its sensor's reading. Returns the same
 * config object when no relay changes, so the caller can tell.
 */
function runControllers(station: StationDefinition, config: StationConfig, solution: Solution): StationConfig {
  let next = config;
  for (const c of station.controllers ?? []) {
    const reading = station.sensors?.find((s) => s.id === c.sensor)?.reads(solution) ?? null;
    const closed = config.switches[c.relay] === true;
    const want = thermostat(c, reading, closed);
    if (want !== closed) next = { ...next, switches: { ...next.switches, [c.relay]: want } };
  }
  return next;
}

/** Close at or above onAbove, open at or below offBelow, hold in between. No reading: open. */
export function thermostat(c: ControllerSpec, reading: number | null, closed: boolean): boolean {
  if (reading === null) return false;
  if (reading >= c.onAbove) return true;
  if (reading <= c.offBelow) return false;
  return closed;
}

/** A relay that switches changes the circuit, so the station is solved again. This many passes is plenty. */
const MAX_CONTROL_PASSES = 3;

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
  let config = input;
  const allEvents: StationSnapshot['events'] = [];
  for (let pass = 1; ; pass++) {
    const { netlist, solution, events } = solveWithProtection(station.buildNetlist(config, air));
    if (events.length > 0) {
      allEvents.push(...events);
      config = { ...config, blownFuses: [...config.blownFuses, ...events.map((e) => e.fuseId)] };
    }
    const switched = runControllers(station, config, solution);
    if (switched === config || pass >= MAX_CONTROL_PASSES) {
      return { config, netlist, solution, status: evaluate(station, config, solution, air), air, events: allEvents };
    }
    config = switched;
  }
}

/** The station as a fault scenario leaves it, before the player touches anything. */
export function faultedConfig(station: StationDefinition, scenario: { slot: SlotId; override: StationConfig['faults'][SlotId] }): StationConfig {
  return { ...station.nominalConfig(), faults: { [scenario.slot]: scenario.override } };
}
