import { formatAmps, formatVolts } from '../../lib/format';
import { PARTS, type PartKind } from '../../missions/engine/parts';
import { SAFE_CABIN_C } from '../../missions/engine/cabin';
import { roomLoad } from '../../missions/engine/room';
import { LOAD_STATE_LABEL } from '../../missions/engine/simulate';
import { CO2, useMission } from '../../state/missionStore';

/**
 * What the "Look closer" card says about each object in the room. Plain
 * data, so the desktop card and the VR card show exactly the same words.
 */
export interface CardContent {
  overline: string;
  title: string;
  body: string;
  /** Spare parts on hand, grouped by kind: [kind, specs]. */
  inventory?: [string, string][];
  readouts?: [string, string, ('ok' | 'caution' | 'alarm')?][];
  locked?: boolean;
}

const KIND_LABEL: Record<PartKind, string> = {
  resistor: 'Resistors',
  fuse: 'Fuses',
  switch: 'Switches',
  connector: 'Connectors',
  'lighting-module': 'Lighting',
  'fan-motor': 'Fan motors',
  'comms-unit': 'Comms units',
  thermistor: 'Temperature sensors',
  relay: 'Relays',
  'pump-motor': 'Pump motors',
};

export function useCard(id: string | null): CardContent | null {
  const status = useMission((s) => s.snapshot.status);
  const station = useMission((s) => s.def.station);
  const co2 = useMission((s) => s.co2ppm);
  const cabinTempC = useMission((s) => s.cabinTempC);
  const fan = roomLoad(status, 'FAN');
  const comms = roomLoad(status, 'COMMS');
  const [branchMin, branchMax] = station.branch.okVolts;
  const tone = (ok: boolean) => (ok ? 'ok' : 'caution') as 'ok' | 'caution';

  switch (id) {
    case 'scrubber':
      return {
        overline: 'Life support',
        title: 'CO₂ scrubber',
        body: 'A fan pushes cabin air through filters that trap carbon dioxide (CO₂). The fan gets its power from the habitat bus through the fan plug. If it stops, CO₂ builds up.',
        readouts: [
          ['Fan voltage', formatVolts(fan.volts), tone(fan.state === 'nominal')],
          ['Fan', fan.state === 'nominal' ? 'Running' : 'Stopped', tone(fan.state === 'nominal')],
          ['Needs', '21–26 V'],
          ['Cabin CO₂', `${Math.round(co2)} ppm`, co2 >= CO2.alarm ? 'alarm' : co2 > 4000 ? 'caution' : 'ok'],
        ],
      };
    case 'telemetry':
      return {
        overline: 'Station status',
        title: 'Status screens',
        body: 'These screens show what is wrong, not why. To find the cause, measure at the power panel.',
        readouts: [
          ['Main bus', formatVolts(status.busVolts), tone(status.busVolts > 26)],
          [station.branch.name, formatVolts(status.branchVolts), tone(status.branchVolts > branchMin && status.branchVolts < branchMax)],
          ['Total load', formatAmps(status.totalAmps)],
          ['Systems', status.restored ? 'All working' : 'Not working', tone(status.restored)],
        ],
      };
    case 'comms':
      return {
        overline: 'Communications',
        title: 'Comms relay',
        body: station.slots.COMMS
          ? 'The radio has its own switch on the main bus. It still works, so the battery, main breaker and main fuse are fine. The problem is somewhere else.'
          : 'The radio link to Earth. It runs from Habitat B’s circuit, which is working during this mission.',
        readouts: [
          ['Supply', formatVolts(comms.volts), tone(comms.state === 'nominal')],
          ['Link to Earth', comms.state === 'nominal' ? 'Connected' : 'Lost', tone(comms.state === 'nominal')],
        ],
      };
    case 'battery':
      return {
        overline: 'Power source',
        title: 'Battery bank',
        body: `Stores energy from the solar panels outside. It is rated ${station.supplyVolts.toFixed(0)} V, but reads a little lower under load because of its internal resistance (${station.batteryInternalOhms} Ω).`,
        readouts: [
          ['Voltage', formatVolts(status.batteryVolts)],
          ['Current out', formatAmps(status.totalAmps)],
          ['Lost inside', formatVolts(status.totalAmps * station.batteryInternalOhms)],
        ],
      };
    case 'spares':
      return {
        overline: 'Supplies',
        title: 'Spare parts',
        body: 'Replacement parts. To use one, open the power panel, turn off the main breaker, then click Replace on a part.',
        inventory: Object.entries(
          Object.values(PARTS).filter((p) => station.locker.includes(p.id)).reduce<Record<string, string[]>>((acc, p) => {
            (acc[KIND_LABEL[p.kind]] ??= []).push(p.spec.split(' · ')[0]!);
            return acc;
          }, {}),
        ).map(([kind, specs]) => [kind, specs.join(' · ')] as [string, string]),
      };
    case 'thermal': {
      const sensor = status.sensors.TEMP;
      const pump = status.loads.PUMP;
      const controller = station.controllers?.find((c) => c.sensor === 'TEMP');
      const roomTone = cabinTempC > SAFE_CABIN_C.max || cabinTempC < SAFE_CABIN_C.min ? 'alarm' : 'ok';
      if (!sensor || !pump) {
        return {
          overline: 'Mission 02 · Thermal Control',
          title: 'Cooling system',
          body: 'A pump pushes coolant through cold plates behind the consoles, switched by a thermostat on this rack. It is working during this mission. Pick Mission 02 at Mission Control to troubleshoot it.',
          readouts: [['Room thermometer', `${cabinTempC.toFixed(1)} °C`, roomTone]],
        };
      }
      return {
        overline: 'Thermal control',
        title: 'Cooling system',
        body: 'A pump pushes coolant through cold plates behind the consoles. The thermostat on this rack decides when it runs. It never feels the air: it works out the temperature from a sensor wired to the power panel.',
        readouts: [
          ['Thermostat reads', sensor.value === null ? 'SENSOR FAULT' : `${sensor.value.toFixed(1)} °C`],
          ['Room thermometer', `${cabinTempC.toFixed(1)} °C`, roomTone],
          ['Pump', LOAD_STATE_LABEL[pump.state], pump.state === 'nominal' || pump.state === 'standby' ? 'ok' : 'caution'],
          ...(controller ? [['Runs from', `${controller.onAbove} °C down to ${controller.offBelow} °C`] as [string, string]] : []),
        ],
      };
    }
    case 'water':
      return {
        locked: true,
        overline: 'Mission 03 · Coming soon',
        title: 'Water recycler',
        body: 'Coming in Mission 03: find a clog in the water filters. Covers fluid flow. Not playable yet.',
      };
    case 'window':
      return {
        overline: 'Window',
        title: 'The Moon’s south pole',
        body: 'At the Moon’s south pole the Sun stays low on the horizon all day, so the solar panels stand upright to catch it. Earth is 384,400 km away.',
      };
    default:
      return null;
  }
}
