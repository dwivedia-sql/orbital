import { POWER_FAILURE } from './powerFailure';
import type { MissionDefinition, MissionId } from './types';

/** Every playable mission. Adding one is a new folder and one line here. */
export const MISSIONS: Record<MissionId, MissionDefinition> = {
  'power-failure': POWER_FAILURE,
};

export const DEFAULT_MISSION_ID: MissionId = 'power-failure';

export function getMission(id: MissionId): MissionDefinition {
  return MISSIONS[id];
}
