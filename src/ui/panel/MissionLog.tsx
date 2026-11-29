import { formatDuration, meterDigits } from '../../lib/format';
import { workOrder } from '../../missions/powerFailure/objectives';
import { SLOTS, testPointLabel, type SlotId } from '../../missions/powerFailure/station';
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
  return workOrder({ panelVisited, lockedOut, measurements, interventions, status, restoredSinceMs });
}

export function WorkOrder() {
  const objectives = useObjectives();
  const current = objectives.findIndex((o) => !o.done);
  return (
    <section className="log-section">
      <div className="log-title"><span className="overline">Work order · WO-0147</span></div>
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
  const notes = useMission((s) => s.notes);
  return (
    <section className="log-section">
      <div className="log-title"><span className="overline">Field notes</span><span className="mono dim">{notes.length}</span></div>
      <div className="notes-scroll">
        {notes.length === 0 ? (
          <p className="dim log-empty">Explanations appear here as you measure and operate the panel.</p>
        ) : (
          notes.map((n) => <NoteCard key={n.id} note={n} />)
        )}
      </div>
    </section>
  );
}

export function MeasurementLog() {
  const measurements = useMission((s) => s.measurements);
  return (
    <section className="log-section">
      <div className="log-title"><span className="overline">Measurement log</span><span className="mono dim">{measurements.length}</span></div>
      <div className="notes-scroll">
        {measurements.length === 0 ? (
          <p className="dim log-empty">Every reading you take is recorded here and used in your debrief.</p>
        ) : (
          <table className="mlog mono">
            <tbody>
              {[...measurements].reverse().map((m) => {
                const unit = m.mode === 'voltage' ? 'V' : m.mode === 'current' ? 'A' : 'Ω';
                const value = m.value === null ? 'O.L' : (() => { const d = meterDigits(m.value, unit); return `${d.digits} ${d.unit}`; })();
                const where = m.mode === 'current'
                  ? `clamp ${SLOTS[m.target as SlotId]?.tag ?? m.target}`
                  : `${testPointLabel(m.red!)} → ${testPointLabel(m.black!)}`;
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
