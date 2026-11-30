import { lazy, Suspense } from 'react';
import { useApp } from '../../state/appStore';
import { useMission } from '../../state/missionStore';
import { Icon, Wordmark } from '../common/Brand';
import { AccessibilityButton } from '../common/AccessibilityPanel';
import { useClock, useSystemChecks, utcTime } from '../common/useSystemChecks';
import './landing.css';

const Backdrop = lazy(() => import('../../scene/Backdrop'));

export function Landing() {
  const checks = useSystemChecks();
  const now = useClock();
  const goTo = useApp((s) => s.goTo);

  const launchPresentation = () => {
    useApp.getState().setPresentation(true);
    useMission.getState().start('presentation');
    goTo('station');
  };

  const ready = checks?.webgl2 !== false;
  // Phones and tablets with no mouse or trackpad can't walk the station, so say so up front.
  const touchOnly =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(pointer: coarse)').matches &&
    !window.matchMedia?.('(any-pointer: fine)').matches;

  return (
    <div className="landing">
      <Suspense fallback={null}>{ready && <Backdrop />}</Suspense>
      <div className="landing-scrim" />

      <header className="landing-top">
        <Wordmark size={17} />
        <span className="landing-top-right">
          <span className="landing-build mono">v0.1 · District build</span>
          <AccessibilityButton />
        </span>
      </header>

      <main className="landing-hero fade-in">
        <p className="overline">Immersive engineering education</p>
        <h1 className="landing-title">ORBITAL</h1>
        <p className="landing-tagline">
          Understand the System. <span>Master the Mission.</span>
        </p>
        <p className="landing-copy">
          Fix a broken base on the Moon with real electrical tools. Every reading comes from a live
          circuit simulation, so the only way to fix it is to understand how circuits work.
        </p>
        <div className="landing-actions">
          <button className="btn btn-primary" onClick={() => goTo('control')} disabled={!ready}>
            Enter Simulation <Icon.Chevron />
          </button>
          <button className="btn btn-secondary" onClick={launchPresentation} disabled={!ready}>
            Quick demo · Mission 01
          </button>
        </div>
        {!ready && (
          <p className="landing-warning">
            <Icon.Warn /> This browser can’t show 3D. Please use Chrome or Edge.
          </p>
        )}
        {ready && touchOnly && (
          <p className="landing-warning">
            <Icon.Warn /> ORBITAL needs a keyboard and mouse. Open this link on a laptop or desktop computer.
          </p>
        )}
      </main>

      <footer className="landing-foot">
        <Readout label="Desktop simulation" value={ready ? 'Active' : 'Unavailable'} state={ready ? 'ok' : 'alarm'} />
        <Readout label="Input" value={checks?.pointerLock ? 'Keyboard + mouse' : 'Checking'} />
        <Readout label="Headset support" value="Coming soon" state="muted" />
        <Readout label="Location" value="Shackleton rim · 89.9° S" />
        <Readout label="Station time" value={utcTime(now)} />
      </footer>
    </div>
  );
}

function Readout({ label, value, state }: { label: string; value: string; state?: 'ok' | 'alarm' | 'muted' }) {
  return (
    <div className="readout">
      <span className="overline">{label}</span>
      <span className={`readout-value mono ${state ?? ''}`}>
        {state && <i className={`dot ${state}`} />}
        {value}
      </span>
    </div>
  );
}
