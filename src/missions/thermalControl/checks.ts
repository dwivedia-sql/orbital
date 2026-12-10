import type { UnderstandingCheck } from '../types';

/**
 * Mission 02's walkthrough questions. Each one asks the player to predict
 * what the divider does before the meter shows it.
 */
export type CheckId = 'divider' | 'belief' | 'swap' | 'verify';

export const CHECKS: Record<CheckId, UnderstandingCheck & { id: CheckId }> = {
  divider: {
    id: 'divider',
    prompt: 'At 30 °C the thermistor is about 8 kΩ. With the 10 kΩ reference resistor on a 28 V bus, what should Point 7 read? (V = 28 × 8 ÷ 18)',
    options: [
      { label: 'About 15.6 V', correct: false, why: 'That is the reference resistor’s share (10/18 of 28 V). Point 7 is the voltage across the thermistor, below it.' },
      { label: 'About 12.4 V', correct: true, why: 'Right: the thermistor has 8 of the 18 kΩ in the loop, so it gets 8/18 of the 28 V.' },
      { label: 'About 28 V', correct: false, why: 'You only see the full bus voltage at Point 7 when no current flows, like with the sensor unplugged.' },
    ],
  },
  belief: {
    id: 'belief',
    prompt: 'Point 7 reads 16.4 V instead of about 12.4 V. A warmer thermistor has less resistance. What does the thermostat believe?',
    options: [
      { label: 'Nothing: it measures the air directly', correct: false, why: 'The thermostat never feels the air. All it has is the voltage at Point 7, so anything that changes that voltage fools it.' },
      { label: 'That the cabin is hotter than it is', correct: false, why: 'Hotter means less thermistor resistance, so a smaller share of the voltage. Point 7 would read lower, not higher.' },
      { label: 'That the cabin is colder than it is', correct: true, why: 'Right: a bigger share of the voltage looks like more thermistor resistance, and more resistance means colder. So it never starts the pump.' },
    ],
  },
  swap: {
    id: 'swap',
    prompt: 'The reference resistor should be 10 kΩ. What would happen with a 22 kΩ resistor in its place?',
    options: [
      { label: 'The thermostat reads too hot and runs the pump nonstop', correct: true, why: 'Right: the thermistor’s share of the voltage shrinks, which looks like low resistance, which means hot. The cabin gets colder and colder.' },
      { label: 'The thermostat reads too cold and never runs the pump', correct: false, why: 'That happens when extra resistance is on the thermistor’s side, like the corroded plug.' },
      { label: 'Nothing changes: it is only a resistor', correct: false, why: 'The thermostat assumes 10 kΩ when it turns the voltage into a temperature. A different value shifts every reading.' },
    ],
  },
  verify: {
    id: 'verify',
    prompt: 'The new part is in and the power is on. The cabin is about 30 °C. What should happen?',
    options: [
      { label: 'The thermostat reads 22 °C and waits', correct: false, why: 'A working thermostat matches the room thermometer. 22 °C in a 30 °C room would mean the fault is still there.' },
      { label: 'The thermostat reads about 30 °C and starts the pump', correct: true, why: 'Right: with a true reading above 24 °C it closes the relay, and the pump runs until the cabin is down to 22 °C.' },
      { label: 'The pump runs, but the thermostat still reads wrong', correct: false, why: 'The pump only runs because the thermostat decided to. If the reading is right, its decision is right too.' },
    ],
  },
};
