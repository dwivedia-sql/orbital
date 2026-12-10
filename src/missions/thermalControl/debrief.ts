import { formatAmps, formatOhms, formatVolts } from '../../lib/format';
import { coreConcepts } from '../engine/concepts';
import type { ConceptCheck, FaultScenario, LoadChange, MeasurementRecord, RepairExplanation, ScoreReport, StationSnapshot } from '../types';
import { expectedSenseVolts, ratedOhms, SLOTS, thermistorOhms, THERMOSTAT, thePart } from './station';

const reading = (v: number | null | undefined) => (v === null || v === undefined ? 'SENSOR FAULT' : `${v.toFixed(1)} °C`);

/**
 * Explains the repair from the player's own circuit. A pump fault is
 * Mission 01's story (a part stealing voltage); a sensor fault is a story
 * about information: what Point 7 read and what the thermostat believed.
 */
export function explainRepair(initial: StationSnapshot, final: StationSnapshot, scenario: FaultScenario): RepairExplanation {
  const slot = SLOTS[scenario.slot as keyof typeof SLOTS];
  const [a, b] = slot.terminals;
  const drop = (s: StationSnapshot) => Math.abs((s.solution.voltages.get(a) ?? 0) - (s.solution.voltages.get(b) ?? 0));
  const amps = (s: StationSnapshot) => Math.abs(s.solution.currents.get(scenario.slot) ?? 0);
  const ohms = (s: StationSnapshot) => (amps(s) > 1e-6 ? drop(s) / amps(s) : Infinity);

  const dropBefore = drop(initial);
  const dropAfter = drop(final);
  const ampsBefore = amps(initial);
  const ampsAfter = amps(final);
  const ohmsBefore = ohms(initial);
  const ohmsAfter = Number.isFinite(ohms(final)) ? ohms(final) : (ratedOhms(scenario.slot) ?? 0);

  const pump = (s: StationSnapshot) => s.status.loads.PUMP!;
  const loads: LoadChange[] = [{
    id: 'PUMP',
    tag: SLOTS.PUMP.tag,
    voltsBefore: pump(initial).volts,
    voltsAfter: pump(final).volts,
    wattsBefore: pump(initial).watts,
    wattsAfter: pump(final).watts,
  }];

  const tag = thePart(scenario.slot);
  const Tag = thePart(scenario.slot, true);
  const after = final.status.sensors.TEMP!;
  const pumpAfter =
    pump(final).state === 'standby'
      ? `waits on standby until the cabin warms to ${THERMOSTAT.onAbove} °C`
      : `runs at ${formatVolts(pump(final).volts)} until the cabin cools to ${THERMOSTAT.offBelow} °C`;

  if (!scenario.seriesPath.includes('TH1')) {
    return {
      faultTag: tag, ohmsBefore, ohmsAfter, ampsBefore, ampsAfter, dropBefore, dropAfter, loads,
      paragraphs: [
        `${Tag} is in series with the pump, so its resistance adds to the pump’s. At ${formatOhms(ohmsBefore)}, it let only ${formatAmps(ampsBefore)} through and used up ${formatVolts(dropBefore)} of the ${formatVolts(initial.status.busVolts)} bus. The pump got ${formatVolts(pump(initial).volts)} and barely turned.`,
        'The thermostat was right the whole time: it read the room correctly and closed the relay. The relay just could not pass the power. A correct decision does not help if the power path is broken.',
        `The new part uses only ${formatVolts(dropAfter)}, so the pump gets its full voltage and ${pumpAfter}.`,
      ],
    };
  }

  const v7 = (s: StationSnapshot) => s.solution.voltages.get('tp7') ?? 0;
  const before = initial.status.sensors.TEMP!;
  const expected = expectedSenseVolts(before.truth, initial.status.busVolts);
  const rated = ratedOhms(scenario.slot);
  const consequence =
    before.value === null
      ? 'showed SENSOR FAULT and kept the pump off'
      : before.value < before.truth
        ? 'thought the cabin was cool and never started the pump'
        : 'thought the cabin was hot and ran the pump nonstop';
  const shouldBe =
    scenario.slot === 'J4' ? 'almost no resistance'
    : scenario.slot === 'TH1' ? `about ${formatOhms(thermistorOhms(initial.air.tempC))} at ${before.truth.toFixed(1)} °C`
    : formatOhms(rated ?? 0);

  return {
    faultTag: tag, ohmsBefore, ohmsAfter, ampsBefore, ampsAfter, dropBefore, dropAfter, loads,
    beforeNote: `thermostat: ${reading(before.value)}`,
    afterNote: `thermostat: ${reading(after.value)}`,
    paragraphs: [
      `${Tag} measured ${Number.isFinite(ohmsBefore) ? formatOhms(ohmsBefore) : 'open'} where it should have had ${shouldBe}. That changed how the sensor circuit shared the bus voltage: Point 7 read ${formatVolts(v7(initial))} instead of about ${formatVolts(expected)}. The thermostat turned that into ${reading(before.value)} while the room was ${before.truth.toFixed(1)} °C, so it ${consequence}.`,
      'The thermostat never feels the air. It only sees Point 7, so a corroded plug, an aged sensor and a wrong resistor all look like a change in temperature. That is why you compared it with the room thermometer, and why you measured the parts instead of trusting how they looked.',
      `With the new part, Point 7 reads ${formatVolts(v7(final))}, the thermostat reads ${reading(after.value)} in a ${after.truth.toFixed(1)} °C cabin, and the pump ${pumpAfter}.`,
    ],
    formula: 'V₇ = V_bus × R_th ÷ (R_ref + R_th)  ·  R_series = R₁ + R₂ + …',
    readings: [
      { label: 'Point 7', before: formatVolts(v7(initial)), after: formatVolts(v7(final)) },
      { label: 'Thermostat', before: reading(before.value), after: reading(after.value) },
      { label: 'Room', before: `${before.truth.toFixed(1)} °C`, after: `${after.truth.toFixed(1)} °C` },
    ],
  };
}

/** Mission 01's six concepts, plus the one this mission is about. */
export function conceptsDemonstrated(measurements: MeasurementRecord[], firedInsights: string[], report: ScoreReport): ConceptCheck[] {
  const divider = firedInsights.includes('divider') || firedInsights.includes('kvl');
  // This mission's own unplugged notes stand in for the shared continuity note.
  const unplugged = firedInsights.some((id) => id === 'sensor-unplugged' || id === 'pump-unplugged');
  return [
    ...coreConcepts(measurements, firedInsights, report).map((c) =>
      c.name === 'Continuity' && unplugged ? { ...c, demonstrated: true } : c,
    ),
    { name: 'Voltage divider', demonstrated: divider, how: 'You measured how the sensor circuit shares the bus voltage.' },
  ];
}
