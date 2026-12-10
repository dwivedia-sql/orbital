import { POWER_FAILURE } from './powerFailure';
import { THERMAL_CONTROL } from './thermalControl';
import type { MissionDefinition, MissionId } from './types';

/** Every playable mission. Adding one is a new folder and one line here. */
export const MISSIONS: Record<MissionId, MissionDefinition> = {
  'power-failure': POWER_FAILURE,
  'thermal-control': THERMAL_CONTROL,
};

export const DEFAULT_MISSION_ID: MissionId = 'power-failure';

export function getMission(id: MissionId): MissionDefinition {
  return MISSIONS[id];
}
