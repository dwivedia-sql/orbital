import { describe, expect, it } from 'vitest';
import { POWER_FAILURE } from '../../missions/powerFailure';
import type { Objective } from '../../missions/types';
import { nextStep } from './nextStep';

const M1 = { how: POWER_FAILURE.panelHow };

const IDS = ['access', 'supply', 'trace', 'lockout', 'service', 'verify'];
/** The work order with the first `done` steps completed. */
const order = (done: number): Objective[] => IDS.map((id, i) => ({ id, text: `Step ${id}`, done: i < done }));

describe('next step instructions', () => {
  it('starts by sending the player to the power panel, with the arrow', () => {
    const s = nextStep(order(0), { ...M1, where: 'room', navMode: 'click', breakerOn: true });
    expect(s.number).toBe(1);
    expect(s.what).toBe('Step access');
    expect(s.how).toMatch(/glowing arrow/);
    expect(s.how).toMatch(/Take me there/);
  });

  it('tells free-look players to press E instead', () => {
    const s = nextStep(order(0), { ...M1, where: 'room', navMode: 'free', breakerOn: true });
    expect(s.how).toMatch(/press E/);
    expect(s.how).not.toMatch(/Take me there/);
  });

  it('tells VR players to use the thumbstick and trigger', () => {
    const s = nextStep(order(0), { ...M1, where: 'room', navMode: 'click', breakerOn: true, vr: true });
    expect(s.how).toMatch(/left thumbstick/);
    expect(s.how).toMatch(/pull the trigger/);
    expect(s.how).not.toMatch(/press E/);
  });

  it('gives the exact clicks once the panel is open', () => {
    const s = nextStep(order(1), { ...M1, where: 'panel', navMode: 'click', breakerOn: true });
    expect(s.number).toBe(2);
    expect(s.how).toMatch(/Click V on the meter, then click Point 3/);
  });

  it('sends the player back to the panel for panel steps', () => {
    const s = nextStep(order(2), { ...M1, where: 'room', navMode: 'click', breakerOn: true });
    expect(s.how).toMatch(/done in the power panel/);
  });

  it('asks for the breaker back on before the final measurement', () => {
    expect(nextStep(order(5), { ...M1, where: 'panel', navMode: 'click', breakerOn: false }).how).toMatch(/Turn power back on/);
    expect(nextStep(order(5), { ...M1, where: 'panel', navMode: 'click', breakerOn: true }).how).toMatch(/Point 7/);
  });

  it('points to Finish mission when every step is done', () => {
    const s = nextStep(order(6), { ...M1, where: 'panel', navMode: 'click', breakerOn: true });
    expect(s.what).toBe('Finish the mission');
    expect(s.how).toMatch(/Finish mission at the top right/);
  });

  it('skips "click V" when the meter is already on volts', () => {
    const s = nextStep(order(1), { ...M1, where: 'panel', navMode: 'click', breakerOn: true, meterOnVolts: true });
    expect(s.how).toMatch(/^Click Point 3/);
  });

  it('does not give away where the fault is while tracing', () => {
    // One fault is between Points 7 and 8, so naming a stretch would mislead and skip the paid hint.
    const s = nextStep(order(2), { ...M1, where: 'panel', navMode: 'click', breakerOn: true });
    expect(s.how).not.toMatch(/Point \d/);
  });

  it('gives no shortcut that only works for some faults', () => {
    // A short circuit reads 0 V across the broken part, so "the biggest reading" would mislead.
    const trace = nextStep(order(2), { ...M1, where: 'panel', navMode: 'click', breakerOn: true }).how;
    expect(trace).not.toMatch(/shows a lot|biggest|most of the voltage/i);
    const service = nextStep(order(4), { ...M1, where: 'panel', navMode: 'click', breakerOn: false }).how;
    expect(service).not.toMatch(/value/i);
  });

  it('says when something blew again after a replacement', () => {
    const s = nextStep(order(5), { ...M1, where: 'panel', navMode: 'click', breakerOn: true, fuseBlown: true });
    expect(s.how).toMatch(/blown again/);
    expect(s.how).toMatch(/what made it blow/);
  });

  it('never names the broken part', () => {
    for (let done = 0; done <= 6; done++) {
      for (const where of ['room', 'panel'] as const) {
        const { how } = nextStep(order(done), { ...M1, where, navMode: 'click', breakerOn: done !== 4 });
        expect(how).not.toMatch(/resistor|fuse|lights plug|fan plug|switch/i);
      }
    }
  });
});
