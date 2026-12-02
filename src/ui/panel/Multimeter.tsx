import { meterDigits } from '../../lib/format';
import type { MeterMode } from '../../missions/powerFailure/meter';
import { SLOT_ORDER, SLOTS, testPointLabel } from '../../missions/powerFailure/station';
import { useMission } from '../../state/missionStore';
import { linkTerms } from '../common/Glossary';

// Only the three settings a player needs; the meter starts on V.
const MODES: { mode: MeterMode; label: string; sub: string }[] = [
  { mode: 'voltage', label: 'V', sub: 'VOLTS' },
  { mode: 'current', label: 'A', sub: 'AMPS' },
  { mode: 'resistance', label: 'Ω', sub: 'OHMS' },
];

const HELP: Record<MeterMode, string> = {
  off: 'Pick a setting: V for voltage, A for current, Ω for resistance.',
  voltage: 'Click a test point to measure its voltage, or click a part to measure across it.',
  current: 'Click a part to measure the current through it.',
  resistance: 'Turn off the main breaker first. Then click a part to measure its resistance.',
};

export function Multimeter() {
  const meter = useMission((s) => s.meter);
  const reading = useMission((s) => s.reading);
  const setMeterMode = useMission((s) => s.setMeterMode);
  const resetBlackProbe = useMission((s) => s.resetBlackProbe);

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

  const across = SLOT_ORDER.find((id) => {
    const [a, b] = SLOTS[id].terminals;
    return (meter.red === a && meter.black === b) || (meter.red === b && meter.black === a);
  });
  const location =
    meter.mode === 'current'
      ? meter.clampTarget ? `Current through ${SLOTS[meter.clampTarget as keyof typeof SLOTS]?.tag ?? meter.clampTarget}` : 'Click a part'
      : meter.mode === 'off'
        ? ''
        : meter.red
          ? `${testPointLabel(meter.red)} → ${testPointLabel(meter.black)}${across ? ` · across ${SLOTS[across].tag}` : ''}`
          : 'Click a test point or a part';

  return (
    <section className="dmm" aria-label="Digital multimeter">
      <div className="dmm-head">
        <span className="overline">Digital multimeter</span>
      </div>

      <div className={`dmm-display ${reading.kind === 'off' ? 'off' : ''} ${reading.kind === 'live' ? 'live' : ''}`}>
        <div className="dmm-value">
          <span className="dmm-digits mono" data-testid="meter-digits">{digits}</span>
          <span className="dmm-unit mono">{unit}</span>
        </div>
        <div className="dmm-location mono">{flag ?? location}</div>
      </div>

      <div className="dmm-dial" role="radiogroup" aria-label="Meter function">
        {MODES.map((m) => (
          <button
            key={m.mode}
            data-tour={`dial-${m.mode}`}
            role="radio"
            aria-checked={meter.mode === m.mode}
            className={meter.mode === m.mode ? 'on' : ''}
            onClick={() => setMeterMode(m.mode)}
          >
            <span className="dmm-dial-label">{m.label}</span>
            <span className="dmm-dial-sub">{m.sub}</span>
          </button>
        ))}
      </div>

      {/* Clicking a part or a test point places the probes, so only the reset is shown, when it is needed. */}
      {(meter.mode === 'voltage' || meter.mode === 'resistance') && meter.black !== 'gnd' && (
        <div className="dmm-probes">
          <button className="btn btn-ghost btn-sm" onClick={resetBlackProbe}>
            Measure to Ground again
          </button>
        </div>
      )}
      <p className="dmm-help">{linkTerms(HELP[meter.mode])}</p>
    </section>
  );
}
