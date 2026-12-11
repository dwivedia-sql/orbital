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

describe('recovering from an accidental click', () => {
  beforeEach(() => {
    useMission.getState().start('presentation', 0, 'thermal-control');
    useMission.getState().begin();
  });

  it('fits a new plug plugged in, even if the old one was unplugged to test it', () => {
    const m = useMission.getState;
    m().toggleSwitch('CB1');
    m().toggleConnector('J4');
    m().installPart('J4', 'conn-circ');
    expect(m().snapshot.config.connectors.J4).toBe(true);
    m().toggleSwitch('CB1');
    expect(m().snapshot.status.restored).toBe(true);
  });

  it('says which plug is still unplugged, instead of blaming the repair', () => {
    const m = useMission.getState;
    m().markPanelVisited();
    m().placeProbe('tp3');
    m().toggleSwitch('CB1');
    m().installPart('J4', 'conn-circ');
    m().toggleConnector('J3');
    m().toggleSwitch('CB1');
    expect(m().snapshot.status.restored).toBe(false);
    const hint = m().requestHint();
    expect(hint.id).toBe('replug');
    expect(hint.text).toMatch(/^The pump plug is still unplugged/);
  });

  it('records whether the power was on, and logs the same probe again when it changes', () => {
    const m = useMission.getState;
    m().placeProbe('tp3');
    expect(m().measurements.at(-1)).toMatchObject({ red: 'tp3', energized: true });
    m().toggleSwitch('CB1');
    expect(m().measurements.at(-1)).toMatchObject({ red: 'tp3', energized: false, value: 0 });
  });

  it('remembers where Skip left the walkthrough, and brings it back there', () => {
    const m = useMission.getState;
    m().setWalkthroughStep(6);
    m().skipWalkthrough();
    expect(m().walkthroughStep).toBeNull();
    expect(m().skippedWalkthroughStep).toBe(6);
    m().resumeWalkthrough();
    expect(m().walkthroughStep).toBe(6);
    expect(m().skippedWalkthroughStep).toBeNull();
    expect(m().guided).toBe(true);
  });
});
