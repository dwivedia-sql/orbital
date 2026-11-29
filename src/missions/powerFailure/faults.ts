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
}

export const FAULT_SCENARIOS: FaultScenario[] = [
  {
    id: 'rlim-drift',
    slot: 'R_LIM',
    override: { ohms: 47 },
    title: 'Degraded dropping resistor',
    failureMode:
      'Repeated thermal cycling cracked the wirewound element of R-LIM. Its resistance climbed from 1.0 Ω to 47 Ω while it still looked intact.',
    seriesPath: ['SW_HAB', 'F2', 'R_LIM'],
    hintRegion: 'between the main bus (TP3) and the habitat bus (TP7)',
  },
  {
    id: 'f2-open',
    slot: 'F2',
    override: { open: true },
    title: 'Open feeder fuse',
    failureMode:
      'The F2 fuse element fatigued and opened without visible damage to the cartridge. No current could reach the habitat bus.',
    seriesPath: ['SW_HAB', 'F2', 'R_LIM'],
    hintRegion: 'between the main bus (TP3) and the habitat bus (TP7)',
  },
  {
    id: 'swhab-contacts',
    slot: 'SW_HAB',
    override: { contactOhms: 180 },
    title: 'Carbonized switch contacts',
    failureMode:
      'Arcing pitted and carbonized the SW-HAB contacts. The lever still reads CLOSED, but the contacts now present about 180 Ω.',
    seriesPath: ['SW_HAB', 'F2', 'R_LIM'],
    hintRegion: 'between the main bus (TP3) and the habitat bus (TP7)',
  },
  {
    id: 'j1-corrosion',
    slot: 'J1',
    override: { ohms: 33 },
    title: 'Corroded lighting connector',
    failureMode:
      'Oxidized pins in connector J1 formed a 33 Ω high-resistance joint, starving the lighting array while the scrubber kept running.',
    seriesPath: ['J1', 'LIGHT'],
    hintRegion: 'between the habitat bus (TP7) and the lighting array (TP8)',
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
