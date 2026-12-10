import type { CabinAir } from '../types';

/** Cabin CO₂ limits and rates, in ppm and ppm per second. */
export const CO2 = {
  start: 4400,
  /** 4 mmHg partial pressure, the ISS flight-rule ceiling. */
  alarm: 5300,
  floor: 2200,
  ceiling: 7500,
  risePerSec: 3.5,
  scrubPerSec: 9,
};

/** A comfortable control room: ISS keeps its cabins between 18 and 27 °C. */
export const COMFORT_TEMP_C = 22.5;

/** Outside this range the room's own thermometer raises an alarm. */
export const SAFE_CABIN_C = { min: 18, max: 27 } as const;

/** CO₂ falls while the scrubber fan runs and rises while it doesn't. */
export function nextCo2(co2ppm: number, scrubbing: boolean, dtSec: number): number {
  return scrubbing
    ? Math.max(CO2.floor, co2ppm - CO2.scrubPerSec * dtSec)
    : Math.min(CO2.ceiling, co2ppm + CO2.risePerSec * dtSec);
}

export const DEFAULT_AIR: CabinAir = { co2ppm: CO2.start, tempC: COMFORT_TEMP_C };
