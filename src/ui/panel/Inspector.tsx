import { useEffect, useState } from 'react';
import { getPart, partsOfKind, type BandColor, type Part } from '../../missions/engine/parts';
import { useMission } from '../../state/missionStore';
import { Icon } from '../common/Brand';
import { linkTerms } from '../common/Glossary';

export function Inspector() {
  const selected = useMission((s) => s.selected);
  const station = useMission((s) => s.def.station);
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
        <p className="dim">Click a part on the diagram to measure it, see what it does, or replace it.</p>
      </section>
    );
  }

  const slot = station.slots[selected]!;
  const isSwitch = station.switchIds.includes(selected);
  const isConnector = station.connectorIds.includes(selected);
  const isMain = selected === station.mainBreaker;
  const partId = config.installed[selected];
  const part = partId ? getPart(partId) : null;

  return (
    <section className="inspector" aria-live="polite">
      <div className="inspector-head">
        <h3>{slot.name}</h3>
      </div>

      {/* Actions first: on a short screen the description can scroll, the buttons cannot hide. */}
      <div className="inspector-actions">
        {isSwitch && (
          <button data-tour="inspector-toggle" className={`btn btn-sm ${isMain && config.switches[selected] ? 'btn-danger' : 'btn-secondary'}`} onClick={() => toggleSwitch(selected)}>
            {isMain
              ? config.switches[selected] ? 'Turn off power' : 'Turn power back on'
              : config.switches[selected] ? 'Turn off (open)' : 'Turn on (close)'}
          </button>
        )}
        {isConnector && (
          <button className="btn btn-secondary btn-sm" data-tour="inspector-plug" onClick={() => toggleConnector(selected)}>
            {config.connectors[selected] ? 'Unplug' : 'Plug back in'}
          </button>
        )}
        {slot.partKind ? (
          <button className="btn btn-secondary btn-sm" data-tour="inspector-replace" onClick={() => requestService(selected)}>
            Replace…
          </button>
        ) : (
          !isMain && <span className="dim inspector-note">Can’t be replaced here</span>
        )}
      </div>
      {blocked && (
        <p className="inspector-blocked" role="alert">
          <Icon.Warn /> Not allowed: the power is on. Turn off the main breaker first. (−5 points)
        </p>
      )}

      <p className="inspector-role">{linkTerms(slot.role)}</p>
      <dl className="inspector-rows">
        {part && <Row k="Part" v={part.spec} />}
        {slot.load && <Row k="Needs" v={`${slot.load.minVolts}–${slot.load.maxVolts} V`} />}
        {slot.harnessRatingAmps && <Row k="Wire limit" v={`${slot.harnessRatingAmps} A`} />}
        {isSwitch && <Row k="Switch" v={config.switches[selected] ? 'On (closed)' : 'Off (open)'} />}
        {isConnector && <Row k="Plug" v={config.connectors[selected] ? 'Plugged in' : 'Unplugged'} />}
      </dl>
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
  const station = useMission((s) => s.def.station);
  const config = useMission((s) => s.snapshot.config);
  const { installPart, cancelService } = useMission.getState();
  if (!target) return null;
  const slot = station.slots[target]!;
  const options: Part[] = partsOfKind(slot.partKind!, station.locker);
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
