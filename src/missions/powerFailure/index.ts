import { CO2, COMFORT_TEMP_C, nextCo2 } from '../engine/cabin';
import { coreConcepts } from '../engine/concepts';
import type { MissionDefinition } from '../types';
import { CHECKS } from './checks';
import { explainRepair } from './debrief';
import { FAULT_SCENARIOS, PRESENTATION_SCENARIO_ID } from './faults';
import { nextHint } from './hints';
import { insightsFor } from './insights';
import { VERIFY_RULE, verifiesHabitat, workOrder } from './objectives';
import { STATION } from './station';
import { TRANSFER_QUESTIONS } from './transfer';

/**
 * Mission 01, Power Failure: Habitat B's lights and CO₂ scrubber are
 * starving for voltage. The player traces the habitat feeder with a
 * multimeter, finds the faulty part, and replaces it safely.
 */
export const POWER_FAILURE: MissionDefinition = {
  id: 'power-failure',
  number: '01',
  title: 'Power Failure',
  station: STATION,
  successLine: 'The lights, CO₂ scrubber and comms all work again.',
  scenarios: FAULT_SCENARIOS,
  presentationScenarioId: PRESENTATION_SCENARIO_ID,
  initialAir: { co2ppm: CO2.start, tempC: COMFORT_TEMP_C },
  // The scrubber fan is on this mission's circuit: CO₂ climbs until it runs again.
  tickAir: (air, snap, dt) => ({ ...air, co2ppm: nextCo2(air.co2ppm, snap.status.loads.FAN?.state === 'nominal', dt) }),
  workOrder,
  nextHint,
  insights: insightsFor,
  verifies: verifiesHabitat,
  verifyRule: VERIFY_RULE,
  checks: CHECKS,
  transfer: TRANSFER_QUESTIONS,
  explainRepair,
  conceptsDemonstrated: coreConcepts,
};
