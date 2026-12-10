import { formatAmps, formatOhms, formatVolts } from '../../lib/format';
import { sharedInsights } from '../engine/insights';
import { slotAcross } from '../engine/station';
import type { Insight, MissionEvent, StationSnapshot, StationStatus } from '../types';
import { expectedSenseVolts, STATION, THERMOSTAT, thermistorOhms } from './station';

const SENSE_PARTS = new Set(['R_REF', 'J4', 'TH1']);
const reading = (v: number | null) => (v === null ? 'SENSOR FAULT' : `${v.toFixed(1)} °C`);

function restoredNote(next: StationStatus): Insight {
  const t = next.sensors.TEMP!;
  const pump = next.loads.PUMP!;
  return {
    id: 'restored',
    tone: 'success',
    title: 'Cooling restored',
    body: `The thermostat reads ${reading(t.value)} and the room is ${t.truth.toFixed(1)} °C: they agree. The pump is ${pump.state === 'standby' ? `on standby until the cabin reaches ${THERMOSTAT.onAbove} °C` : `running at ${formatVolts(pump.volts)} until the cabin falls to ${THERMOSTAT.offBelow} °C`}. Measure Point 7 to confirm, then click Finish mission.`,
  };
}

/**
 * Mission 02's field notes: the shared ones, Kirchhoff's law down the
 * sensor divider, and notes about sensors, dividers and the thermostat.
 */
export function insightsFor(event: MissionEvent, snap: StationSnapshot): Insight[] {
  const out = sharedInsights(STATION, event, snap, {
    kvl: { start: 'tp3', startName: 'Main bus', parts: ['R_REF', 'J4'], end: 'tp8', endName: 'thermistor' },
    restoredNote,
  }).filter((i) => i.id !== 'continuity');

  const sensor = snap.status.sensors.TEMP!;

  switch (event.type) {
    case 'measurement': {
      const m = event.record;
      if (m.mode === 'voltage' && m.red === 'tp7' && m.black === 'gnd' && snap.status.busVolts > 5 && sensor.value === null) {
        out.push({
          id: 'sensor-fault',
          tone: 'caution',
          title: 'Point 7 is at the full bus voltage',
          body: 'The reference resistor is using up no voltage, so no current is flowing through the sensor circuit. No real temperature gives this reading: that is why the thermostat shows SENSOR FAULT and keeps the pump off. Look for a break below Point 7.',
          formula: 'I = 0 → V_ref = I × R = 0',
        });
      } else if (m.mode === 'voltage' && m.red === 'tp7' && m.black === 'gnd' && snap.status.busVolts > 5) {
        out.push({
          id: 'divider',
          tone: 'concept',
          title: 'What the thermostat sees',
          body: `Point 7 sits between the 10 kΩ reference resistor and the thermistor, so it gets the thermistor’s share of the bus voltage. The thermostat turns ${formatVolts(m.value ?? 0)} into ${reading(sensor.value)}. At ${sensor.truth.toFixed(1)} °C, a healthy sensor circuit would give about ${formatVolts(expectedSenseVolts(sensor.truth, snap.status.busVolts))}.`,
          formula: 'V₇ = V_bus × R_th ÷ (R_ref + R_th)',
        });
      }
      if (m.mode === 'resistance' && m.value !== null && slotAcross(STATION, m.red, m.black) === 'TH1') {
        const room = snap.air.tempC;
        out.push({
          id: 'thermistor-table',
          tone: 'concept',
          title: 'Check a thermistor against its temperature',
          body: `A thermistor has no single right value: it is 10 kΩ at 25 °C and less when warmer. At ${room.toFixed(1)} °C, a healthy one reads about ${formatOhms(thermistorOhms(room))}. This one reads ${m.value > 4e7 ? 'OL (open)' : formatOhms(m.value)}.`,
          formula: 'R(T) = 10 kΩ × e^(3950 × (1/T − 1/298 K))',
        });
      }
      if (m.mode === 'current' && m.target && SENSE_PARTS.has(m.target)) {
        out.push({
          id: 'sensor-current',
          tone: 'concept',
          title: 'Sensor circuits carry tiny currents',
          body: `Only ${formatAmps(Math.abs(m.value ?? 0))} flows through the sensor circuit. More would warm the thermistor itself and make it read hot, so sensor circuits use big resistances. To find a fault here, compare voltages and resistances.`,
          formula: 'I = 28 V ÷ 18 kΩ ≈ 1.5 mA',
        });
      }
      break;
    }

    case 'connector':
      if (!event.connected && event.slot === 'J4') {
        out.push({
          id: 'sensor-unplugged',
          tone: 'concept',
          title: 'Sensor unplugged',
          body: 'With the sensor unplugged, no current flows through the reference resistor, so it uses up no voltage and Point 7 rises to the full bus voltage. No real temperature gives that reading, so the thermostat shows SENSOR FAULT and stops the pump to be safe.',
        });
      } else if (!event.connected && event.slot === 'J3') {
        out.push({
          id: 'pump-unplugged',
          tone: 'concept',
          title: 'Pump unplugged',
          body: 'The thermostat still reads the room and still works its relay, but the pump gets 0 V. The sensor circuit and the pump circuit are separate branches of the same bus.',
        });
      }
      break;

    case 'status': {
      const was = event.prev.loads.PUMP?.state;
      const now = event.next.loads.PUMP?.state;
      if ((was === 'standby' && now === 'nominal') || (was === 'nominal' && now === 'standby')) {
        out.push({
          id: 'hysteresis',
          tone: 'concept',
          title: now === 'nominal' ? 'The thermostat started the pump' : 'The thermostat stopped the pump',
          body: `It closes the relay at ${THERMOSTAT.onAbove} °C and opens it at ${THERMOSTAT.offBelow} °C. The 2 °C gap keeps the pump from switching on and off every few seconds, which would burn the relay contacts.`,
        });
      }
      break;
    }

    default:
      break;
  }
  return out;
}
