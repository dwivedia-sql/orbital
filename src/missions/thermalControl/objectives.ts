import type { MeasurementRecord, Objective, ObjectiveInputs } from '../types';

const PROOF_NODES = new Set(['tp5', 'tp6', 'tp7', 'tp8']);
const PROOF_ELEMENTS = new Set(['K1', 'J3', 'PUMP', 'R_REF', 'J4', 'TH1']);

/** A live reading after the fix that shows the thermostat's signal or the pump's power. */
export function verifiesCooling(m: MeasurementRecord): boolean {
  if (!m.stationRestored) return false;
  if (m.mode === 'voltage') return m.red !== undefined && PROOF_NODES.has(m.red);
  if (m.mode === 'current') return m.target !== undefined && PROOF_ELEMENTS.has(m.target);
  return false;
}

export const VERIFY_RULE = '10 for measuring Point 6, 7 or 8 (or the pump’s current) after the fix';

const SUPPLY_NODES = new Set(['tp1', 'tp2', 'tp3']);
const COOLING_NODES = new Set(['tp4', 'tp5', 'tp6', 'tp7', 'tp8']);

/**
 * The work order: the method, never the answer. Mission 02 adds one step
 * to Mission 01's: compare what the thermostat believes with the room.
 */
export function workOrder(i: ObjectiveInputs): Objective[] {
  const supplyChecked = i.measurements.some(
    (m) => m.mode === 'voltage' && m.black === 'gnd' && m.red !== undefined && SUPPLY_NODES.has(m.red),
  );
  const senseChecked = i.measurements.some((m) => m.mode === 'voltage' && m.red === 'tp7' && m.black === 'gnd');
  // Anything on the cooling system beyond the sense point itself: across a part, a resistance, or a current.
  const traced = i.measurements.some((m) =>
    m.mode === 'current'
      ? m.target !== undefined && (PROOF_ELEMENTS.has(m.target) || m.target === 'F3')
      : !(m.red === 'tp7' && m.black === 'gnd') &&
        ((m.red !== undefined && COOLING_NODES.has(m.red)) || (m.black !== undefined && COOLING_NODES.has(m.black))),
  );
  const verified =
    i.status.restored &&
    i.restoredSinceMs !== null &&
    i.measurements.some((m) => verifiesCooling(m) && m.atMs >= i.restoredSinceMs!);

  return [
    { id: 'access', text: 'Open the power panel', done: i.panelVisited },
    { id: 'supply', text: 'Check the battery: measure Point 3', done: supplyChecked },
    { id: 'sense', text: 'Measure what the thermostat sees: Point 7', done: senseChecked },
    { id: 'trace', text: 'Measure across the parts of the cooling system', done: traced },
    { id: 'lockout', text: 'Turn off the main breaker', done: i.lockedOut },
    { id: 'service', text: 'Replace the broken part', done: i.interventions.length > 0 },
    { id: 'verify', text: 'Turn power on and measure Point 7 again', done: verified },
  ];
}
