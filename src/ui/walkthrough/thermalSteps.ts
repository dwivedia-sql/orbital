import { CHECKS } from '../../missions/thermalControl/checks';
import { verifiesCooling } from '../../missions/thermalControl/objectives';
import { STATION } from '../../missions/thermalControl/station';
import {
  acrossSlotOf,
  checkStep,
  currentThrough,
  FINISH,
  GO_TO_PANEL,
  LOCKOUT,
  MEASURING,
  powerOnStep,
  replaceStep,
  voltageAt,
  type TourContext,
  type TourStep,
} from './steps';

const acrossSlot = acrossSlotOf(STATION);
const believes = (c: TourContext) => {
  const t = c.sensors.TEMP;
  return t?.value === null || t?.value === undefined ? 'SENSOR FAULT' : `about ${t.value.toFixed(0)} °C`;
};
const room = (c: TourContext) => `${(c.sensors.TEMP?.truth ?? 30).toFixed(0)} °C`;

/**
 * Mission 02's walkthrough, for the Learn fault (a corroded sensor plug).
 * Mission 01 taught "find the part that uses up voltage". This one adds a
 * new idea: an instrument can be wrong while every part has power, so
 * first find out what the instrument actually measures.
 */
export const THERMAL_TOUR: TourStep[] = [
  {
    id: 'welcome',
    title: 'How this works',
    text: () => 'The control room is too hot and the cooling pump is idle. These steps show you how the thermostat reads the room, and why it is wrong. Click whatever is outlined, and answer the 4 questions along the way: guessing wrong costs points. It takes about 5 minutes.',
    next: 'Let’s go',
  },
  {
    id: 'compare',
    title: 'Two thermometers disagree',
    text: (c) => `Look at the top of the screen. The room thermometer says ${room(c)}, but the thermostat says ${believes(c)}. The pump only runs when the thermostat says the room is warm.`,
    target: () => 'hud-air',
    next: 'Got it',
  },
  GO_TO_PANEL,
  {
    id: 'diagram',
    title: 'This is the cooling circuit',
    text: () => 'On the left, a 10 kΩ resistor, a plug and a thermistor share the 28 V bus. The thermostat in the middle reads the voltage at Point 7 and works the pump relay. It never feels the air.',
    target: () => 'controller-TEMP',
    next: 'Got it',
    needs: { panel: true },
  },
  {
    id: 'battery',
    title: 'Check the battery',
    text: (c) => (c.meterMode === 'voltage' ? 'Click Point 3 on the diagram. The meter on the right shows the voltage.' : 'Click V (volts) on the meter.'),
    target: (c) => (c.meterMode === 'voltage' ? 'tp-tp3' : 'dial-voltage'),
    done: (c) => voltageAt(c, 'tp3'),
    result: 'About 28 V. Every part has power: this time the problem is information.',
    needs: MEASURING,
  },
  checkStep(CHECKS.divider, 'Predict first'),
  {
    id: 'sense',
    title: 'Measure what the thermostat sees',
    text: (c) => (c.meterMode === 'voltage' ? 'Click Point 7.' : 'Click V (volts) on the meter.'),
    target: (c) => (c.meterMode === 'voltage' ? 'tp-tp7' : 'dial-voltage'),
    done: (c) => voltageAt(c, 'tp7'),
    result: 'About 16.4 V, not 12.4 V. Too much of the voltage is landing below Point 7.',
    needs: MEASURING,
  },
  checkStep(CHECKS.belief, 'What does it believe?'),
  {
    id: 'plug',
    title: 'Test the sensor plug',
    text: () => 'Click the sensor plug to measure the voltage across it. A good plug shows almost 0 V.',
    target: () => 'part-J4',
    done: (c) => acrossSlot(c, 'J4'),
    result: 'About 7 V across a plug that should show almost 0 V.',
    needs: MEASURING,
  },
  {
    id: 'plug-current',
    title: 'Measure the current',
    text: (c) => (c.meterMode === 'current' ? 'Now click the sensor plug again.' : 'Click A (amps) on the meter.'),
    target: (c) => (c.meterMode === 'current' ? 'part-J4' : 'dial-current'),
    done: (c) => currentThrough(c, 'J4'),
    needs: MEASURING,
    result: 'About 1.2 mA. R = V ÷ I = 7 V ÷ 0.0012 A ≈ 6 kΩ in a plug that should be almost 0 Ω. That extra resistance sits on the thermistor’s side, so it looks like a cold room.',
  },
  LOCKOUT,
  checkStep(CHECKS.swap, 'One more what-if'),
  replaceStep('J4', 'conn-circ', {
    name: 'the sensor plug',
    pick: 'Pick the circular connector and click Install.',
    wrong: 'Click the sensor plug, then Replace, and pick the circular connector.',
    result: 'New sensor plug installed.',
  }),
  powerOnStep('The thermostat reads the room correctly, so it started the pump.'),
  checkStep(CHECKS.verify, 'Predict the result'),
  {
    id: 'verify',
    title: 'Prove it works',
    text: (c) => (c.meterMode === 'voltage' ? 'Click Point 7. About 12.4 V means the thermostat sees the real temperature.' : 'Click V (volts) on the meter.'),
    target: (c) => (c.meterMode === 'voltage' ? 'tp-tp7' : 'dial-voltage'),
    done: (c) =>
      c.restoredSinceMs !== null && c.measurements.some((m) => verifiesCooling(m) && m.atMs >= c.restoredSinceMs!),
    result: 'Point 7 reads about 12.4 V, and the thermostat matches the room.',
    needs: MEASURING,
  },
  {
    id: 'see-it',
    title: 'See the result',
    text: () => 'Click Close (top right) and watch the temperature at the top of the screen: the pump is cooling the room.',
    target: () => 'panel-close',
    done: (c) => c.overlay === null,
    result: 'Thermostat and room agree, and the cabin is cooling.',
  },
  FINISH,
];
