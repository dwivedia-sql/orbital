import { formatDuration, meterDigits } from '../../lib/format';
import { testPointLabel } from '../../missions/engine/station';
import { useMission, type FieldNote } from '../../state/missionStore';
import { Icon } from '../common/Brand';
import { linkTerms } from '../common/Glossary';

export function useObjectives() {
  const panelVisited = useMission((s) => s.panelVisited);
  const lockedOut = useMission((s) => s.lockedOut);
  const measurements = useMission((s) => s.measurements);
  const interventions = useMission((s) => s.interventions);
  const status = useMission((s) => s.snapshot.status);
  const restoredSinceMs = useMission((s) => s.restoredSinceMs);
  const workOrder = useMission((s) => s.def.workOrder);
  return workOrder({ panelVisited, lockedOut, measurements, interventions, status, restoredSinceMs });
}

export function WorkOrder() {
  const objectives = useObjectives();
  const current = objectives.findIndex((o) => !o.done);
  return (
    <section className="log-section">
      <div className="log-title"><span className="overline">Steps</span></div>
      <ol className="objectives">
        {objectives.map((o, i) => (
          <li key={o.id} className={o.done ? 'done' : i === current ? 'current' : ''}>
            <span className="obj-box">{o.done && <Icon.Check width={11} height={11} />}</span>
            {o.text}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function NoteCard({ note }: { note: FieldNote }) {
  return (
    <article className={`note ${note.tone}`}>
      <header>
        <span className="note-title">{note.title}</span>
        <span className="mono dim note-time">{formatDuration(note.atMs)}</span>
      </header>
      <p>{linkTerms(note.body)}</p>
      {note.formula && <p className="note-formula mono">{note.formula}</p>}
    </article>
  );
}

export function FieldNotes() {
  const all = useMission((s) => s.notes);
  // In the walkthrough the player works out R = V ÷ I themselves, so the worked answer waits until they have.
  const hideOhms = useMission((s) => s.walkthroughStep !== null && !s.checksPassed.includes('ohms'));
  const notes = hideOhms ? all.filter((n) => !n.id.startsWith('ohms-law-')) : all;
  return (
    <section className="log-section">
      <div className="log-title"><span className="overline">Explanations</span><span className="mono dim">{notes.length}</span></div>
      <div className="notes-scroll">
        {notes.length === 0 ? (
          <p className="dim log-empty">Explanations show up here as you measure.</p>
        ) : (
          notes.map((n) => <NoteCard key={n.id} note={n} />)
        )}
      </div>
    </section>
  );
}

export function MeasurementLog() {
  const measurements = useMission((s) => s.measurements);
  const station = useMission((s) => s.def.station);
  return (
    <section className="log-section">
      <div className="log-title"><span className="overline">Your measurements</span><span className="mono dim">{measurements.length}</span></div>
      <div className="notes-scroll">
        {measurements.length === 0 ? (
          <p className="dim log-empty">Every reading you take is saved here.</p>
        ) : (
          <table className="mlog mono">
            <tbody>
              {[...measurements].reverse().map((m) => {
                const unit = m.mode === 'voltage' ? 'V' : m.mode === 'current' ? 'A' : 'Ω';
                const value = m.value === null ? 'O.L' : (() => { const d = meterDigits(m.value, unit); return `${d.digits} ${d.unit}`; })();
                const where = m.mode === 'current'
                  ? `clamp ${station.slots[m.target!]?.tag ?? m.target}`
                  : `${testPointLabel(station, m.red!)} → ${testPointLabel(station, m.black!)}`;
                return (
                  <tr key={m.seq}>
                    <td className="dim">{String(m.seq).padStart(2, '0')}</td>
                    <td className="dim">{formatDuration(m.atMs)}</td>
                    <td>{m.mode === 'voltage' ? 'V' : m.mode === 'current' ? 'I' : 'R'}</td>
                    <td>{where}</td>
                    <td className="mlog-value">{value}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
