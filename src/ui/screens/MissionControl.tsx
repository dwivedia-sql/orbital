import { useState } from 'react';
import { useApp, type Quality } from '../../state/appStore';
import { useMission } from '../../state/missionStore';
import { MISSIONS } from '../../missions/registry';
import type { MissionId } from '../../missions/types';
import { bestScore, rankFor, useProgress } from '../../state/progressStore';
import { formatDuration } from '../../lib/format';
import { Icon, Wordmark } from '../common/Brand';
import { AccessibilityButton } from '../common/AccessibilityPanel';
import { modeName } from '../common/modeName';
import { useClock, utcTime } from '../common/useSystemChecks';
import './control.css';

/** Older saved runs have no mission id: they were all Mission 01. */
const missionOf = (a: { missionId?: MissionId }): MissionId => a.missionId ?? 'power-failure';

/** Future work, shown as clearly labeled previews. None of it is playable. */
const COMING_NEXT = [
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
  const [selected, setSelected] = useState<MissionId>(() => useMission.getState().missionId);
  const mission = MISSIONS[selected];
  const best = bestScore(attempts.filter((a) => missionOf(a) === selected));
  const [draftCallsign, setDraftCallsign] = useState(callsign);

  const launch = () => {
    useMission.getState().start(presentation ? 'presentation' : 'training', undefined, selected);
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
            <div className="mc-picker" role="tablist" aria-label="Missions">
              {Object.values(MISSIONS).map((m) => (
                <button
                  key={m.id}
                  role="tab"
                  aria-selected={m.id === selected}
                  className={m.id === selected ? 'on' : ''}
                  onClick={() => setSelected(m.id)}
                >
                  <span className="mono">{m.number}</span>
                  <span>{m.title}</span>
                </button>
              ))}
            </div>
            <p className="overline mc-amber">Mission {mission.number} · Available</p>
            <h1 className="mc-mission-title">{mission.title}</h1>
            <p className="mc-alert">
              <span className="chip chip-alarm">{mission.briefing.alertChip}</span>
              {mission.briefing.alert}
            </p>
            <p className="mc-brief">{mission.briefing.goal}</p>
            <p className="mc-meta mono dim">{mission.briefing.meta}</p>
            <div className="mc-concepts">
              {mission.briefing.concepts.map((c) => <span key={c} className="chip chip-plain">{c}</span>)}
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
                Play Mission {Number(mission.number)} <Icon.Chevron />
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
              <Stat label={`Best · M${mission.number}`} value={best === null ? '--' : String(best)} />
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
                      <span><span className="mono dim">M{MISSIONS[missionOf(a)].number}</span> {modeName(a.mode)}{a.guided ? ' · guided' : ''}</span>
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
