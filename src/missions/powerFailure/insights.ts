import { formatAmps, formatVolts, formatWatts } from '../../lib/format';
import { sharedInsights } from '../engine/insights';
import type { Insight, MissionEvent, StationSnapshot, StationStatus } from '../types';
import { STATION } from './station';

export type { Insight, MissionEvent } from '../types';

function restoredNote(next: StationStatus): Insight {
  const light = next.loads.LIGHT!;
  const fan = next.loads.FAN!;
  return {
    id: 'restored',
    tone: 'success',
    title: 'Power restored',
    body: `Habitat bus: ${formatVolts(next.branchVolts)}. Lights: ${formatAmps(light.amps)} (${formatWatts(light.watts)}). Fan: ${formatAmps(fan.amps)} (${formatWatts(fan.watts)}). Measure Point 7 to confirm, then click Finish mission.`,
    formula: 'P = V × I',
  };
}

/**
 * Mission 1's field notes: the shared ones, plus Kirchhoff's voltage law
 * around the habitat feeder and the note that marks the repair.
 */
export function insightsFor(event: MissionEvent, snap: StationSnapshot): Insight[] {
  return sharedInsights(STATION, event, snap, {
    kvl: { start: 'tp3', startName: 'Main bus', parts: ['SW_HAB', 'F2', 'R_LIM'], end: 'tp7', endName: 'habitat bus' },
    restoredNote,
  });
}
