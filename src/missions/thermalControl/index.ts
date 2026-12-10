import { nextCo2 } from '../engine/cabin';
import type { MissionDefinition } from '../types';
import { CHECKS } from './checks';
import { conceptsDemonstrated, explainRepair } from './debrief';
import { FAULT_SCENARIOS, PRESENTATION_SCENARIO_ID } from './faults';
import { nextHint } from './hints';
import { insightsFor } from './insights';
import { VERIFY_RULE, verifiesCooling, workOrder } from './objectives';
import { SCHEMATIC } from './schematic';
import { STATION } from './station';
import { TRANSFER_QUESTIONS } from './transfer';

/**
 * Cabin heat: the consoles and crew warm the air toward 30.5 °C, a little
 * faster the cooler it is. The pump at full power takes away 0.035 °C a
 * second, so a healthy loop cools a 30 °C cabin to 22 °C in about five
 * minutes, and a pump that never stops settles near 16.5 °C.
 */
export const CABIN_HEAT = { towardC: 30.5, tauSec: 400, pumpCoolingPerSec: 0.035 } as const;

/**
 * Mission 02, Thermal Control: the control room is too hot (or too cold),
 * yet every part has power. The thermostat believes the wrong temperature.
 * The player works out how it reads the room, through a voltage divider,
 * and finds what changed the divider.
 */
export const THERMAL_CONTROL: MissionDefinition = {
  id: 'thermal-control',
  number: '02',
  title: 'Thermal Control',
  station: STATION,
  schematic: SCHEMATIC,
  briefing: {
    alertChip: 'Temperature',
    alert: 'The control room is drifting out of the safe range, yet every part of the cooling system has power. The thermostat believes something the room thermometer does not.',
    goal: 'Work out how the thermostat reads the room, find the part that changes what it believes, and prove the fix.',
    meta: '8–15 minutes · Intermediate · Play Mission 01 first',
    story:
      'The control room has to stay between 18 and 27 °C, and right now it isn’t. The cooling pump only runs when the thermostat says the room is warm, and the thermostat only knows what one voltage tells it. Compare what it believes with the room thermometer, find out why they disagree, and fix it.',
    steps: [
      'Compare the thermostat with the room thermometer at the top of your screen.',
      'At the power panel, measure Point 7: that voltage is all the thermostat knows about the room.',
      'Measure across each part of the sensor and pump wiring. Turn off the main breaker before you replace anything.',
      'Turn the main breaker back on, measure Point 7 again, and click Finish mission.',
    ],
    concepts: ['Voltage', 'Resistance', 'Voltage divider', 'Sensors', 'Continuity', 'Troubleshooting'],
  },
  successChip: 'Cooling restored',
  successLine: 'The thermostat reads the room correctly and the coolant pump runs when it should.',
  scenarios: FAULT_SCENARIOS,
  presentationScenarioId: PRESENTATION_SCENARIO_ID,
  initialAir: { co2ppm: 2600, tempC: 30 },
  tickAir: (air, snap, dtSec) => {
    const dt = Math.min(dtSec, 5);
    const pump = snap.status.loads.PUMP!;
    const cooling = CABIN_HEAT.pumpCoolingPerSec * Math.min(1.2, Math.max(0, pump.powerRatio));
    const warming = (CABIN_HEAT.towardC - air.tempC) / CABIN_HEAT.tauSec;
    // The CO₂ scrubber is not on this circuit, so it keeps running.
    return { co2ppm: nextCo2(air.co2ppm, true, dt), tempC: air.tempC + (warming - cooling) * dt };
  },
  workOrder,
  panelHow: {
    sense:
      '{click} Point 7. That voltage is all the thermostat knows about the room. The Explanations box says what a healthy sensor circuit would read at this temperature.',
    trace:
      '{withV} each part of the sensor circuit and the pump wiring, one at a time. A plug, fuse or relay that works shows almost 0 V. With the power off, the Ω setting shows each part’s resistance, which you can compare with its label.',
    verify: '{click} Point 7. The thermostat should now agree with the room thermometer.',
    'verify-off': 'Click the main breaker, then click Turn power back on. Then measure Point 7.',
  },
  nextHint,
  insights: insightsFor,
  verifies: verifiesCooling,
  verifyRule: VERIFY_RULE,
  checks: CHECKS,
  transfer: TRANSFER_QUESTIONS,
  explainRepair,
  conceptsDemonstrated,
};
