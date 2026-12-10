import { meterDigits } from '../../lib/format';
import type { MeterMode } from '../../missions/engine/meter';
import { slotAcross, testPointLabel } from '../../missions/engine/station';
import { useMission } from '../../state/missionStore';

/** The three meter settings a player needs; the meter starts on V. */
export const METER_MODES: { mode: MeterMode; label: string; sub: string }[] = [
  { mode: 'voltage', label: 'V', sub: 'VOLTS' },
  { mode: 'current', label: 'A', sub: 'AMPS' },
  { mode: 'resistance', label: 'Ω', sub: 'OHMS' },
];

export const METER_HELP: Record<MeterMode, string> = {
  off: 'Pick a setting: V for voltage, A for current, Ω for resistance.',
  voltage: 'Click a test point to measure its voltage, or click a part to measure across it.',
  current: 'Click a part to measure the current through it.',
  resistance: 'Turn off the main breaker first. Then click a part to measure its resistance.',
};

export interface MeterDisplay {
  digits: string;
  unit: string;
  /** A warning or prompt shown instead of the probe location. */
  flag: string | null;
  location: string;
  /** True when "Measure to Ground again" applies. */
  canResetBlack: boolean;
}

/** What the meter screen shows, shared by the desktop meter and the VR meter. */
export function useMeterDisplay(): MeterDisplay {
  const meter = useMission((s) => s.meter);
  const reading = useMission((s) => s.reading);
  const station = useMission((s) => s.def.station);

  let digits = '';
  let unit = '';
  let flag: string | null = null;
  switch (reading.kind) {
    case 'voltage': ({ digits, unit } = meterDigits(reading.volts, 'V')); break;
    case 'current': ({ digits, unit } = meterDigits(reading.amps, 'A')); break;
    case 'resistance':
      if (reading.ohms === null) { digits = 'O.L'; unit = 'Ω'; }
      else ({ digits, unit } = meterDigits(reading.ohms, 'Ω'));
      break;
    case 'live': digits = 'LIVE'; flag = 'Turn off the main breaker first'; break;
    case 'floating': digits = '----'; flag = 'No reading'; break;
    case 'idle': digits = '----'; flag = reading.prompt; break;
    case 'off': break;
  }

  const across = slotAcross(station, meter.red ?? undefined, meter.black);
  const location =
    meter.mode === 'current'
      ? meter.clampTarget ? `Current through ${station.slots[meter.clampTarget]?.tag ?? meter.clampTarget}` : 'Click a part'
      : meter.mode === 'off'
        ? ''
        : meter.red
          ? `${testPointLabel(station, meter.red)} → ${testPointLabel(station, meter.black)}${across ? ` · across ${station.slots[across]!.tag}` : ''}`
          : 'Click a test point or a part';

  const canResetBlack = (meter.mode === 'voltage' || meter.mode === 'resistance') && meter.black !== 'gnd';
  return { digits, unit, flag, location, canResetBlack };
}
