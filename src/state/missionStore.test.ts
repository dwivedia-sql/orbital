import { beforeEach, describe, expect, it } from 'vitest';
import { scenarioForSeed } from '../missions/powerFailure/faults';
import { useMission } from './missionStore';

/** A Practice seed that draws the shorted fan. */
const shortSeed = Array.from({ length: 500 }, (_, i) => i).find((s) => scenarioForSeed(s).id === 'fan-short')!;

describe('short circuit in a real mission', () => {
  beforeEach(() => {
    useMission.getState().start('training', shortSeed);
    useMission.getState().begin();
  });

  it('treats a replacement fuse that blows again as a safety mistake, once per replacement', () => {
    const m = useMission.getState;
    expect(m().scenario.id).toBe('fan-short');
    m().toggleSwitch('CB1'); // power off
    m().installPart('F2', 'fuse-5a');
    m().toggleSwitch('CB1'); // power on: the short is still there
    expect(m().snapshot.config.blownFuses).toContain('F2');
    expect(m().safetyViolations).toBe(1);
    expect(m().notes.some((n) => n.id === 'fuse-blew-again')).toBe(true);
    m().toggleSwitch('CB1'); // power off and on again: no new replacement, no new penalty
    m().toggleSwitch('CB1');
    expect(m().safetyViolations).toBe(1);
  });

  it('is fixed by finding the short, replacing the fan and then the fuse, with no penalty', () => {
    const m = useMission.getState;
    m().toggleSwitch('CB1');
    m().toggleConnector('J2'); // unplug the fan to test it alone
    m().setMeterMode('resistance');
    m().placeProbe('tp9');
    expect(m().notes.some((n) => n.id === 'short-FAN')).toBe(true);
    m().toggleConnector('J2');
    m().installPart('FAN', 'mod-fan');
    m().installPart('F2', 'fuse-5a');
    m().toggleSwitch('CB1');
    expect(m().snapshot.status.restored).toBe(true);
    expect(m().safetyViolations).toBe(0);
  });
});
