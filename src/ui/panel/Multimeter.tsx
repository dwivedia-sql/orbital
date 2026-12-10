import { useMission } from '../../state/missionStore';
import { linkTerms } from '../common/Glossary';
import { METER_HELP, METER_MODES, useMeterDisplay } from './meterDisplay';

export function Multimeter() {
  const meter = useMission((s) => s.meter);
  const reading = useMission((s) => s.reading);
  const setMeterMode = useMission((s) => s.setMeterMode);
  const resetBlackProbe = useMission((s) => s.resetBlackProbe);
  const { digits, unit, flag, location, canResetBlack } = useMeterDisplay();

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
        {METER_MODES.map((m) => (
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
      {canResetBlack && (
        <div className="dmm-probes">
          <button className="btn btn-ghost btn-sm" onClick={resetBlackProbe}>
            Measure to Ground again
          </button>
        </div>
      )}
      <p className="dmm-help">{linkTerms(METER_HELP[meter.mode])}</p>
    </section>
  );
}
