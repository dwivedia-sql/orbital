import { STATION as POWER_STATION } from '../../missions/powerFailure/station';
import { STATION as THERMAL_STATION } from '../../missions/thermalControl/station';
import type { MissionId } from '../../missions/types';
import { useMission } from '../../state/missionStore';
import { guarded, TOUR, type TourStep } from './steps';
import { THERMAL_TOUR } from './thermalSteps';

/**
 * Each mission's guided walkthrough, written for its Learn fault. `guarded`
 * lets each one steer a player back after an accidental click.
 */
export const TOURS: Record<MissionId, TourStep[]> = {
  'power-failure': guarded(POWER_STATION, TOUR),
  'thermal-control': guarded(THERMAL_STATION, THERMAL_TOUR),
};

/** The active mission's walkthrough. */
export const useTour = (): TourStep[] => useMission((s) => TOURS[s.missionId]);

/** The active mission's walkthrough, outside React. */
export const currentTour = (): TourStep[] => TOURS[useMission.getState().missionId];
