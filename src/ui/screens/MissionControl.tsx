import { useState } from 'react';
import { useApp, type Quality } from '../../state/appStore';
import { useMission } from '../../state/missionStore';
import { bestScore, rankFor, useProgress } from '../../state/progressStore';
import { formatDuration } from '../../lib/format';
import { Icon, Wordmark } from '../common/Brand';
import { useClock, utcTime } from '../common/useSystemChecks';
import './control.css';

const CONCEPTS = ['Voltage', 'Current', 'Resistance', 'Ohm’s law', 'Continuity', 'Troubleshooting'];

const LOCKED_MISSIONS = [
  {
    code: 'MISSION 02',
    title: 'Thermal Control',
    summary: 'A coolant loop is losing capacity as the station swings into lunar night. Balance heat loads before the electronics bay overheats.',
    concepts: ['Heat transfer', 'Temperature regulation', 'Cooling systems'],
  },
  {
    code: 'MISSION 03',
    title: 'Water Recovery',
    summary: 'Recovery efficiency is falling. Trace flow restrictions through the filtration train and optimize a closed-loop water budget.',
    concepts: ['Filtration', 'Fluid flow', 'Resource optimization'],
  },
];

const ROADMAP = [
  { phase: 'Next', items: ['Mission 02: Thermal Control', 'Failure Lab sandbox: build and break your own circuits'] },
  { phase: 'Planned', items: ['Full WebXR headset support', 'VR controller interactions', 'Mission 03: Water Recovery', 'Interconnected station systems'] },
  { phase: 'Exploring', items: ['Advanced engineering analytics', 'Adaptive learning pathways', 'Higher-fidelity physics models'] },
];

const SYSTEMS: { name: string; state: 'alarm' | 'caution' | 'ok' | 'muted'; label: string; note: string }[] = [
  { name: 'Power distribution', state: 'alarm', label: 'Fault', note: 'Habitat B undervoltage' },
  { name: 'Life support · CO₂', state: 'caution', label: 'Degraded', note: 'Scrubber fan stalled' },
  { name: 'Cabin lighting', state: 'caution', label: 'Degraded', note: 'Primary array dark' },
  { name: 'Communications', state: 'ok', label: 'Nominal', note: 'Earth link 1.28 s' },
  { name: 'Thermal control', state: 'muted', label: 'Not simulated', note: 'Mission 02 in development' },
  { name: 'Water recovery', state: 'muted', label: 'Not simulated', note: 'Mission 03 in development' },
];

export function MissionControl() {
  const now = useClock();
  const { goTo, presentation, setPresentation, quality, setQuality } = useApp();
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
          <span className="mono dim mc-clock">SHACKLETON-1 · {utcTime(now)} UTC</span>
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
        </div>
      </header>

      <div className="mc-grid">
        {/* Engineer profile */}
        <aside className="mc-col">
          <section className="surface ticked mc-profile">
            <div className="section-title"><span className="overline">Engineer profile</span><span className="mono dim">{rank.grade}</span></div>
            <div className="mc-profile-body">
              <label className="mc-callsign">
                <span className="overline">Callsign</span>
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
                <p className="overline">Current rank</p>
                <p className="mc-rank">{rank.title}</p>
                {rank.next && <p className="dim mc-next">Next: {rank.next}</p>}
              </div>
              <div className="mc-stats">
                <Stat label="Missions" value={String(attempts.length)} />
                <Stat label="Best score" value={best === null ? '--' : String(best)} />
                <Stat label="Last rating" value={attempts[0]?.rating ?? '--'} />
              </div>
            </div>
          </section>

          <section className="surface mc-history">
            <div className="section-title"><span className="overline">Mission log</span>
              {attempts.length > 0 && <button className="btn btn-ghost btn-sm" onClick={clearProgress}>Clear</button>}
            </div>
            {attempts.length === 0 ? (
              <p className="dim mc-empty">No missions flown yet. Mission 01 is ready.</p>
            ) : (
              <ol className="mc-attempts">
                {attempts.slice(0, 6).map((a) => (
                  <li key={a.at}>
                    <span className="mono dim">{new Date(a.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                    <span>M01 · {a.mode === 'presentation' ? 'Presentation' : 'Training'}</span>
                    <span className="mono dim">{formatDuration(a.durationMs)}</span>
                    <span className="mono">{a.score}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </aside>

        {/* Station + Mission 01 */}
        <main className="mc-col mc-main">
          <section className="surface ticked mc-mission">
            <div className="mc-mission-head">
              <div>
                <p className="overline mc-amber">Mission 01 · Available</p>
                <h2 className="mc-mission-title">Power Failure</h2>
              </div>
              <span className="chip chip-plain mono">Electrical systems</span>
            </div>
            <p className="mc-brief">
              Habitat Module B has lost its primary lighting and the CO₂ scrubber has stalled. Communications
              are still online. Trace the fault through the power distribution unit, repair it safely, and
              prove the repair with measurements.
            </p>
            <div className="mc-concepts">
              {CONCEPTS.map((c) => <span key={c} className="chip chip-plain">{c}</span>)}
            </div>
            <dl className="mc-meta">
              <div><dt className="overline">Duration</dt><dd>6–12 min</dd></div>
              <div><dt className="overline">Level</dt><dd>Introductory</dd></div>
              <div><dt className="overline">Instruments</dt><dd>Multimeter · clamp meter</dd></div>
            </dl>
            <div className="mc-modes" role="radiogroup" aria-label="Mission mode">
              <ModeOption
                active={presentation}
                onClick={() => setPresentation(true)}
                title="Presentation"
                body="Fixed fault scenario. The same sequence every run, with presenter controls."
              />
              <ModeOption
                active={!presentation}
                onClick={() => setPresentation(false)}
                title="Training"
                body="Fault drawn at random from four failure modes. Each run is seeded and reproducible."
              />
            </div>
            <div className="mc-launch">
              <button className="btn btn-primary" onClick={launch}>
                Launch Mission 01 <Icon.Chevron />
              </button>
              <span className="dim mc-hint">WASD to move · mouse to look · E to interact</span>
            </div>
          </section>

          <section className="surface mc-station">
            <div className="section-title">
              <span className="overline">Station condition · Shackleton-1</span>
              <span className="chip chip-alarm">Degraded · 1 active fault</span>
            </div>
            <div className="mc-station-body">
              <StationPlan />
              <ul className="mc-systems">
                {SYSTEMS.map((s) => (
                  <li key={s.name}>
                    <span>{s.name}</span>
                    <span className="dim mc-system-note">{s.note}</span>
                    <span className={`chip chip-${s.state}`}>{s.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </main>

        {/* Future missions + roadmap */}
        <aside className="mc-col">
          <section className="surface mc-queue">
            <div className="section-title"><span className="overline">Mission queue</span></div>
            {LOCKED_MISSIONS.map((m) => (
              <article key={m.code} className="mc-locked">
                <div className="mc-locked-head">
                  <span className="overline">{m.code}</span>
                  <span className="chip chip-muted chip-plain"><Icon.Lock width={11} height={11} /> In development</span>
                </div>
                <h3>{m.title}</h3>
                <p className="dim">{m.summary}</p>
                <div className="mc-concepts">
                  {m.concepts.map((c) => <span key={c} className="chip chip-plain chip-muted">{c}</span>)}
                </div>
              </article>
            ))}
          </section>

          <section className="surface mc-roadmap">
            <div className="section-title">
              <span className="overline">Development roadmap</span>
              <span className="mono dim mc-planned">Planned · not yet built</span>
            </div>
            <ol className="mc-phases">
              <li className="done">
                <span className="mc-phase-label mono">v0.1 · Now</span>
                <ul><li>Mission 01: Power Failure</li><li>Desktop station, live circuit solver</li></ul>
              </li>
              {ROADMAP.map((r) => (
                <li key={r.phase}>
                  <span className="mc-phase-label mono">{r.phase}</span>
                  <ul>{r.items.map((i) => <li key={i}>{i}</li>)}</ul>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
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

/** Top-down schematic of the station modules, Habitat B flagged. */
function StationPlan() {
  return (
    <svg className="mc-plan" viewBox="0 0 260 150" aria-label="Station module plan">
      <defs>
        <pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="5" stroke="var(--red)" strokeWidth="1" opacity="0.5" />
        </pattern>
      </defs>
      <g fill="none" stroke="var(--line-4)" strokeWidth="1">
        <rect x="100" y="55" width="60" height="40" />
        <rect x="20" y="58" width="70" height="34" />
        <rect x="170" y="58" width="70" height="34" fill="url(#hatch)" stroke="var(--red)" />
        <rect x="112" y="10" width="36" height="36" />
        <rect x="112" y="104" width="36" height="36" />
        <path d="M90 75h10M160 75h10M130 46v9M130 95v9" />
      </g>
      <g className="mc-plan-labels">
        <text x="130" y="78">CORE</text>
        <text x="55" y="78">HAB A</text>
        <text x="205" y="78" fill="var(--red)">HAB B</text>
        <text x="130" y="31">LAB</text>
        <text x="130" y="125">AIRLOCK</text>
      </g>
      <circle cx="205" cy="64" r="2.5" fill="var(--red)" className="mc-plan-blink" />
    </svg>
  );
}
