import { CO2, COMFORT_TEMP_C, nextCo2 } from '../engine/cabin';
import { coreConcepts } from '../engine/concepts';
import type { MissionDefinition } from '../types';
import { CHECKS } from './checks';
import { explainRepair } from './debrief';
import { FAULT_SCENARIOS, PRESENTATION_SCENARIO_ID } from './faults';
import { nextHint } from './hints';
import { insightsFor } from './insights';
import { VERIFY_RULE, verifiesHabitat, workOrder } from './objectives';
import { SCHEMATIC } from './schematic';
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
  schematic: SCHEMATIC,
  briefing: {
    alertChip: 'Power failure',
    alert: 'Habitat B’s lights are out and its CO₂ scrubber has stopped. Comms still work.',
    goal: 'Find the broken part, replace it safely, and prove the fix with measurements.',
    meta: '6–12 minutes · Beginner · Ages 14+',
    story:
      'Habitat B is losing power. The lights are out and the CO₂ scrubber has stopped. Comms still work, so the battery is fine. Find the broken part, replace it, and prove it works.',
    steps: [
      'Go to the power panel on the left wall.',
      'Measure voltage across each part. A good part shows almost 0 V; the broken one shows a lot.',
      'Turn off the main breaker before you replace anything.',
      'Turn the main breaker back on, measure Point 7, and click Finish mission.',
    ],
    concepts: ['Voltage', 'Current', 'Resistance', 'Ohm’s law', 'Continuity', 'Troubleshooting'],
  },
  successChip: 'Power restored',
  successLine: 'The lights, CO₂ scrubber and comms all work again.',
  scenarios: FAULT_SCENARIOS,
  presentationScenarioId: PRESENTATION_SCENARIO_ID,
  initialAir: { co2ppm: CO2.start, tempC: COMFORT_TEMP_C },
  // The scrubber fan is on this mission's circuit: CO₂ climbs until it runs again.
  tickAir: (air, snap, dt) => ({ ...air, co2ppm: nextCo2(air.co2ppm, snap.status.loads.FAN?.state === 'nominal', dt) }),
  workOrder,
  panelHow: {
    trace:
      '{withV} the parts on the path from the battery to the lights and fan, one at a time, and compare each reading with what a working part should show. The Explanations box says what each reading means.',
    verify: '{click} Point 7. About 24 V means the habitat has power.',
    'verify-off': 'Click the main breaker, then click Turn power back on. Then measure Point 7.',
  },
  nextHint,
  insights: insightsFor,
  verifies: verifiesHabitat,
  verifyRule: VERIFY_RULE,
  checks: CHECKS,
  transfer: TRANSFER_QUESTIONS,
  explainRepair,
  conceptsDemonstrated: coreConcepts,
};
