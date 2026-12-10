import type { LoadStatus, StationStatus } from '../types';

/**
 * The room's equipment as the 3D scene and status screens see it. Every
 * mission is played in the same control room; equipment that is not on
 * the active mission's circuit is outside the fault and runs normally.
 */
export function roomLoad(status: StationStatus, id: string): LoadStatus {
  return status.loads[id] ?? { id, volts: 28, amps: 0, watts: 0, powerRatio: 1, state: 'nominal' };
}
