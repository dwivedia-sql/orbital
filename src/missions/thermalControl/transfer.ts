import type { TransferQuestion } from '../types';

/**
 * Sensor circuits the player has never seen. The second question is built
 * so the "replace whatever shows the biggest reading" shortcut picks the
 * healthy fixed resistor, which is supposed to use up voltage.
 */
export const TRANSFER_QUESTIONS: TransferQuestion[] = [
  {
    id: 'sensor-share',
    setup: 'A greenhouse heater uses the same kind of sensor: a fixed resistor, a plug and a thermistor in one loop on 12 V. The greenhouse warms up, so the thermistor’s resistance drops.',
    prompt: 'What happens to the voltage across the thermistor?',
    diagram: {
      kind: 'series',
      battery: '12 V',
      top: [{ label: 'Fixed 10 kΩ', symbol: 'box' }, { label: 'Plug', symbol: 'box' }],
      bottom: { label: 'Thermistor', symbol: 'box', reading: '?' },
    },
    options: [
      { label: 'It goes down', correct: true, why: 'Right: the thermistor now has a smaller share of the total resistance, so it gets a smaller share of the 12 V. That change is how the controller knows it got warmer.' },
      { label: 'It goes up', correct: false, why: 'Less resistance in a series loop means less of the voltage, not more. The fixed resistor takes a bigger share instead.' },
      { label: 'It stays the same: the supply is still 12 V', correct: false, why: 'The total stays 12 V, but how it is shared depends on the resistances. If it didn’t change, the sensor couldn’t sense anything.' },
    ],
  },
  {
    id: 'tank-connector',
    setup: 'A water tank’s level sensor is a fixed resistor, a plug and a float sensor in one loop on 12 V. The display says the tank is fuller than it is. You measure across each part.',
    prompt: 'Which part is causing the wrong reading?',
    diagram: {
      kind: 'series',
      battery: '12 V',
      top: [{ label: 'Fixed resistor', symbol: 'box', reading: '5 V' }, { label: 'Plug', symbol: 'box', reading: '3 V' }],
      bottom: { label: 'Float sensor', symbol: 'box', reading: '4 V' },
    },
    options: [
      { label: 'The fixed resistor', correct: false, why: 'It shows the biggest reading, but a sensor circuit’s fixed resistor is supposed to use up voltage: that is how the divider works.' },
      { label: 'The plug', correct: true, why: 'Right: a plug should use almost 0 V. 3 V across it means corroded, high-resistance pins changing the divider, just like the sensor plug on the station.' },
      { label: 'The float sensor', correct: false, why: 'The sensor is supposed to have voltage across it. The part that shouldn’t is the plug.' },
    ],
  },
  {
    id: 'open-sensor',
    setup: 'A freezer’s thermostat suddenly reads −40 °C, its lowest possible reading, while the freezer is warming up. Its sensor is a thermistor that gains resistance as it gets colder. You measure across each part.',
    prompt: 'What is the most likely problem?',
    diagram: {
      kind: 'series',
      battery: '5 V',
      top: [{ label: 'Fixed resistor', symbol: 'box', reading: '0 V' }, { label: 'Plug', symbol: 'box', reading: '0 V' }],
      bottom: { label: 'Thermistor', symbol: 'box', reading: '5 V' },
    },
    options: [
      { label: 'The freezer really is at −40 °C', correct: false, why: 'The freezer is warming up. When an instrument disagrees with everything else, suspect the instrument.' },
      { label: 'The thermistor is broken open', correct: true, why: 'Right: an open thermistor has infinite resistance, which looks like extreme cold. The full 5 V across it shows the break, and the 0 V across the others shows no current flows.' },
      { label: 'The plug is corroded', correct: false, why: 'Corroded pins would use up some voltage. The plug shows 0 V, and the full 5 V shows up across the thermistor: that is where the break is.' },
    ],
  },
];
