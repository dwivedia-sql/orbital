import { useEffect } from 'react';
import { StationCanvas } from '../../scene/StationCanvas';
import { useApp } from '../../state/appStore';
import { useMission } from '../../state/missionStore';
import { Briefing } from '../hud/Briefing';
import { Hud } from '../hud/Hud';
import { InspectCard } from '../hud/InspectCard';
import { PauseMenu } from '../hud/PauseMenu';
import { ElectricalPanel } from '../panel/ElectricalPanel';
import { Walkthrough } from '../walkthrough/Walkthrough';
import { Announcer } from '../hud/Announcer';
import '../hud/hud.css';

export default function Station() {
  const overlay = useApp((s) => s.overlay);

  useEffect(() => {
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
    };
  }, []);

  return (
    <div className="station">
      <StationCanvas />
      <Hud />
      {overlay === 'briefing' && <Briefing />}
      {overlay === 'panel' && <ElectricalPanel />}
      {overlay === 'inspect' && <InspectCard />}
      {overlay === 'pause' && <PauseMenu />}
      <Walkthrough />
      <Announcer />
    </div>
  );
}
