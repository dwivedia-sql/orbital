import type { StationStatus } from './evaluate';
import { verifiesHabitat, type InterventionRecord, type MeasurementRecord } from './scoring';

export interface Objective {
  id: string;
  text: string;
  done: boolean;
}

export interface ObjectiveInputs {
  panelVisited: boolean;
  lockedOut: boolean;
  measurements: MeasurementRecord[];
  interventions: InterventionRecord[];
  status: StationStatus;
  restoredSinceMs: number | null;
}

const SUPPLY_NODES = new Set(['tp1', 'tp2', 'tp3']);
const HAB_NODES = new Set(['tp5', 'tp6', 'tp7', 'tp8', 'tp9']);
const HAB_ELEMENTS = new Set(['SW_HAB', 'F2', 'R_LIM', 'J1', 'J2', 'LIGHT', 'FAN']);

/**
 * The work order. Objectives describe the troubleshooting method, never
 * the answer: "service the suspected component" completes on any
 * replacement, and only the simulation can confirm the repair worked.
 */
export function workOrder(i: ObjectiveInputs): Objective[] {
  const supplyChecked = i.measurements.some(
    (m) => m.mode === 'voltage' && m.black === 'gnd' && m.red !== undefined && SUPPLY_NODES.has(m.red),
  );
  const traced = i.measurements.some(
    (m) =>
      (m.red !== undefined && HAB_NODES.has(m.red)) ||
      (m.black !== undefined && HAB_NODES.has(m.black)) ||
      (m.target !== undefined && HAB_ELEMENTS.has(m.target)),
  );
  const verified =
    i.status.restored &&
    i.restoredSinceMs !== null &&
    i.measurements.some((m) => verifiesHabitat(m) && m.atMs >= i.restoredSinceMs!);

  return [
    { id: 'access', text: 'Open the power panel', done: i.panelVisited },
    { id: 'supply', text: 'Check the battery: measure Point 3', done: supplyChecked },
    { id: 'trace', text: 'Measure along the Habitat B wiring', done: traced },
    { id: 'lockout', text: 'Turn off the main breaker', done: i.lockedOut },
    { id: 'service', text: 'Replace the broken part', done: i.interventions.length > 0 },
    { id: 'verify', text: 'Turn power on and measure Point 7', done: verified },
  ];
}
