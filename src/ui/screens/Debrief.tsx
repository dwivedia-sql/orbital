import { useMemo } from 'react';
import { formatDuration, formatVolts, formatWatts, meterDigits } from '../../lib/format';
import { conceptsDemonstrated, explainRepair } from '../../missions/powerFailure/debrief';
import { isolatesSlot } from '../../missions/powerFailure/scoring';
import { SLOTS, testPointLabel, type SlotId } from '../../missions/powerFailure/station';
import { useApp } from '../../state/appStore';
import { useMission } from '../../state/missionStore';
import { Icon, Wordmark } from '../common/Brand';
import { modeName } from '../common/modeName';
import { TransferQuiz } from './TransferQuiz';
import { linkTerms } from '../common/Glossary';
import './debrief.css';

export function Debrief() {
  const m = useMission();
  const goTo = useApp((s) => s.goTo);
  const report = m.report;

  const explanation = useMemo(() => explainRepair(m.initialSnapshot, m.snapshot, m.scenario), [m.initialSnapshot, m.snapshot, m.scenario]);
  const concepts = useMemo(() => (report ? conceptsDemonstrated(m.measurements, m.firedInsights, report) : []), [report, m.measurements, m.firedInsights]);

  if (!report) {
    return (
      <div className="debrief-empty">
        <p className="dim">No completed mission to debrief.</p>
        <button className="btn btn-primary" onClick={() => goTo('control')}>Mission Control</button>
      </div>
    );
  }

  const durationMs = (m.completedAt ?? Date.now()) - m.startedAt;
  const firstService = m.interventions.find((i) => i.slot === m.scenario.slot)?.atMs ?? Infinity;
  const evidence = m.measurements.filter((r) => isolatesSlot(r, m.scenario.slot) && r.atMs <= firstService);
  const fault = SLOTS[m.scenario.slot];
  const asked = Object.keys(m.checkFirstTry).length;
  const rightFirstTime = Object.values(m.checkFirstTry).filter(Boolean).length;

  const flyAgain = () => {
    useMission.getState().start(m.mode);
    goTo('station');
  };

  return (
    <div className="debrief">
      <header className="debrief-header">
        <Wordmark size={15} />
        <span className="overline">Results</span>
        <span className="mono dim debrief-meta">
          Mission 1 · {modeName(m.mode)}{m.mode === 'training' ? ` · seed ${m.seed}` : ''}{m.guided ? ' · Guided walkthrough' : ''} · {formatDuration(durationMs)}
        </span>
      </header>

      <div className="debrief-scroll">
        <section className="debrief-hero fade-in">
          <div>
            <p className="overline debrief-ok"><Icon.Check width={12} height={12} /> Power restored</p>
            <h1>Mission complete</h1>
            <p className="debrief-lede">
              The lights, CO₂ scrubber and comms all work again. The problem was a{' '}
              <strong>{m.scenario.title.toLowerCase()}</strong> ({fault.tag}).
            </p>
            {m.guided && (
              <p className="debrief-guided">
                {asked > 0 && (
                  <><strong>Understanding checks: {rightFirstTime} of {asked} right the first time.</strong>{' '}</>
                )}
                The walkthrough showed you every click, so this run doesn’t count toward your rank. To test yourself,
                play again without the walkthrough, or try Practice.
              </p>
            )}
          </div>
          <div className="score-dial" aria-label={`Score ${report.total} of 100`}>
            <svg viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="52" className="score-track" />
              <circle
                cx="60" cy="60" r="52" className="score-fill"
                strokeDasharray={`${(report.total / 100) * 326.7} 326.7`}
                transform="rotate(-90 60 60)"
              />
            </svg>
            <div className="score-text">
              <span className="mono score-num">{report.total}</span>
              <span className="overline">{report.rating}</span>
            </div>
          </div>
        </section>

        <div className="debrief-grid">
          <section className="surface debrief-card">
            <div className="section-title"><span className="overline">How your score was calculated</span><span className="mono dim">out of 100</span></div>
            <table className="score-table">
              <tbody>
                {report.lines.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <span className="score-label">{l.label}</span>
                      <span className="score-detail">{l.detail}</span>
                      <span className="score-rule mono">{l.rule}</span>
                    </td>
                    <td className={`mono score-pts ${l.earned < l.max ? 'short' : ''}`}>{l.earned}<span className="dim">/{l.max}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="surface debrief-card">
            <div className="section-title"><span className="overline">The broken part</span><span className="chip chip-caution mono">{fault.tag}</span></div>
            <div className="debrief-body">
              <h3>{m.scenario.title}</h3>
              <p>{m.scenario.failureMode}</p>
              <p className="overline">Your measurements of it</p>
              {evidence.length > 0 ? (
                <ul className="evidence">
                  {evidence.slice(0, 3).map((e) => {
                    const unit = e.mode === 'voltage' ? 'V' : 'Ω';
                    const d = e.value === null ? { digits: 'O.L', unit: 'Ω' } : meterDigits(e.value, unit);
                    return (
                      <li key={e.seq} className="mono">
                        {e.mode === 'voltage' ? 'V' : 'R'} {testPointLabel(e.red!)} → {testPointLabel(e.black!)} = {d.digits} {d.unit}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="dim">You didn’t measure across {fault.tag} before replacing it.</p>
              )}
              <div className="before-after">
                <div>
                  <span className="overline">Before</span>
                  <span className="mono">{Number.isFinite(explanation.ohmsBefore) ? `${explanation.ohmsBefore.toFixed(1)} Ω` : 'open (∞ Ω)'}</span>
                  <span className="mono dim">{explanation.beforeNote ?? `${formatVolts(explanation.dropBefore)} dropped`}</span>
                </div>
                <Icon.Chevron />
                <div>
                  <span className="overline">After</span>
                  <span className="mono">{explanation.ohmsAfter.toFixed(explanation.ohmsAfter < 1 ? 3 : 1)} Ω</span>
                  <span className="mono dim">{formatVolts(explanation.dropAfter)} dropped</span>
                </div>
              </div>
            </div>
          </section>

          <section className="surface debrief-card debrief-wide">
            <div className="section-title"><span className="overline">Why the fix worked</span></div>
            <div className="debrief-body explain">
              <div className="explain-text">
                {explanation.paragraphs.map((p, i) => <p key={i}>{linkTerms(p)}</p>)}
                <p className="mono formula">V = I × R &nbsp;·&nbsp; R_series = R₁ + R₂ + … &nbsp;·&nbsp; P = V × I</p>
              </div>
              <table className="load-table mono">
                <thead><tr><th>Load</th><th>Before</th><th>After</th></tr></thead>
                <tbody>
                  {explanation.loads.map((l) => (
                    <tr key={l.id}>
                      <td>{l.tag}</td>
                      <td className="dim">{formatVolts(l.voltsBefore)} · {formatWatts(l.wattsBefore)}</td>
                      <td>{formatVolts(l.voltsAfter)} · {formatWatts(l.wattsAfter)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <TransferQuiz />

          <section className="surface debrief-card">
            <div className="section-title"><span className="overline">What you practiced</span><span className="mono dim">{concepts.filter((c) => c.demonstrated).length}/{concepts.length}</span></div>
            <ul className="concepts">
              {concepts.map((c) => (
                <li key={c.name} className={c.demonstrated ? 'yes' : ''}>
                  <span className="concept-box">{c.demonstrated && <Icon.Check width={11} height={11} />}</span>
                  <span><strong>{c.name}</strong><span className="dim">{c.how}</span></span>
                </li>
              ))}
            </ul>
          </section>

          <section className="surface debrief-card">
            <div className="section-title"><span className="overline">All your measurements</span><span className="mono dim">{m.measurements.length}</span></div>
            <ol className="m-list mono">
              {m.measurements.slice(-10).map((r) => {
                const unit = r.mode === 'voltage' ? 'V' : r.mode === 'current' ? 'A' : 'Ω';
                const d = r.value === null ? { digits: 'O.L', unit: 'Ω' } : meterDigits(r.value, unit);
                const where = r.mode === 'current' ? `clamp ${SLOTS[r.target as SlotId]?.tag}` : `${testPointLabel(r.red!)} → ${testPointLabel(r.black!)}`;
                return (
                  <li key={r.seq}>
                    <span className="dim">{formatDuration(r.atMs)}</span>
                    <span>{where}</span>
                    <span>{d.digits} {d.unit}</span>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>

        <div className="debrief-actions">
          <button className="btn btn-primary" onClick={flyAgain}>
            {m.mode === 'training' ? 'Try a new fault' : 'Play again'} <Icon.Chevron />
          </button>
          <button className="btn btn-secondary" onClick={() => goTo('control')}>Mission Control</button>
        </div>
      </div>
    </div>
  );
}
