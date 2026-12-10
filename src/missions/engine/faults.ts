import type { FaultScenario, MissionDefinition } from '../types';
import { seededRandom } from './random';

export function getScenario(mission: Pick<MissionDefinition, 'scenarios'>, id: string): FaultScenario {
  const s = mission.scenarios.find((f) => f.id === id);
  if (!s) throw new Error(`Unknown fault scenario: ${id}`);
  return s;
}

/** The Practice fault a seed draws. The same seed always draws the same fault. */
export function scenarioForSeed(mission: Pick<MissionDefinition, 'scenarios'>, seed: number): FaultScenario {
  const index = Math.floor(seededRandom(seed)() * mission.scenarios.length);
  return mission.scenarios[index]!;
}
