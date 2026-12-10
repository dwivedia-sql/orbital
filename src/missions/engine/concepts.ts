import type { ConceptCheck, MeasurementRecord, ScoreReport } from '../types';

/** The six circuit ideas every mission exercises, judged from the player's own record. */
export function coreConcepts(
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
    { name: 'Voltage', demonstrated: has('voltage'), how: 'You measured voltage.' },
    { name: 'Current', demonstrated: has('current'), how: 'You measured current.' },
    { name: 'Resistance', demonstrated: has('resistance') || derivedR, how: 'You measured or calculated resistance.' },
    { name: 'Ohm’s law', demonstrated: derivedR, how: 'You used V and I to calculate R = V ÷ I.' },
    { name: 'Continuity', demonstrated: continuity, how: 'You checked whether current had a complete path.' },
    { name: 'Troubleshooting', demonstrated: evidence && report.lines[0]!.earned > 0, how: 'You found the fault by measuring, then fixed it.' },
  ];
}
