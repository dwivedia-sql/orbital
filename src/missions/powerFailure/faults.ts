import { getScenario as findScenario, scenarioForSeed as drawScenario } from '../engine/faults';
import type { FaultScenario } from '../types';

export type { FaultScenario } from '../types';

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

export const getScenario = (id: string): FaultScenario => findScenario({ scenarios: FAULT_SCENARIOS }, id);
export const scenarioForSeed = (seed: number): FaultScenario => drawScenario({ scenarios: FAULT_SCENARIOS }, seed);
