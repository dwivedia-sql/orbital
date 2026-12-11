import { formatVolts } from '../../lib/format';
import { bracketsSlot, isolatesSlot } from '../engine/scoring';
import { replugHint, unpluggedPlug } from '../engine/station';
import type { Hint, HintInputs } from '../types';
import { workOrder } from './objectives';
import { expectedSenseVolts, STATION } from './station';

/**
 * The next nudge for wherever the student is. Like Mission 01, hints teach
 * the method and never name the faulty part. They can use what the student
 * can already see in the room: whether the thermostat agrees with the
 * room thermometer, and whether the pump is running.
 */
export function nextHint(i: HintInputs): Hint {
  const objectives = workOrder(i);
  const done = (id: string) => objectives.find((o) => o.id === id)!.done;
  const isolated =
    i.measurements.some((m) => isolatesSlot(STATION, m, i.scenario.slot)) || bracketsSlot(STATION, i.measurements, i.scenario.slot);
  const sensor = i.status.sensors.TEMP;
  const room = sensor?.truth ?? 0;
  // In a pump fault the thermostat agrees with the room whenever the power is on, so the hints follow the pump.
  const sensorRight = !i.scenario.seriesPath.includes('TH1');
  const powerOn = i.config.switches[STATION.mainBreaker] === true;

  if (!done('access')) {
    return { id: 'access', text: 'Go to the power panel on the left wall and open it.' };
  }
  if (!done('supply')) {
    return {
      id: 'supply',
      text: 'Check the battery first. Set the meter to V and click Point 3. If it reads about 28 V, the battery is fine.',
    };
  }

  if (i.interventions.length === 0) {
    if (!done('sense')) {
      return {
        id: 'sense',
        text: 'Compare the thermostat with the room thermometer. The thermostat never feels the air: it works out the temperature from the voltage at Point 7. Measure Point 7.',
      };
    }
    if (!isolated && sensorRight) {
      if (!i.hintsUsed.includes('isolate-1')) {
        return {
          id: 'isolate-1',
          text: 'The thermostat agrees with the room, so its signal is fine. The pump is the problem. Measure across each part on the pump wiring: a good switch, plug or fuse shows almost 0 V.',
        };
      }
      return { id: 'isolate-2', text: `Look ${i.scenario.hintRegion}. Measure across every part there with the pump running.` };
    }
    if (!isolated && !i.hintsUsed.includes('isolate-1')) {
      return {
        id: 'isolate-1',
        text: `At ${room.toFixed(0)} °C, Point 7 should read about ${formatVolts(expectedSenseVolts(room, i.status.busVolts))}. The reference resistor, the sensor plug and the thermistor share the bus voltage. Measure across each one. The plug should show almost 0 V.`,
      };
    }
    if (!isolated && !i.hintsUsed.includes('isolate-2')) {
      return {
        id: 'isolate-2',
        text: 'Voltages only tell you the share is wrong, not which part changed. Turn off the power and measure each part’s resistance. Compare with its label: the reference resistor is 10 kΩ, the thermistor about 8 kΩ at 30 °C.',
      };
    }
    if (!isolated) {
      return { id: 'isolate-3', text: `Look ${i.scenario.hintRegion}. Measure each part there.` };
    }
    if (powerOn) {
      return { id: 'lockout', text: 'Found it? Turn off the power first: click the main breaker, then Turn off power.' };
    }
    return { id: 'replace', text: 'Click the broken part, choose Replace, and pick the part with the value it should have.' };
  }

  if (!i.status.restored) {
    if (!powerOn) {
      return { id: 're-energize', text: 'Turn the power back on: click the main breaker, then Turn power back on.' };
    }
    const unplugged = unpluggedPlug(STATION, i.config);
    if (unplugged) return replugHint(STATION, unplugged);
    if (i.config.blownFuses.length > 0) {
      return {
        id: 'blown-again',
        text: 'A fuse blew. Either it is too small for the current, or something after it lets far too much current through. Turn off the power and find out which before you replace it again.',
      };
    }
    return {
      id: 'still-failing',
      text: 'Still not right. Check the thermostat against the room thermometer again. Either that wasn’t the broken part, or the new part has the wrong value. Measure again.',
    };
  }

  if (!done('verify')) {
    return {
      id: 'verify',
      text: `Prove it: click Point 7. At ${room.toFixed(1)} °C it should read about ${formatVolts(expectedSenseVolts(room, i.status.busVolts))}, and the thermostat should match the room.`,
    };
  }
  return { id: 'submit', text: 'Everything checks out. Click Finish mission.' };
}
