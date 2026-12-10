import type { FaultScenario } from '../types';

/** Where the sensor faults leave the cabin: warm, because the pump never ran. */
const HOT = { tempC: 30 };
/** Where a thermostat that reads too warm leaves it: the pump never stopped. */
const COLD = { tempC: 17.5 };

const SENSOR_PATH = ['R_REF', 'J4', 'TH1'];
const SENSOR_REGION = 'in the sensor circuit, from the main bus (Point 3) down to ground';

export const FAULT_SCENARIOS: FaultScenario[] = [
  {
    id: 'j4-corrosion',
    slot: 'J4',
    override: { ohms: 6000 },
    title: 'Corroded sensor plug',
    failureMode:
      'Water condensing on the cold coolant lines dripped into the sensor plug and corroded its pins, adding about 6 kΩ. Every part still had power. Only the thermostat’s information was wrong.',
    seriesPath: SENSOR_PATH,
    hintRegion: SENSOR_REGION,
    startAir: HOT,
  },
  {
    id: 'th1-drift',
    slot: 'TH1',
    override: { scale: 1.8 },
    title: 'Aged thermistor',
    failureMode:
      'Years of warming and cooling changed the material inside the thermistor. It now has 1.8 times the resistance it should at every temperature, and more resistance is what a cold room looks like.',
    seriesPath: SENSOR_PATH,
    hintRegion: SENSOR_REGION,
    startAir: HOT,
  },
  {
    id: 'rref-drift',
    slot: 'R_REF',
    override: { ohms: 22_000 },
    title: 'Cracked reference resistor',
    failureMode:
      'The reference resistor’s film cracked, raising it from 10 kΩ to 22 kΩ. Its color bands still said 10 kΩ. The thermistor’s share of the voltage shrank, which the thermostat read as a hot room, so it ran the pump nonstop.',
    seriesPath: SENSOR_PATH,
    hintRegion: SENSOR_REGION,
    startAir: COLD,
  },
  {
    id: 'k1-contacts',
    slot: 'K1',
    override: { contactOhms: 20 },
    title: 'Burned relay contacts',
    failureMode:
      'Each time the relay switched the pump, a tiny spark burned its contacts. Over thousands of cycles they built up about 20 Ω of resistance. The thermostat was right, but the pump only got a fraction of its voltage.',
    seriesPath: ['F3', 'K1', 'J3', 'PUMP'],
    hintRegion: 'on the pump wiring, between the main bus (Point 3) and the pump (Point 6)',
    startAir: HOT,
  },
  {
    id: 'th1-open',
    slot: 'TH1',
    override: { open: true },
    title: 'Cracked thermistor',
    failureMode:
      'The thermistor’s glass bead cracked and the wire inside broke. With no current through the sensor circuit, the thermostat got an impossible reading, showed SENSOR FAULT, and switched the pump off to be safe.',
    seriesPath: SENSOR_PATH,
    hintRegion: SENSOR_REGION,
    startAir: HOT,
  },
];

/** The fixed scenario used in Learn mode, so every demo runs the same way. */
export const PRESENTATION_SCENARIO_ID = 'j4-corrosion';
