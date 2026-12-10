import { nextCo2 } from '../engine/cabin';
import type { MissionDefinition } from '../types';
import { CHECKS } from './checks';
import { conceptsDemonstrated, explainRepair } from './debrief';
import { FAULT_SCENARIOS, PRESENTATION_SCENARIO_ID } from './faults';
import { nextHint } from './hints';
import { insightsFor } from './insights';
import { VERIFY_RULE, verifiesCooling, workOrder } from './objectives';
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
  nextHint,
  insights: insightsFor,
  verifies: verifiesCooling,
  verifyRule: VERIFY_RULE,
  checks: CHECKS,
  transfer: TRANSFER_QUESTIONS,
  explainRepair,
  conceptsDemonstrated,
};
