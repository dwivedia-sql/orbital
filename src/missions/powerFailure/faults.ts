import type { FaultOverride, SlotId } from './station';

export interface FaultScenario {
  id: string;
  slot: SlotId;
  override: FaultOverride;
  title: string;
  /** What physically went wrong, revealed only in the debrief. */
  failureMode: string;
  /** Elements in series with the fault: a clamp reading on any of them shows the fault current. */
  seriesPath: string[];
  /** Where to look, for the second-tier hint. Narrows the search without naming the part. */
  hintRegion: string;
  /**
   * 'short': the part has almost no resistance, so it draws far too much
   * current and blows the fuse that protects it. Its symptom (a blown fuse)
   * is not where the fault is, and measuring voltage across it shows 0 V,
   * so "find the biggest reading" does not work: the player has to ask why
   * the fuse blew and test resistance with the power off.
   */
  kind?: 'short';
}

export const FAULT_SCENARIOS: FaultScenario[] = [
  {
    id: 'rlim-drift',
    slot: 'R_LIM',
    override: { ohms: 47 },
    title: 'Degraded dropping resistor',
    failureMode:
      'Heating up and cooling down over and over cracked the wire inside the resistor. Its resistance rose from 1.0 Ω to 47 Ω, but it still looked fine from the outside.',
    seriesPath: ['SW_HAB', 'F2', 'R_LIM'],
    hintRegion: 'between the main bus (Point 3) and the habitat bus (Point 7)',
  },
  {
    id: 'f2-open',
    slot: 'F2',
    override: { open: true },
    title: 'Open feeder fuse',
    failureMode:
      'The wire inside the habitat fuse wore out and broke, even though the fuse looked fine. No current could reach the habitat.',
    seriesPath: ['SW_HAB', 'F2', 'R_LIM'],
    hintRegion: 'between the main bus (Point 3) and the habitat bus (Point 7)',
  },
  {
    id: 'swhab-contacts',
    slot: 'SW_HAB',
    override: { contactOhms: 180 },
    title: 'Carbonized switch contacts',
    failureMode:
      'Sparks burned the metal contacts inside the habitat switch. It still looked switched on, but the burned contacts added about 180 Ω of resistance.',
    seriesPath: ['SW_HAB', 'F2', 'R_LIM'],
    hintRegion: 'between the main bus (Point 3) and the habitat bus (Point 7)',
  },
  {
    id: 'j1-corrosion',
    slot: 'J1',
    override: { ohms: 33 },
    title: 'Corroded lighting connector',
    failureMode:
      'The pins inside the lights plug corroded and added 33 Ω of resistance. The lights starved while the scrubber kept running.',
    seriesPath: ['J1', 'LIGHT'],
    hintRegion: 'between the habitat bus (Point 7) and the lights (Point 8)',
  },
  {
    id: 'fan-short',
    slot: 'FAN',
    override: { ohms: 0.2 },
    title: 'Shorted fan motor',
    failureMode:
      'Moisture got into the fan motor and its wire windings shorted together. Its resistance fell from 16 Ω to 0.2 Ω, so far too much current flowed and the habitat fuse blew. A new fuse on its own blows again, because the short is still there.',
    seriesPath: ['SW_HAB', 'F2', 'R_LIM', 'J2', 'FAN'],
    hintRegion: 'between the habitat bus (Point 7) and the fan (Point 9)',
    kind: 'short',
  },
];

/** The fixed scenario used in presentation mode, so every demo runs the same way. */
export const PRESENTATION_SCENARIO_ID = 'rlim-drift';

export function getScenario(id: string): FaultScenario {
  const s = FAULT_SCENARIOS.find((f) => f.id === id);
  if (!s) throw new Error(`Unknown fault scenario: ${id}`);
  return s;
}

/**
 * mulberry32: a tiny, fast, seedable PRNG. Training runs record their seed
 * so any run can be reproduced exactly.
 */
export function seededRandom(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function scenarioForSeed(seed: number): FaultScenario {
  const index = Math.floor(seededRandom(seed)() * FAULT_SCENARIOS.length);
  return FAULT_SCENARIOS[index]!;
}
