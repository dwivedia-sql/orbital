import { useEffect, useState } from 'react';
import { getPart, partsOfKind, type BandColor, type Part } from '../../missions/powerFailure/parts';
import { SLOTS, type ConnectorId, type SlotId, type SwitchId } from '../../missions/powerFailure/station';
import { useMission } from '../../state/missionStore';
import { Icon } from '../common/Brand';
import { linkTerms } from '../common/Glossary';

const SWITCHES = new Set<SlotId>(['CB1', 'SW_COM', 'SW_HAB']);
const CONNECTORS = new Set<SlotId>(['J1', 'J2']);

export function Inspector() {
  const selected = useMission((s) => s.selected);
  const config = useMission((s) => s.snapshot.config);
  const blockedPulse = useMission((s) => s.blockedPulse);
  const { toggleSwitch, toggleConnector, requestService } = useMission.getState();
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    if (blockedPulse === 0) return;
    setBlocked(true);
    const id = window.setTimeout(() => setBlocked(false), 2600);
    return () => window.clearTimeout(id);
  }, [blockedPulse]);

  if (!selected) {
    return (
      <section className="inspector empty">
        <p className="overline">Part details</p>
        <p className="dim">Click a part on the diagram to see what it does, switch it, or replace it.</p>
        <ul className="inspector-tips dim">
          <li>Parts show the value they should have, not whether they’re broken. Measure to find out.</li>
          <li>Clicking a part also measures it.</li>
        </ul>
      </section>
    );
  }

  const slot = SLOTS[selected];
  const partId = config.installed[selected];
  const part = partId ? getPart(partId) : null;

  return (
    <section className="inspector" aria-live="polite">
      <div className="inspector-head">
        <h3>{slot.name}</h3>
      </div>
      <p className="inspector-role">{linkTerms(slot.role)}</p>
      <dl className="inspector-rows">
        {part && <Row k="Part" v={part.spec} />}
        {slot.load && <Row k="Needs" v={`${slot.load.minVolts}–${slot.load.maxVolts} V`} />}
        {slot.harnessRatingAmps && <Row k="Wire limit" v={`${slot.harnessRatingAmps} A`} />}
        {SWITCHES.has(selected) && <Row k="Switch" v={config.switches[selected as SwitchId] ? 'On (closed)' : 'Off (open)'} />}
        {CONNECTORS.has(selected) && <Row k="Plug" v={config.connectors[selected as ConnectorId] ? 'Plugged in' : 'Unplugged'} />}
      </dl>

      <div className="inspector-actions">
        {SWITCHES.has(selected) && (
          <button data-tour="inspector-toggle" className={`btn btn-sm ${selected === 'CB1' && config.switches.CB1 ? 'btn-danger' : 'btn-secondary'}`} onClick={() => toggleSwitch(selected as SwitchId)}>
            {selected === 'CB1'
              ? config.switches.CB1 ? 'Turn off power' : 'Turn power back on'
              : config.switches[selected as SwitchId] ? 'Turn off (open)' : 'Turn on (close)'}
          </button>
        )}
        {CONNECTORS.has(selected) && (
          <button className="btn btn-secondary btn-sm" onClick={() => toggleConnector(selected as ConnectorId)}>
            {config.connectors[selected as ConnectorId] ? 'Unplug' : 'Plug back in'}
          </button>
        )}
        {slot.partKind ? (
          <button className="btn btn-secondary btn-sm" data-tour="inspector-replace" onClick={() => requestService(selected)}>
            Replace…
          </button>
        ) : (
          selected !== 'CB1' && <span className="dim inspector-note">Can’t be replaced here</span>
        )}
      </div>
      {blocked && (
        <p className="inspector-blocked" role="alert">
          <Icon.Warn /> Not allowed: the power is on. Turn off the main breaker first. (−5 points)
        </p>
      )}
    </section>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="overline">{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}

const BAND_HEX: Record<BandColor, string> = {
  black: '#1a1a1a', brown: '#7a4a25', red: '#c0392b', orange: '#e67e22', yellow: '#e8c547',
  green: '#3e8e5a', blue: '#3a6fc4', violet: '#8257b8', grey: '#8a8a8a', white: '#f0f0f0',
  gold: '#c9a34a', silver: '#bfc4c9',
};

function ResistorBands({ bands }: { bands: BandColor[] }) {
  return (
    <svg className="bands" viewBox="0 0 96 24" aria-label={`Color bands: ${bands.join(', ')}`}>
      <line x1={0} y1={12} x2={96} y2={12} stroke="var(--text-2)" strokeWidth={1.5} />
      <rect x={16} y={3} width={64} height={18} rx={6} fill="#c9b48a" />
      {bands.map((b, i) => (
        <rect key={i} x={i === 3 ? 66 : 24 + i * 10} y={3} width={5} height={18} fill={BAND_HEX[b]} />
      ))}
    </svg>
  );
}

export function SparesDrawer() {
  const target = useMission((s) => s.serviceTarget);
  const config = useMission((s) => s.snapshot.config);
  const { installPart, cancelService } = useMission.getState();
  if (!target) return null;
  const slot = SLOTS[target];
  const options: Part[] = partsOfKind(slot.partKind!);
  const installed = config.installed[target];

  return (
    <div className="spares-backdrop" onClick={cancelService}>
      <div className="spares surface ticked" role="dialog" aria-label={`Replace ${slot.tag}`} onClick={(e) => e.stopPropagation()}>
        <div className="section-title">
          <span className="overline">Replace {slot.tag}</span>
          <button className="btn btn-ghost btn-sm" onClick={cancelService} aria-label="Cancel"><Icon.Close /></button>
        </div>
        <p className="spares-note dim">
          Power is off, so it’s safe. This part should be: {slot.nominalPartId ? getPart(slot.nominalPartId).spec : '--'}.
        </p>
        <ul className="spares-list">
          {options.map((p) => (
            <li key={p.id}>
              <div className="spares-info">
                <span className="spares-name">{p.name}</span>
                <span className="mono dim">{p.spec}</span>
              </div>
              {p.bands && <ResistorBands bands={p.bands} />}
              {installed === p.id && <span className="chip chip-plain chip-muted">Original</span>}
              <button className="btn btn-primary btn-sm" data-tour={`install-${p.id}`} onClick={() => installPart(target, p.id)}>Install</button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
