import { meterDigits } from '../../lib/format';
import type { MeterMode } from '../../missions/powerFailure/meter';
import { SLOT_ORDER, SLOTS, testPointLabel } from '../../missions/powerFailure/station';
import { useMission } from '../../state/missionStore';
import { linkTerms } from '../common/Glossary';

const MODES: { mode: MeterMode; label: string; sub: string }[] = [
  { mode: 'off', label: 'OFF', sub: '' },
  { mode: 'voltage', label: 'V', sub: 'DC' },
  { mode: 'current', label: 'A', sub: 'CLAMP' },
  { mode: 'resistance', label: 'Ω', sub: 'DEAD' },
];

const HELP: Record<MeterMode, string> = {
  off: 'Select a function to begin measuring.',
  voltage: 'Click a test point for its voltage to GND, or a component to measure across it. Select BLACK to move the reference probe.',
  current: 'Click a component to close the clamp jaws around its conductor.',
  resistance: 'Ohmmeters need a de-energized circuit: open CB-1 first. Click a component or place probes.',
};

export function Multimeter() {
  const meter = useMission((s) => s.meter);
  const reading = useMission((s) => s.reading);
  const setMeterMode = useMission((s) => s.setMeterMode);
  const setActiveProbe = useMission((s) => s.setActiveProbe);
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
    case 'live': digits = 'LIVE'; flag = 'Circuit energized'; break;
    case 'floating': digits = '----'; flag = 'No reference path'; break;
    case 'idle': digits = '----'; flag = reading.prompt; break;
    case 'off': break;
  }

  const across = SLOT_ORDER.find((id) => {
    const [a, b] = SLOTS[id].terminals;
    return (meter.red === a && meter.black === b) || (meter.red === b && meter.black === a);
  });
  const location =
    meter.mode === 'current'
      ? meter.clampTarget ? `Clamp on ${SLOTS[meter.clampTarget as keyof typeof SLOTS]?.tag ?? meter.clampTarget}` : 'Clamp open'
      : meter.mode === 'off'
        ? ''
        : meter.red
          ? `${testPointLabel(meter.red)} → ${testPointLabel(meter.black)}${across ? ` · across ${SLOTS[across].tag}` : ''}`
          : 'Probes not placed';

  return (
    <section className="dmm" aria-label="Digital multimeter">
      <div className="dmm-head">
        <span className="overline">Digital multimeter</span>
        <span className="mono dim dmm-model">DMM-3 · CAT III</span>
      </div>

      <div className={`dmm-display ${reading.kind === 'off' ? 'off' : ''} ${reading.kind === 'live' ? 'live' : ''}`}>
        <div className="dmm-annunciators mono">
          <span className={meter.mode !== 'off' ? 'on' : ''}>DC</span>
          <span className={meter.mode !== 'off' ? 'on' : ''}>AUTO</span>
          <span className={meter.mode === 'current' ? 'on' : ''}>CLAMP</span>
          <span className={reading.kind === 'live' ? 'on warn' : ''}>⚠</span>
        </div>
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

      {(meter.mode === 'voltage' || meter.mode === 'resistance') && (
        <div className="dmm-probes">
          <button className={`dmm-probe red ${meter.activeProbe === 'red' ? 'active' : ''}`} onClick={() => setActiveProbe('red')}>
            <i /> Red <span className="mono">{meter.red ? testPointLabel(meter.red) : '--'}</span>
          </button>
          <button className={`dmm-probe black ${meter.activeProbe === 'black' ? 'active' : ''}`} onClick={() => setActiveProbe('black')}>
            <i /> Black <span className="mono">{testPointLabel(meter.black)}</span>
          </button>
          {meter.black !== 'gnd' && (
            <button className="btn btn-ghost btn-sm" onClick={resetBlackProbe}>
              Black → GND
            </button>
          )}
        </div>
      )}
      <p className="dmm-help">{linkTerms(HELP[meter.mode])}</p>
    </section>
  );
}
