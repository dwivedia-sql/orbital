import { useEffect, useState } from 'react';
import { LOAD_STATE_LABEL, type LoadState } from '../../missions/powerFailure/evaluate';
import type { LoadId } from '../../missions/powerFailure/station';
import { requestPointerLock } from '../../controls/pointerLock';
import { useApp } from '../../state/appStore';
import { useMission } from '../../state/missionStore';
import { useProgress } from '../../state/progressStore';
import { Icon } from '../common/Brand';
import { GlossaryPanel, linkTerms } from '../common/Glossary';
import { Inspector, SparesDrawer } from './Inspector';
import { FieldNotes, MeasurementLog, WorkOrder, useObjectives } from './MissionLog';
import { nextStep } from '../common/nextStep';
import { TourCard } from '../walkthrough/Walkthrough';
import { Multimeter } from './Multimeter';
import { Schematic } from './Schematic';
import './panel.css';

/** The equipment shown at the top, with the same names as on the diagram. */
const LOADS: [LoadId, string][] = [
  ['LIGHT', 'Lights'],
  ['FAN', 'CO₂ fan'],
  ['COMMS', 'Radio'],
];

/** Color for each equipment state. No power is only a problem while the power is on. */
function loadTone(state: LoadState, powerOn: boolean): 'ok' | 'caution' | 'alarm' | 'muted' {
  if (state === 'nominal') return 'ok';
  if (state === 'undervoltage') return 'caution';
  if (state === 'overvoltage') return 'alarm';
  return powerOn ? 'alarm' : 'muted';
}

/** Ends the mission: scores it, records progress, and moves to the debrief. */
export function submitWorkOrder() {
  const mission = useMission.getState();
  const report = mission.submit();
  if (!report) return;
  useProgress.getState().recordAttempt({
    at: Date.now(),
    missionId: 'power-failure',
    mode: mission.mode,
    scenarioId: mission.scenario.id,
    score: report.total,
    rating: report.rating,
    durationMs: Date.now() - mission.startedAt,
    guided: mission.guided,
  });
  useApp.getState().goTo('debrief');
}

export function ElectricalPanel() {
  const status = useMission((s) => s.snapshot.status);
  const cb1 = useMission((s) => s.snapshot.config.switches.CB1);
  const closeOverlay = useApp((s) => s.closeOverlay);
  const hint = useMission((s) => s.currentHint);
  const hintsUsed = useMission((s) => s.hintsUsed.length);
  const [glossaryOpen, setGlossaryOpen] = useState(false);

  useEffect(() => {
    useMission.getState().markPanelVisited();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const m = useMission.getState();
      if (document.querySelector('.glossary')) return; // the glossary closes itself first
      if (m.serviceTarget) m.cancelService();
      else useApp.getState().closeOverlay();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const returnToStation = () => {
    closeOverlay();
    requestPointerLock();
  };

  return (
    <div className="panel-overlay fade-in" role="dialog" aria-label="Power panel">
      <div className="panel-top">
        <header className="panel-header">
          <div className="panel-title">
            <span className="overline">Power panel</span>
            <span className="panel-sub dim">Habitat B</span>
          </div>
          {/* Only what a player needs at a glance: is the power on, and does each piece of equipment work? */}
          <div className="panel-status">
            <span className={`panel-power ${cb1 ? 'on' : 'off'}`}>
              <i aria-hidden="true" />
              {cb1 ? 'Power on' : 'Power off: safe to work'}
            </span>
            <ul className="panel-loads" aria-label="Equipment">
              {LOADS.map(([id, name]) => (
                <li key={id} className={`load-pill ${loadTone(status.loads[id].state, cb1)}`}>
                  <i aria-hidden="true" />
                  <strong>{name}</strong>
                  <span>{LOAD_STATE_LABEL[status.loads[id].state]}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="panel-actions">
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => useMission.getState().requestHint()}
              title="Each new hint costs 2 points."
            >
              Hint{hintsUsed > 0 ? ` · ${hintsUsed}` : ''}
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => setGlossaryOpen(true)}>Glossary</button>
            <button className="btn btn-primary btn-sm" data-tour="finish" disabled={!status.restored} onClick={submitWorkOrder}
              title={status.restored ? 'Everything works' : 'Fix the station first'}>
              Finish mission
            </button>
            <button className="btn btn-secondary btn-sm" data-tour="panel-close" onClick={returnToStation}>
              <Icon.Close /> Close <span className="key">Esc</span>
            </button>
          </div>
        </header>

        <NextStepBar />

        {hint && (
          <div className="hint-card fade-in" role="status" key={hint.id}>
            <span className="overline">Hint · −2</span>
            <span>{linkTerms(hint.text)}</span>
            <button className="btn btn-ghost btn-sm" onClick={() => useMission.getState().dismissHint()} aria-label="Dismiss hint">
              <Icon.Close />
            </button>
          </div>
        )}
      </div>

      <div className="panel-body">
        <div className="panel-schematic surface">
          <Schematic />

          <div className="panel-legend mono dim">
            <span><i className="lg-flow" /> moving dots = current (faster = more amps)</span>
            <span><i className="lg-tp" /> test point</span>
            <span><i className="lg-red" /> red probe</span>
            <span><i className="lg-black" /> black probe</span>
          </div>
        </div>
        <aside className="panel-side">
          <Multimeter />
          <Inspector />
        </aside>
      </div>

      <footer className="panel-footer">
        <WorkOrder />
        <FieldNotes />
        <MeasurementLog />
      </footer>

      <SparesDrawer />
      {glossaryOpen && <GlossaryPanel onClose={() => setGlossaryOpen(false)} />}
    </div>
  );
}

/** The one thing to do next, with the exact clicks. During the walkthrough its card takes this spot instead. */
function NextStepBar() {
  const objectives = useObjectives();
  const touring = useMission((s) => s.walkthroughStep !== null);
  const breakerOn = useMission((s) => s.snapshot.config.switches.CB1);
  const meterOnVolts = useMission((s) => s.meter.mode === 'voltage');
  const fuseBlown = useMission((s) => s.snapshot.config.blownFuses.length > 0);
  const navMode = useApp((s) => s.navMode);
  if (touring) return <TourCard inline />;
  const step = nextStep(objectives, { where: 'panel', navMode, breakerOn, meterOnVolts, fuseBlown });
  return (
    <div className="next-bar" role="status">
      <span className="overline">Next step · {step.number} of {step.total}</span>
      <strong>{step.what}</strong>
      <span className="next-bar-how">{linkTerms(step.how)}</span>
    </div>
  );
}
