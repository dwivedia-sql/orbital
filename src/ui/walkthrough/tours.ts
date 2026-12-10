import type { MissionId } from '../../missions/types';
import { useMission } from '../../state/missionStore';
import { TOUR, type TourStep } from './steps';
import { THERMAL_TOUR } from './thermalSteps';

/** Each mission's guided walkthrough, written for its Learn fault. */
export const TOURS: Record<MissionId, TourStep[]> = {
  'power-failure': TOUR,
  'thermal-control': THERMAL_TOUR,
};

/** The active mission's walkthrough. */
export const useTour = (): TourStep[] => useMission((s) => TOURS[s.missionId]);

/** The active mission's walkthrough, outside React. */
export const currentTour = (): TourStep[] => TOURS[useMission.getState().missionId];
