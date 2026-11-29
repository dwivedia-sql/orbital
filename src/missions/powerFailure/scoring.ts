import type { NodeId } from '../../simulation/circuit';
import type { FaultScenario } from './faults';
import { SLOTS, type SlotId, type StationConfig } from './station';

export interface MeasurementRecord {
  seq: number;
  atMs: number;
  mode: 'voltage' | 'current' | 'resistance';
  red?: NodeId;
  black?: NodeId;
  target?: string;
  /** null means the ohmmeter read OL (open). */
  value: number | null;
  stationRestored: boolean;
}

/**
 * fix:            the faulty slot received its correct part.
 * incorrect-part: any slot received a part other than its specified one.
 * unnecessary:    a healthy, correctly fitted slot was replaced anyway.
 * repair:         undoing earlier damage (a blown fuse or wrong part) on a
 *                 non-faulty slot. Not penalized: the mistake that caused
 *                 it was already counted.
 */
export type InterventionKind = 'fix' | 'incorrect-part' | 'unnecessary' | 'repair';

export interface InterventionRecord {
  atMs: number;
  slot: SlotId;
  partId: string;
  kind: InterventionKind;
}

export function classifyIntervention(
  scenario: FaultScenario,
  config: StationConfig,
  slot: SlotId,
  partId: string,
): InterventionKind {
  const nominal = SLOTS[slot].nominalPartId;
  if (partId !== nominal) return 'incorrect-part';
  const needsWork =
    config.faults[slot] !== undefined ||
    config.blownFuses.includes(slot) ||
    config.installed[slot] !== nominal;
  if (!needsWork) return 'unnecessary';
  return slot === scenario.slot ? 'fix' : 'repair';
}

export interface MissionRecord {
  scenario: FaultScenario;
  measurements: MeasurementRecord[];
  interventions: InterventionRecord[];
  safetyViolations: number;
  /** Number of distinct hints the student asked for. */
  hintsUsed: number;
  restored: boolean;
  /** When the station most recently entered the restored state. */
  restoredSinceMs: number | null;
}

export interface ScoreLine {
  id: 'restoration' | 'diagnosis' | 'evidence' | 'verification' | 'efficiency';
  label: string;
  rule: string;
  earned: number;
  max: number;
  detail: string;
}

export interface ScoreReport {
  lines: ScoreLine[];
  total: number;
  max: number;
  rating: 'Exemplary' | 'Proficient' | 'Developing' | 'Needs review';
}

export const PENALTY_PER_INTERVENTION = 5;
export const PENALTY_PER_HINT = 2;
export const DIAGNOSIS_PENALTY_PER_WRONG_SLOT = 8;

/** True when a measurement isolates the faulty slot: probes on both of its terminals. */
export function isolatesSlot(m: MeasurementRecord, slot: SlotId): boolean {
  if (m.mode === 'current' || !m.red || !m.black) return false;
  const [t0, t1] = SLOTS[slot].terminals;
  return (m.red === t0 && m.black === t1) || (m.red === t1 && m.black === t0);
}

/** Two voltage readings sharing a reference, one on each side of the slot. */
export function bracketsSlot(ms: MeasurementRecord[], slot: SlotId): boolean {
  const [t0, t1] = SLOTS[slot].terminals;
  const voltage = ms.filter((m) => m.mode === 'voltage' && m.red && m.black);
  return voltage.some((a) =>
    voltage.some(
      (b) => a.black === b.black && ((a.red === t0 && b.red === t1) || (a.red === t1 && b.red === t0)),
    ),
  );
}

const HABITAT_NODES = new Set(['tp7', 'tp8', 'tp9']);
const HABITAT_ELEMENTS = new Set(['SW_HAB', 'F2', 'R_LIM', 'J1', 'J2', 'LIGHT', 'FAN']);

/** A live reading that actually shows the habitat loads are powered. */
export function verifiesHabitat(m: MeasurementRecord): boolean {
  if (!m.stationRestored) return false;
  if (m.mode === 'voltage') return m.red !== undefined && HABITAT_NODES.has(m.red);
  if (m.mode === 'current') return m.target !== undefined && HABITAT_ELEMENTS.has(m.target);
  return false;
}

export function scoreMission(record: MissionRecord): ScoreReport {
  const { scenario, measurements, interventions } = record;
  const faultTag = SLOTS[scenario.slot].tag;
  const lines: ScoreLine[] = [];

  lines.push({
    id: 'restoration',
    label: 'System restoration',
    rule: '40 if every load is in its operating window and every fuse is correctly sized',
    max: 40,
    earned: record.restored ? 40 : 0,
    detail: record.restored ? 'All habitat systems verified nominal by the simulation.' : 'Systems were not restored.',
  });

  const firstFaultService = interventions.findIndex((i) => i.slot === scenario.slot);
  const wrongBefore =
    firstFaultService === -1
      ? interventions.filter((i) => i.kind === 'unnecessary' || i.kind === 'incorrect-part').length
      : interventions
          .slice(0, firstFaultService)
          .filter((i) => i.slot !== scenario.slot && i.kind !== 'repair').length;
  lines.push({
    id: 'diagnosis',
    label: 'Correct diagnosis',
    rule: `20 − ${DIAGNOSIS_PENALTY_PER_WRONG_SLOT} per healthy component serviced before the faulty one`,
    max: 20,
    earned: firstFaultService === -1 ? 0 : Math.max(0, 20 - DIAGNOSIS_PENALTY_PER_WRONG_SLOT * wrongBefore),
    detail:
      firstFaultService === -1
        ? `${faultTag} was never serviced.`
        : wrongBefore === 0
          ? `${faultTag} was the first component you serviced.`
          : `${wrongBefore} healthy component${wrongBefore > 1 ? 's were' : ' was'} serviced before ${faultTag}.`,
  });

  const cutoff =
    firstFaultService === -1 ? Number.POSITIVE_INFINITY : interventions[firstFaultService]!.atMs;
  const beforeService = measurements.filter((m) => m.atMs <= cutoff);
  const isolated =
    beforeService.some((m) => isolatesSlot(m, scenario.slot)) || bracketsSlot(beforeService, scenario.slot);
  const currentEvidence = beforeService.some(
    (m) => m.mode === 'current' && m.target !== undefined && scenario.seriesPath.includes(m.target),
  );
  lines.push({
    id: 'evidence',
    label: 'Measurement evidence',
    rule: '10 for a reading that isolates the fault before servicing it, 5 for measuring current in the faulted path',
    max: 15,
    earned: (isolated ? 10 : 0) + (currentEvidence ? 5 : 0),
    detail: [
      isolated ? `Isolated ${faultTag} with probes on both sides.` : `No reading isolated ${faultTag} before it was serviced.`,
      currentEvidence ? 'Measured current in the faulted path.' : 'No current reading in the faulted path.',
    ].join(' '),
  });

  const verified =
    record.restored &&
    record.restoredSinceMs !== null &&
    measurements.some((m) => verifiesHabitat(m) && m.atMs >= record.restoredSinceMs!);
  lines.push({
    id: 'verification',
    label: 'Verification',
    rule: '10 for a live habitat-side reading (TP7–TP9 or a load current) after restoration',
    max: 10,
    earned: verified ? 10 : 0,
    detail: verified ? 'Restoration confirmed with a live reading.' : 'Restoration was not confirmed with a measurement.',
  });

  const penalized = interventions.filter((i) => i.kind === 'unnecessary' || i.kind === 'incorrect-part').length;
  const deductions =
    PENALTY_PER_INTERVENTION * (penalized + record.safetyViolations) + PENALTY_PER_HINT * record.hintsUsed;
  lines.push({
    id: 'efficiency',
    label: 'Efficiency & safety',
    rule: `15 − ${PENALTY_PER_INTERVENTION} per unnecessary or incorrect replacement or safety violation, − ${PENALTY_PER_HINT} per hint`,
    max: 15,
    earned: Math.max(0, 15 - deductions),
    detail: `${penalized} unnecessary or incorrect replacement${penalized === 1 ? '' : 's'}, ${record.safetyViolations} safety violation${record.safetyViolations === 1 ? '' : 's'}, ${record.hintsUsed} hint${record.hintsUsed === 1 ? '' : 's'}.`,
  });

  const total = lines.reduce((sum, l) => sum + l.earned, 0);
  const rating = total >= 90 ? 'Exemplary' : total >= 75 ? 'Proficient' : total >= 50 ? 'Developing' : 'Needs review';
  return { lines, total, max: 100, rating };
}
