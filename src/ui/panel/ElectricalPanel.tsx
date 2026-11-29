import { useEffect, useState } from 'react';
import type { LoadState } from '../../missions/powerFailure/evaluate';
import { requestPointerLock } from '../../controls/pointerLock';
import { useApp } from '../../state/appStore';
import { useMission } from '../../state/missionStore';
import { useProgress } from '../../state/progressStore';
import { Icon } from '../common/Brand';
import { GlossaryPanel, linkTerms } from '../common/Glossary';
import { Inspector, SparesDrawer } from './Inspector';
import { FieldNotes, MeasurementLog, WorkOrder } from './MissionLog';
import { Multimeter } from './Multimeter';
import { Schematic } from './Schematic';
import './panel.css';

const LOAD_CHIP: Record<LoadState, string> = {
  nominal: 'chip-ok',
  undervoltage: 'chip-caution',
  overvoltage: 'chip-alarm',
  offline: 'chip-muted',
};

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
    <div className={`panel-overlay fade-in ${hint ? 'has-hint' : ''}`} role="dialog" aria-label="Electrical control panel">
      <header className="panel-header">
        <div className="panel-title">
          <span className="overline">PDU-1 · Habitat B power distribution</span>
          <span className="panel-sub mono dim">28 VDC · ladder schematic · live</span>
        </div>
        <div className="panel-instruments">
          <Instrument label="Main bus" value={`${status.busVolts.toFixed(2)} V`} warn={status.busVolts < 26 && cb1} />
          <Instrument label="Load" value={`${status.totalAmps.toFixed(2)} A`} />
          <Instrument label="CB-1" value={cb1 ? 'Closed' : 'Open · LOTO'} warn={!cb1} />
          <div className="panel-loads">
            <span className={`chip ${LOAD_CHIP[status.loads.LIGHT.state]}`}>Lighting · {status.loads.LIGHT.state}</span>
            <span className={`chip ${LOAD_CHIP[status.loads.FAN.state]}`}>CO₂ fan · {status.loads.FAN.state}</span>
            <span className={`chip ${LOAD_CHIP[status.loads.COMMS.state]}`}>Comms · {status.loads.COMMS.state}</span>
          </div>
        </div>
        <div className="panel-actions">
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => useMission.getState().requestHint()}
            title="Each new hint costs 2 points. Asking again at the same step is free."
          >
            Hint{hintsUsed > 0 ? ` · ${hintsUsed}` : ''}
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => setGlossaryOpen(true)}>Glossary</button>
          <button className="btn btn-primary btn-sm" disabled={!status.restored} onClick={submitWorkOrder}
            title={status.restored ? 'All systems nominal' : 'Available once every habitat system is nominal'}>
            Submit work order
          </button>
          <button className="btn btn-secondary btn-sm" onClick={returnToStation}>
            <Icon.Close /> Station <span className="key">Esc</span>
          </button>
        </div>
      </header>

      {hint && (
        <div className="hint-card fade-in" role="status" key={hint.id}>
          <span className="overline">Hint · −2</span>
          <span>{linkTerms(hint.text)}</span>
          <button className="btn btn-ghost btn-sm" onClick={() => useMission.getState().dismissHint()} aria-label="Dismiss hint">
            <Icon.Close />
          </button>
        </div>
      )}

      <div className="panel-body">
        <div className="panel-schematic surface">
          <Schematic />

          <div className="panel-legend mono dim">
            <span><i className="lg-flow" /> conventional current, speed ∝ amps</span>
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

function Instrument({ label, value, warn = false }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className={`instrument ${warn ? 'warn' : ''}`}>
      <span className="overline">{label}</span>
      <span className="mono">{value}</span>
    </div>
  );
}
