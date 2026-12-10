import { useState } from 'react';
import { useApp, type Quality } from '../../state/appStore';
import { useMission } from '../../state/missionStore';
import { bestScore, rankFor, useProgress } from '../../state/progressStore';
import { formatDuration } from '../../lib/format';
import { Icon, Wordmark } from '../common/Brand';
import { AccessibilityButton } from '../common/AccessibilityPanel';
import { modeName } from '../common/modeName';
import { useClock, utcTime } from '../common/useSystemChecks';
import './control.css';

const CONCEPTS = ['Voltage', 'Current', 'Resistance', 'Ohm’s law', 'Continuity', 'Troubleshooting'];

/** Future work, shown as clearly labeled previews. None of it is playable. */
const COMING_NEXT = [
  {
    code: 'Mission 02',
    title: 'Thermal Control',
    summary: 'Fix the cooling system before the station overheats.',
  },
  {
    code: 'Mission 03',
    title: 'Water Recovery',
    summary: 'Find the clog in the water filters.',
  },
  {
    code: 'Platform',
    title: 'Roadmap',
    summary: 'A build-your-own-circuit sandbox, progress tracking for teachers, and more missions in VR.',
  },
];

export function MissionControl() {
  const now = useClock();
  const { goTo, presentation, setPresentation, quality, setQuality, vr, setVr } = useApp();
  const { callsign, setCallsign, attempts, clearProgress } = useProgress();
  const rank = rankFor(attempts);
  const best = bestScore(attempts);
  const [draftCallsign, setDraftCallsign] = useState(callsign);

  const launch = () => {
    useMission.getState().start(presentation ? 'presentation' : 'training');
    goTo('station');
  };

  return (
    <div className="mc">
      <header className="mc-header">
        <div className="mc-header-left">
          <button className="mc-home" onClick={() => goTo('landing')} aria-label="Back to landing">
            <Wordmark size={15} />
          </button>
          <span className="mc-divider" />
          <span className="overline">Mission control</span>
        </div>
        <div className="mc-header-right">
          <AccessibilityButton />
          <span className="mono dim mc-clock">Shackleton Base · {utcTime(now)}</span>
          <Segmented<Quality>
            label="Graphics"
            value={quality}
            options={[
              ['high', 'High'],
              ['balanced', 'Balanced'],
              ['performance', 'Performance'],
            ]}
            onChange={setQuality}
          />
          <Segmented<'off' | 'on'>
            label="VR"
            value={vr ? 'on' : 'off'}
            options={[
              ['off', 'Off'],
              ['on', 'On'],
            ]}
            onChange={(v) => setVr(v === 'on')}
          />
        </div>
      </header>

      <main className="mc-body">
        <div className="mc-top">
          <section className="surface ticked mc-mission fade-in">
            <p className="overline mc-amber">Mission 01 · Available</p>
            <h1 className="mc-mission-title">Power Failure</h1>
            <p className="mc-alert">
              <span className="chip chip-alarm">Power failure</span>
              Habitat B’s lights are out and its CO₂ scrubber has stopped. Comms still work.
            </p>
            <p className="mc-brief">
              Find the broken part, replace it safely, and prove the fix with measurements.
            </p>
            <p className="mc-meta mono dim">
              6–12 minutes · Beginner · Ages 14+
            </p>
            <div className="mc-concepts">
              {CONCEPTS.map((c) => <span key={c} className="chip chip-plain">{c}</span>)}
            </div>

            <div className="mc-modes" role="radiogroup" aria-label="Mission mode">
              <ModeOption
                active={presentation}
                onClick={() => setPresentation(true)}
                title="Learn"
                body="Step-by-step help shows you what to click. Start here."
              />
              <ModeOption
                active={!presentation}
                onClick={() => setPresentation(false)}
                title="Practice"
                body="A random broken part and no step-by-step help. Try this after Learn."
              />
            </div>
            <div className="mc-launch">
              <button className="btn btn-primary" onClick={launch}>
                Play Mission 1 <Icon.Chevron />
              </button>
              <span className="dim mc-hint">You’ll choose how to move on the next screen.</span>
            </div>
          </section>

          <aside className="surface mc-profile">
            <label className="mc-callsign">
              <span className="overline">Engineer</span>
              <input
                className="mono"
                value={draftCallsign}
                maxLength={18}
                onChange={(e) => setDraftCallsign(e.target.value.toUpperCase())}
                onBlur={() => setCallsign(draftCallsign)}
                onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                spellCheck={false}
              />
            </label>
            <div>
              <p className="mc-rank">{rank.title}</p>
              <p className="dim mc-next">{rank.next ? `Next: ${rank.next}` : 'Highest rank reached'}</p>
            </div>
            <div className="mc-stats">
              <Stat label="Missions" value={String(attempts.length)} />
              <Stat label="Best" value={best === null ? '--' : String(best)} />
            </div>
            {attempts.length > 0 && (
              <div className="mc-history">
                <div className="mc-history-head">
                  <span className="overline">Recent</span>
                  <button className="btn btn-ghost btn-sm" onClick={clearProgress}>Clear</button>
                </div>
                <ol className="mc-attempts">
                  {attempts.slice(0, 3).map((a) => (
                    <li key={a.at}>
                      <span>{modeName(a.mode)}{a.guided ? ' · guided' : ''}</span>
                      <span className="mono dim">{formatDuration(a.durationMs)}</span>
                      <span className="mono">{a.score}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </aside>
        </div>

        <section className="mc-next-section" aria-label="Coming next">
          <p className="overline">Coming soon · not playable yet</p>
          <div className="mc-next-grid">
            {COMING_NEXT.map((m) => (
              <article key={m.title} className="mc-locked">
                <div className="mc-locked-head">
                  <span className="overline">{m.code}</span>
                  <span className="chip chip-muted chip-plain"><Icon.Lock width={11} height={11} /> In development</span>
                </div>
                <h3>{m.title}</h3>
                <p className="dim">{m.summary}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="mc-stat">
      <span className="overline">{label}</span>
      <span className="mono">{value}</span>
    </div>
  );
}

function ModeOption({ active, onClick, title, body }: { active: boolean; onClick: () => void; title: string; body: string }) {
  return (
    <button className={`mc-mode ${active ? 'active' : ''}`} role="radio" aria-checked={active} onClick={onClick}>
      <span className="mc-mode-radio" />
      <span>
        <span className="mc-mode-title">{title}</span>
        <span className="dim mc-mode-body">{body}</span>
      </span>
    </button>
  );
}

function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      <span className="overline">{label}</span>
      {options.map(([v, text]) => (
        <button key={v} role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}
