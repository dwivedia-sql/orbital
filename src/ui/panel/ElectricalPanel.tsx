import { useEffect, useState } from 'react';
import { LOAD_STATE_LABEL } from '../../missions/engine/simulate';
import type { LoadState, StationDefinition } from '../../missions/types';
import { requestPointerLock } from '../../controls/pointerLock';
import { useApp } from '../../state/appStore';
import { useMission } from '../../state/missionStore';
import { useProgress } from '../../state/progressStore';
import { Icon } from '../common/Brand';
import { GlossaryPanel, linkTerms } from '../common/Glossary';
import { Inspector, SparesDrawer } from './Inspector';
import { FieldNotes, MeasurementLog, useObjectives } from './MissionLog';
import { nextStep } from '../common/nextStep';
import { useMediaQuery } from '../common/useMediaQuery';
import { ResumeWalkthrough, TourCard } from '../walkthrough/Walkthrough';
import { Multimeter } from './Multimeter';
import { Schematic } from './Schematic';
import './panel.css';

/** Window height (px) at which the explanations move into the right column, for each text size. */
const TALL_ENOUGH = { normal: 900, large: 960, xl: 1060 } as const;

/** The equipment shown at the top, with the same names as on the diagram. */
/** The station's equipment as the panel's pills name it: [slot id, name]. */
export function panelLoads(station: StationDefinition): [string, string][] {
  return station.loadIds.map((id) => [id, station.slots[id]!.load!.panelLabel]);
}

/** Color for each equipment state. No power is only a problem while the power is on; standby never is. */
export function loadTone(state: LoadState, powerOn: boolean): 'ok' | 'caution' | 'alarm' | 'muted' {
  if (state === 'nominal') return 'ok';
  if (state === 'undervoltage') return 'caution';
  if (state === 'overvoltage') return 'alarm';
  if (state === 'standby') return 'muted';
  return powerOn ? 'alarm' : 'muted';
}

/** Ends the mission and moves to the debrief. */
export function submitWorkOrder() {
  if (scoreWorkOrder()) useApp.getState().goTo('debrief');
}

/** Scores the mission and records it in the progress log. Returns false if it cannot be finished yet. */
export function scoreWorkOrder(): boolean {
  const mission = useMission.getState();
  const report = mission.submit();
  if (!report) return false;
  useProgress.getState().recordAttempt({
    at: Date.now(),
    missionId: mission.missionId,
    mode: mission.mode,
    scenarioId: mission.scenario.id,
    score: report.total,
    rating: report.rating,
    durationMs: Date.now() - mission.startedAt,
    guided: mission.guided,
  });
  return true;
}

export function ElectricalPanel() {
  const status = useMission((s) => s.snapshot.status);
  const station = useMission((s) => s.def.station);
  const cb1 = status.energized;
  const closeOverlay = useApp((s) => s.closeOverlay);
  const hint = useMission((s) => s.currentHint);
  const hintsUsed = useMission((s) => s.hintsUsed.length);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  // On a tall screen the right column has room to spare, so the explanations fill it and the log gets the full width
  // under the diagram. Bigger text needs a taller screen before they move.
  const textSize = useApp((s) => s.a11y.textSize);
  const notesBeside = useMediaQuery(`(min-width: 1101px) and (min-height: ${TALL_ENOUGH[textSize]}px)`);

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
          </div>
          {/* Only what a player needs at a glance: is the power on, and does each piece of equipment work? */}
          <div className="panel-status">
            <span className={`panel-power ${cb1 ? 'on' : 'off'}`}>
              <i aria-hidden="true" />
              {cb1 ? 'Power on' : 'Power off: safe to work'}
            </span>
            <ul className="panel-loads" aria-label="Equipment">
              {panelLoads(station).map(([id, name]) => (
                <li key={id} className={`load-pill ${loadTone(status.loads[id]!.state, cb1)}`}>
                  <i aria-hidden="true" />
                  <strong>{name}</strong>
                  <span>{LOAD_STATE_LABEL[status.loads[id]!.state]}</span>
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
        </div>
        <aside className="panel-side">
          <Multimeter />
          <Inspector />
          {notesBeside && <FieldNotes />}
        </aside>
      </div>

      <footer className={`panel-footer ${notesBeside ? 'log-only' : ''}`}>
        {!notesBeside && <FieldNotes />}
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
  const breakerOn = useMission((s) => s.snapshot.status.energized);
  const meterOnVolts = useMission((s) => s.meter.mode === 'voltage');
  const fuseBlown = useMission((s) => s.snapshot.config.blownFuses.length > 0);
  const navMode = useApp((s) => s.navMode);
  const panelHow = useMission((s) => s.def.panelHow);
  // Every hook above this line: the walkthrough can end while the panel is open (Skip).
  if (touring) return <TourCard inline />;
  const step = nextStep(objectives, { how: panelHow, where: 'panel', navMode, breakerOn, meterOnVolts, fuseBlown });
  return (
    <div className="next-bar" role="status">
      <span className="overline">Next step · {step.number} of {step.total}</span>
      <strong>{step.what}</strong>
      <span className="next-bar-how">{linkTerms(step.how)}</span>
      <ResumeWalkthrough />
    </div>
  );
}
