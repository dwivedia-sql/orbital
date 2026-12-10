import { useEffect, useRef, useState } from 'react';
import { meterDigits } from '../../lib/format';
import { speak, speakable } from '../../lib/speech';
import { testPointLabel, thePart } from '../../missions/engine/station';
import type { MeasurementRecord, StationDefinition } from '../../missions/types';
import { useApp } from '../../state/appStore';
import { useMission } from '../../state/missionStore';

/** A measurement as a sentence, e.g. "Point 3 to Ground: 27.94 volts". */
export function describeMeasurement(m: MeasurementRecord, station: StationDefinition): string {
  const unit = m.mode === 'voltage' ? 'V' : m.mode === 'current' ? 'A' : 'Ω';
  const value = m.value === null ? 'open circuit' : (() => { const d = meterDigits(m.value, unit); return `${d.digits} ${d.unit}`; })();
  const where =
    m.mode === 'current'
      ? `Current through ${m.target && m.target in station.slots ? thePart(station, m.target) : m.target}`
      : `${m.mode === 'resistance' ? 'Resistance, ' : ''}${testPointLabel(station, m.red!)} to ${testPointLabel(station, m.black!)}`;
  return speakable(`${where}: ${value}`);
}

/**
 * Screen-reader announcements and read-aloud.
 *
 * Visually hidden live regions announce every new measurement (one region)
 * and every new explanation or hint (the other), so a screen-reader user
 * hears each reading without having to find the meter. When "Read instructions aloud" is on, hints and
 * explanations are also spoken with the computer's own voice.
 */
export function Announcer() {
  // Two live regions, so a reading and an explanation that arrive together are both announced.
  const [reading, setReading] = useState('');
  const [message, setMessage] = useState('');
  const latest = useMission((s) => s.measurements[s.measurements.length - 1]);
  const note = useMission((s) => s.notes[0]);
  const hint = useMission((s) => s.currentHint);
  const touring = useMission((s) => s.walkthroughStep !== null);
  const readAloud = useApp((s) => s.a11y.readAloud);
  const seen = useRef({ seq: 0, note: '', hint: '' });

  useEffect(() => {
    if (!latest || latest.seq === seen.current.seq) return;
    seen.current.seq = latest.seq;
    setReading(describeMeasurement(latest, useMission.getState().def.station));
  }, [latest]);

  useEffect(() => {
    if (!note || note.id === seen.current.note) return;
    seen.current.note = note.id;
    setMessage(note.title);
    // During the walkthrough its own narration covers this, so explanations aren't read twice.
    if (readAloud && !touring) speak(`${note.title}. ${note.body}`);
  }, [note, readAloud, touring]);

  useEffect(() => {
    if (!hint || hint.id === seen.current.hint) return;
    seen.current.hint = hint.id;
    setMessage(`Hint: ${hint.text}`);
    if (readAloud) speak(`Hint. ${hint.text}`, { interrupt: true });
  }, [hint, readAloud]);

  return (
    <>
      <div className="sr-only" aria-live="polite" aria-atomic="true" data-announce="reading">{reading}</div>
      <div className="sr-only" aria-live="polite" aria-atomic="true" data-announce="message">{message}</div>
    </>
  );
}
