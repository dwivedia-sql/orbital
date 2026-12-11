import { useEffect, useState } from 'react';
import { formatDuration } from '../../lib/format';
import { SAFE_CABIN_C } from '../../missions/engine/cabin';
import { LOAD_STATE_LABEL } from '../../missions/engine/simulate';
import type { LoadState } from '../../missions/types';
import { useApp } from '../../state/appStore';
import { CO2, useMission, type FieldNote } from '../../state/missionStore';
import { useObjectives } from '../panel/MissionLog';
import { nextStep } from '../common/nextStep';
import { modeName } from '../common/modeName';
import { VIEWPOINTS } from '../../scene/layout';
import { ResumeWalkthrough } from '../walkthrough/Walkthrough';

function useMissionClock() {
  const startedAt = useMission((s) => s.startedAt);
  const phase = useMission((s) => s.phase);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return phase === 'briefing' ? 0 : now - startedAt;
}

/**
 * Top-left card: the one thing to do next, and exactly how. During the
 * guided walkthrough its card takes this one's place.
 */
function MissionBar() {
  const elapsed = useMissionClock();
  const objectives = useObjectives();
  const mode = useMission((s) => s.mode);
  const seed = useMission((s) => s.seed);
  const touring = useMission((s) => s.walkthroughStep !== null);
  const breakerOn = useMission((s) => s.snapshot.status.energized);
  const def = useMission((s) => s.def);
  const navMode = useApp((s) => s.navMode);
  const travelTo = useApp((s) => s.travelTo);
  const panelHow = useMission((s) => s.def.panelHow);
  // The walkthrough card gives the instructions and its own step count; two counters side by side confuse.
  if (touring) return null;
  const step = nextStep(objectives, { how: panelHow, where: 'room', navMode, breakerOn });
  return (
    <div className="hud-mission">
      <div className="hud-mission-head">
        <span className="overline">Mission {Number(def.number)} · {def.title.charAt(0)}{def.title.slice(1).toLowerCase()}</span>
        <span className="mono hud-timer">{formatDuration(elapsed)}</span>
      </div>
      <div className="hud-next" aria-live="polite">
        <span className="overline hud-next-label">Next step · {step.number} of {step.total}</span>
        <strong className="hud-next-what">{step.what}</strong>
        <p className="hud-next-how">{step.how}</p>
        {navMode === 'click' && (
          <button className="btn btn-primary btn-sm hud-next-go" onClick={() => travelTo('pdu')}>
            Take me there
          </button>
        )}
        <ResumeWalkthrough />
      </div>
      <div className="hud-progress">
        {objectives.map((o) => <i key={o.id} className={o.done ? 'done' : ''} />)}
      </div>
      <span className="mono dim hud-mode">{modeName(mode).toUpperCase()}{mode === 'training' ? ` · SEED ${seed}` : ''}</span>
    </div>
  );
}

const STATE_CLASS: Record<LoadState, string> = {
  nominal: 'ok',
  undervoltage: 'caution',
  overvoltage: 'alarm',
  offline: 'muted',
  standby: 'muted',
};

/**
 * Optional VR mode: shown once VR is switched on in the settings. Uses a
 * real headset when the browser has one, otherwise the built-in emulator.
 */
function EnterVRButton() {
  const vr = useApp((s) => s.vr);
  const availability = useApp((s) => s.xrAvailability);
  const phase = useMission((s) => s.phase);
  if (!vr || phase !== 'active') return null;
  if (availability === 'checking') return <span className="hud-vr-note mono dim">Looking for a VR headset…</span>;
  if (availability === 'unsupported') return <span className="hud-vr-note mono dim">VR needs a WebXR browser (Chrome or Edge).</span>;
  return (
    <button
      className="btn btn-primary btn-sm hud-vr"
      onClick={(e) => {
        e.stopPropagation();
        void import('../../vr/xrStore').then((m) => m.enterVR());
      }}
    >
      {availability === 'emulator' ? 'Enter VR (emulator)' : 'Enter VR'}
    </button>
  );
}

function StatusPanel() {
  const status = useMission((s) => s.snapshot.status);
  const station = useMission((s) => s.def.station);
  const co2 = useMission((s) => s.co2ppm);
  const rows: [string, LoadState][] = station.loadIds.map((id) => [station.slots[id]!.load!.statusLabel, status.loads[id]!.state]);
  return (
    <div className="hud-status">
      <div className="hud-status-grid">
        <span className="overline">Main bus</span><span className="mono">{status.busVolts.toFixed(1)} V</span>
        <span className="overline">Cabin CO₂</span>
        <span className={`mono ${co2 >= CO2.alarm ? 'alarm' : co2 > 4000 ? 'caution' : ''}`}>{Math.round(co2)} ppm</span>
      </div>
      <AirCompare />
      <ul>
        {rows.map(([name, state]) => (
          <li key={name}>
            <span>{name}</span>
            <span className={`hud-state ${STATE_CLASS[state]}`}>{LOAD_STATE_LABEL[state]}</span>
          </li>
        ))}
      </ul>
      <EnterVRButton />
    </div>
  );
}

export const cabinTempTone = (c: number) => (c > SAFE_CABIN_C.max || c < SAFE_CABIN_C.min ? 'alarm' : '');

/**
 * For a station with sensors: the room thermometer beside what each sensor
 * reads, so the player can see when an instrument disagrees with the room.
 * Neither number is colored for being "wrong": spotting that is the job.
 */
function AirCompare() {
  const sensors = useMission((s) => s.def.station.sensors);
  const readings = useMission((s) => s.snapshot.status.sensors);
  const tempC = useMission((s) => s.cabinTempC);
  if (!sensors?.length) return null;
  return (
    <div className="hud-compare" data-tour="hud-air">
      <div>
        <span className="overline">Room thermometer</span>
        <span className={`mono ${cabinTempTone(tempC)}`}>{tempC.toFixed(1)} °C</span>
      </div>
      {sensors.map((sensor) => {
        const value = readings[sensor.id]?.value;
        return (
          <div key={sensor.id}>
            <span className="overline">{sensor.label}</span>
            {value === null || value === undefined
              ? <span className="mono alarm hud-sensor-fault">SENSOR FAULT</span>
              : <span className="mono">{value.toFixed(1)} {sensor.unit}</span>}
          </div>
        );
      })}
    </div>
  );
}

function Crosshair() {
  const focus = useApp((s) => s.focus);
  return (
    <>
      <div className={`hud-crosshair ${focus ? 'focus' : ''}`} />
      {focus && (
        <div className="hud-focus fade-in" key={focus.id}>
          <span className="hud-focus-label">{focus.label}</span>
          <span className="hud-focus-verb"><span className="key">E</span> {focus.verb}</span>
        </div>
      )}
    </>
  );
}

function ResumePrompt() {
  return (
    <div className="hud-resume">
      <span className="overline">Paused</span>
      <span>Click to continue</span>
    </div>
  );
}

function NoteToast() {
  const latest = useMission((s) => s.notes[0]);
  const overlay = useApp((s) => s.overlay);
  const [shown, setShown] = useState<FieldNote | null>(null);

  useEffect(() => {
    if (!latest || overlay === 'panel') return;
    setShown(latest);
    const id = window.setTimeout(() => setShown(null), 9000);
    return () => window.clearTimeout(id);
  }, [latest, overlay]);

  if (!shown || overlay !== null) return null;
  return (
    <div className={`hud-toast ${shown.tone} fade-in`} key={shown.id}>
      <span className="overline">Explanation</span>
      <strong>{shown.title}</strong>
      <p>{shown.body}</p>
    </div>
  );
}

function ControlsHint() {
  const presentation = useApp((s) => s.presentation);
  const click = useApp((s) => s.navMode === 'click');
  return (
    <div className="hud-controls">
      {click ? (
        <>
          <span><span className="key">Click</span> Go to something</span>
          <span><span className="key">Drag</span> Look around</span>
        </>
      ) : (
        <>
          <span><span className="key">W</span><span className="key">A</span><span className="key">S</span><span className="key">D</span> Move</span>
          <span><span className="key">Mouse</span> Look</span>
          <span><span className="key">E</span> Interact</span>
          <span><span className="key">Shift</span> Sprint</span>
        </>
      )}
      <span><span className="key">H</span> Hint</span>
      {presentation && <span><span className="key">P</span> Power panel</span>}
      <span><span className="key">Esc</span> Menu</span>
    </div>
  );
}

const DESTINATIONS = ['pdu', 'scrubber', 'telemetry', 'battery', 'spares', 'comms', 'window'] as const;

/** Click-to-move: one button per station, for anyone who would rather not aim at all. */
function DestinationsBar() {
  const travelTo = useApp((s) => s.travelTo);
  return (
    <nav className="hud-destinations" aria-label="Go to">
      <span className="overline">Go to</span>
      {DESTINATIONS.map((id) => (
        <button key={id} data-tour={`goto-${id}`} className={id === 'pdu' ? 'primary' : ''} onClick={() => travelTo(id)}>
          {VIEWPOINTS[id]!.label}
        </button>
      ))}
    </nav>
  );
}

/** Click-to-move: names whatever is under the cursor. */
function PointerLabel() {
  const focus = useApp((s) => s.focus);
  if (!focus) return null;
  return (
    <div className="hud-pointer-label fade-in" key={focus.id}>
      <span className="hud-focus-label">{focus.label}</span>
      <span className="hud-focus-verb"><span className="key">Click</span> {focus.verb}</span>
    </div>
  );
}

/** H asks for a hint while walking around; it stays up for 12 seconds. */
function HudHint() {
  const hint = useMission((s) => s.currentHint);
  const overlay = useApp((s) => s.overlay);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'KeyH' || e.repeat) return;
      if (useApp.getState().overlay !== null || useMission.getState().phase !== 'active') return;
      useMission.getState().requestHint();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  // The HUD copy fades after 12 s; the hint itself stays available in the panel.
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!hint) return;
    setVisible(true);
    const id = window.setTimeout(() => setVisible(false), 12000);
    return () => window.clearTimeout(id);
  }, [hint]);
  if (!hint || !visible || overlay !== null) return null;
  return (
    <div className="hint-card hud-hint fade-in" key={hint.id} role="status">
      <span className="overline">Hint · −2</span>
      <span>{hint.text}</span>
      <span />
    </div>
  );
}

/** Press F to show or hide the measured frame rate. */
function FpsReadout() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyF' && !e.repeat) setShown((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return shown ? <div id="fps-readout" className="hud-fps mono">-- frames/s</div> : null;
}

export function Hud() {
  const overlay = useApp((s) => s.overlay);
  const locked = useApp((s) => s.pointerLocked);
  const click = useApp((s) => s.navMode === 'click');
  const phase = useMission((s) => s.phase);
  const hidden = overlay === 'panel' || overlay === 'briefing';

  return (
    // Hidden HUD buttons must not take Tab focus or be read out behind the panel.
    <div className={`hud ${hidden ? 'hidden' : ''}`} inert={hidden}>
      <MissionBar />
      <StatusPanel />
      {overlay === null && !click && locked && <Crosshair />}
      {overlay === null && !click && !locked && phase === 'active' && <ResumePrompt />}
      {overlay === null && click && phase === 'active' && <PointerLabel />}
      {overlay === null && click && phase === 'active' && <DestinationsBar />}
      <NoteToast />
      <ControlsHint />
      <FpsReadout />
      <HudHint />
    </div>
  );
}
