import { PENALTY_PER_MISSED_CHECK } from './checks';
import type { NodeId } from '../../simulation/circuit';
import type { FaultScenario } from './faults';
import { SLOTS, thePart, type SlotId, type StationConfig } from './station';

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
  /** A replacement fuse that blew again because the fault that blew it was still there. */
  blewAgain?: boolean;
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
  /** Walkthrough questions answered wrong on the first try (0 when there were none). */
  checksMissed?: number;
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
  const fault = thePart(scenario.slot);
  const lines: ScoreLine[] = [];

  lines.push({
    id: 'restoration',
    label: 'Fixed the station',
    rule: '40 if all equipment works and every fuse is the right size',
    max: 40,
    earned: record.restored ? 40 : 0,
    detail: record.restored ? 'Everything works again.' : 'The station was not fixed.',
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
    label: 'Found the right part',
    rule: `20, minus ${DIAGNOSIS_PENALTY_PER_WRONG_SLOT} for each good part replaced first`,
    max: 20,
    earned: firstFaultService === -1 ? 0 : Math.max(0, 20 - DIAGNOSIS_PENALTY_PER_WRONG_SLOT * wrongBefore),
    detail:
      firstFaultService === -1
        ? `You never replaced ${fault}.`
        : wrongBefore === 0
          ? `You replaced ${fault} first.`
          : `You replaced ${wrongBefore} good part${wrongBefore > 1 ? 's' : ''} before ${fault}.`,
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
    label: 'Measured before replacing',
    rule: '10 for measuring across the broken part, 5 for measuring the current through it, both before replacing it',
    max: 15,
    earned: (isolated ? 10 : 0) + (currentEvidence ? 5 : 0),
    detail: [
      isolated ? `You measured across ${fault}.` : `You did not measure across ${fault} first.`,
      currentEvidence ? 'You measured its current.' : 'You did not measure its current.',
    ].join(' '),
  });

  const verified =
    record.restored &&
    record.restoredSinceMs !== null &&
    measurements.some((m) => verifiesHabitat(m) && m.atMs >= record.restoredSinceMs!);
  lines.push({
    id: 'verification',
    label: 'Checked the fix',
    rule: '10 for measuring Point 7, 8 or 9 (or a load’s current) after the fix',
    max: 10,
    earned: verified ? 10 : 0,
    detail: verified ? 'You measured to confirm the fix.' : 'You did not measure to confirm the fix.',
  });

  const penalized = interventions.filter((i) => i.kind === 'unnecessary' || i.kind === 'incorrect-part').length;
  const missed = record.checksMissed ?? 0;
  const deductions =
    PENALTY_PER_INTERVENTION * (penalized + record.safetyViolations) +
    PENALTY_PER_HINT * record.hintsUsed +
    PENALTY_PER_MISSED_CHECK * missed;
  lines.push({
    id: 'efficiency',
    label: 'Careful work',
    rule: `15, minus ${PENALTY_PER_INTERVENTION} per wrong replacement or safety mistake, ${PENALTY_PER_HINT} per hint, ${PENALTY_PER_MISSED_CHECK} per question missed on the first try`,
    max: 15,
    earned: Math.max(0, 15 - deductions),
    detail: `${penalized} wrong replacement${penalized === 1 ? '' : 's'}, ${record.safetyViolations} safety mistake${record.safetyViolations === 1 ? '' : 's'}, ${record.hintsUsed} hint${record.hintsUsed === 1 ? '' : 's'}${missed > 0 ? `, ${missed} question${missed === 1 ? '' : 's'} missed` : ''}.`,
  });

  const total = lines.reduce((sum, l) => sum + l.earned, 0);
  const rating = total >= 90 ? 'Exemplary' : total >= 75 ? 'Proficient' : total >= 50 ? 'Developing' : 'Needs review';
  return { lines, total, max: 100, rating };
}
