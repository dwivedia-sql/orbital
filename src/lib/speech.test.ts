import { describe, expect, it } from 'vitest';
import { speakable } from './speech';

describe('read-aloud text', () => {
  it('says units and symbols as words', () => {
    expect(speakable('Ohm’s law: 24.4 V ÷ 0.52 A = 47 Ω.')).toBe('Ohm’s law: 24.4 volts divided by 0.52 amps equals 47 ohms.');
  });

  it('handles small units, ticks and chemical formulas', () => {
    expect(speakable('✓ Almost 5.2 mV across the fuse. CO₂ fan: 518 mA.')).toBe('Almost 5.2 millivolts across the fuse. C O 2 fan: 518 milliamps.');
  });

  it('leaves the meter setting names alone', () => {
    expect(speakable('Click V (volts) on the meter.')).toBe('Click V (volts) on the meter.');
  });
});
