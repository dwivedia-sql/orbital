import { formatAmps, formatOhms, formatVolts, formatWatts } from '../../lib/format';
import type { StationSnapshot } from './evaluate';
import type { FaultScenario } from './faults';
import type { MeasurementRecord, ScoreReport } from './scoring';
import { LOAD_IDS, ratedOhms, SLOTS, type LoadId } from './station';

export interface LoadChange {
  id: LoadId;
  tag: string;
  voltsBefore: number;
  voltsAfter: number;
  wattsBefore: number;
  wattsAfter: number;
}

export interface RepairExplanation {
  faultTag: string;
  /** Effective resistance of the faulty part before repair; Infinity for an open. */
  ohmsBefore: number;
  ohmsAfter: number;
  ampsBefore: number;
  ampsAfter: number;
  dropBefore: number;
  dropAfter: number;
  loads: LoadChange[];
  paragraphs: string[];
}

/**
 * Explains the repair using the student's own circuit: the faulted
 * solution the mission started from, against the solution they restored.
 */
export function explainRepair(initial: StationSnapshot, final: StationSnapshot, scenario: FaultScenario): RepairExplanation {
  const slot = SLOTS[scenario.slot];
  const [a, b] = slot.terminals;
  const drop = (s: StationSnapshot) => (s.solution.voltages.get(a) ?? 0) - (s.solution.voltages.get(b) ?? 0);
  const amps = (s: StationSnapshot) => Math.abs(s.solution.currents.get(scenario.slot) ?? 0);

  const dropBefore = Math.abs(drop(initial));
  const dropAfter = Math.abs(drop(final));
  const ampsBefore = amps(initial);
  const ampsAfter = amps(final);
  const ohmsBefore = ampsBefore > 1e-4 ? dropBefore / ampsBefore : Infinity;
  const ohmsAfter = ampsAfter > 1e-4 ? dropAfter / ampsAfter : (ratedOhms(scenario.slot) ?? 0);

  const loads: LoadChange[] = LOAD_IDS
    .filter((id) => initial.status.loads[id].state !== 'nominal')
    .map((id) => ({
      id,
      tag: SLOTS[id].tag,
      voltsBefore: initial.status.loads[id].volts,
      voltsAfter: final.status.loads[id].volts,
      wattsBefore: initial.status.loads[id].watts,
      wattsAfter: final.status.loads[id].watts,
    }));

  const tag = slot.tag;
  const supply = initial.status.busVolts;
  const paragraphs: string[] = [];

  if (Number.isFinite(ohmsBefore)) {
    paragraphs.push(
      `${tag} sits in series with ${loads.length > 1 ? 'the habitat loads' : 'its load'}, so its resistance adds directly to theirs. At ${formatOhms(ohmsBefore)}, Ohm’s law held the current through it to ${formatAmps(ampsBefore)}, and ${tag} itself consumed ${formatVolts(dropBefore)} of the ${formatVolts(supply)} bus. What was left was not enough to run the loads.`,
    );
  } else {
    paragraphs.push(
      `${tag} had failed open. An open circuit has effectively infinite resistance, so by I = V ÷ R no current could flow through it, and the full ${formatVolts(dropBefore)} of the bus appeared across the break instead of across the loads.`,
    );
  }
  paragraphs.push(
    `With the correct part fitted, ${tag} drops only ${formatVolts(dropAfter)} while carrying ${formatAmps(ampsAfter)}${Number.isFinite(ohmsAfter) && ohmsAfter > 0.05 ? ` (${formatVolts(dropAfter)} ÷ ${formatAmps(ampsAfter)} = ${formatOhms(ohmsAfter)})` : ''}. The rest of the voltage now reaches the loads, which is why they returned to their operating windows.`,
  );
  paragraphs.push(
    'The repair worked because the circuit’s resistance was restored to its design value, not because a part was swapped. A wrong-value part would have run the loads out of their window, and the simulation would have reported that.',
  );

  return { faultTag: tag, ohmsBefore, ohmsAfter, ampsBefore, ampsAfter, dropBefore, dropAfter, loads, paragraphs };
}

export function describeLoadChange(l: LoadChange): string {
  return `${l.tag}: ${formatVolts(l.voltsBefore)} → ${formatVolts(l.voltsAfter)} · ${formatWatts(l.wattsBefore)} → ${formatWatts(l.wattsAfter)}`;
}

export interface ConceptCheck {
  name: string;
  demonstrated: boolean;
  how: string;
}

/** Which learning objectives the student actually exercised, judged from their record. */
export function conceptsDemonstrated(
  measurements: MeasurementRecord[],
  firedInsights: string[],
  report: ScoreReport,
): ConceptCheck[] {
  const has = (mode: MeasurementRecord['mode']) => measurements.some((m) => m.mode === mode);
  const derivedR = firedInsights.some((id) => id.startsWith('ohms-law-'));
  const continuity =
    has('resistance') ||
    firedInsights.some((id) => ['open-full-voltage', 'continuity', 'switch-interrupt', 'healthy-conductor'].includes(id));
  const evidence = report.lines.find((l) => l.id === 'evidence')!.earned > 0;
  return [
    { name: 'Voltage', demonstrated: has('voltage'), how: 'Measured potential differences with the voltmeter.' },
    { name: 'Current', demonstrated: has('current'), how: 'Measured current with the clamp meter.' },
    { name: 'Resistance', demonstrated: has('resistance') || derivedR, how: 'Measured or derived a component’s resistance.' },
    { name: 'Ohm’s law', demonstrated: derivedR, how: 'Combined V and I on one component to compute R = V ÷ I.' },
    { name: 'Continuity', demonstrated: continuity, how: 'Tested or observed whether current had a complete path.' },
    { name: 'Troubleshooting', demonstrated: evidence && report.lines[0]!.earned > 0, how: 'Isolated the fault with evidence and restored the system.' },
  ];
}
