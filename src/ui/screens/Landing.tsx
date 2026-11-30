import { lazy, Suspense } from 'react';
import { useApp } from '../../state/appStore';
import { useMission } from '../../state/missionStore';
import { Icon, Wordmark } from '../common/Brand';
import { AccessibilityButton } from '../common/AccessibilityPanel';
import { useSystemChecks } from '../common/useSystemChecks';
import './landing.css';

const Backdrop = lazy(() => import('../../scene/Backdrop'));

export function Landing() {
  const checks = useSystemChecks();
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
        <h1 className="landing-title">ORBITAL</h1>
        <p className="landing-tagline">Practice finding and fixing electrical faults.</p>
        <p className="landing-copy">
          Part of a base on the Moon has lost power. Use a multimeter and the circuit diagram to find
          the broken part, then replace it safely. A circuit simulator calculates every reading.
        </p>
        <div className="landing-actions">
          <button className="btn btn-primary" onClick={launchPresentation} disabled={!ready}>
            Play Mission 1 <Icon.Chevron />
          </button>
          <button className="btn btn-secondary" onClick={() => goTo('control')} disabled={!ready}>
            Mission menu
          </button>
        </div>
        <p className="landing-first dim">New here? Click Play Mission 1. It shows you every step.</p>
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
    </div>
  );
}
