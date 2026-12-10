import { useEffect } from 'react';
import { StationCanvas } from '../../scene/StationCanvas';
import { useApp, type Overlay } from '../../state/appStore';
import { useMission } from '../../state/missionStore';
import { Briefing } from '../hud/Briefing';
import { Hud } from '../hud/Hud';
import { InspectCard } from '../hud/InspectCard';
import { PauseMenu } from '../hud/PauseMenu';
import { ElectricalPanel } from '../panel/ElectricalPanel';
import { Walkthrough, WalkthroughDriver } from '../walkthrough/Walkthrough';
import { Announcer } from '../hud/Announcer';
import '../hud/hud.css';

/**
 * While the headset is on, the web page overlays are hidden: a headset
 * cannot show them, and the VR versions are drawn in 3D instead. On the
 * emulator the page stays visible, so this bar offers a way back.
 */
function VRBar() {
  const emulator = useApp((s) => s.xrAvailability === 'emulator');
  return (
    <div className="vr-bar surface">
      <span className="overline">In VR{emulator ? ' · emulator' : ''}</span>
      {emulator && (
        <span className="dim">Use the emulator controls to move the headset and controllers. Point a controller and pull its trigger to use things.</span>
      )}
      <button className="btn btn-secondary btn-sm" onClick={() => void import('../../vr/xrStore').then((m) => m.exitVR())}>
        Exit VR
      </button>
    </div>
  );
}

export default function Station() {
  const overlay = useApp((s) => s.overlay);
  const xr = useApp((s) => s.xrActive);

  useEffect(() => {
    // Every visit to the station starts at the door, whatever happened last time.
    useApp.getState().respawn('start');
    if (useMission.getState().phase === 'briefing') useApp.getState().openOverlay('briefing');

    // Life-support environment advances in real time while the mission runs.
    let last = performance.now();
    const tick = window.setInterval(() => {
      const now = performance.now();
      useMission.getState().tickEnvironment((now - last) / 1000);
      last = now;
    }, 500);

    // Presentation shortcut: P opens the power panel from anywhere.
    const onKey = (e: KeyboardEvent) => {
      const app = useApp.getState();
      if (e.code === 'KeyP' && app.presentation && app.overlay === null && useMission.getState().phase === 'active') {
        app.openOverlay('panel');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearInterval(tick);
      window.removeEventListener('keydown', onKey);
      // Leaving the station ends any VR session, so a headset never keeps
      // showing a scene that no longer exists.
      if (useApp.getState().xrActive) void import('../../vr/xrStore').then((m) => m.exitVR());
    };
  }, []);

  // A mission finished in VR shows its score in the headset. Leaving VR
  // (from there, or from the emulator's Exit VR) goes on to the full results.
  const complete = useMission((s) => s.phase === 'complete');
  useEffect(() => {
    if (complete && !xr) useApp.getState().goTo('debrief');
  }, [complete, xr]);

  return (
    <div className="station">
      <StationCanvas />
      {xr ? <VRBar /> : <StationOverlays overlay={overlay} />}
      {/* These run in VR too: the walkthrough keeps moving on, and screen
          readers and read-aloud keep announcing readings and hints. */}
      <WalkthroughDriver />
      <Announcer />
    </div>
  );
}

function StationOverlays({ overlay }: { overlay: Overlay }) {
  return (
    <>
      <Hud />
      {overlay === 'briefing' && <Briefing />}
      {overlay === 'panel' && <ElectricalPanel />}
      {overlay === 'inspect' && <InspectCard />}
      {overlay === 'pause' && <PauseMenu />}
      <Walkthrough />
    </>
  );
}
