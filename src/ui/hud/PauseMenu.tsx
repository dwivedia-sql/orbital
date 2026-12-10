import { useEffect, useRef, useState } from 'react';
import { requestPointerLock } from '../../controls/pointerLock';
import { useApp, type NavMode, type Quality } from '../../state/appStore';
import { useMission } from '../../state/missionStore';
import { submitWorkOrder } from '../panel/ElectricalPanel';
import { GlossaryPanel } from '../common/Glossary';
import { AccessibilityButton } from '../common/AccessibilityPanel';

const QUALITIES: [Quality, string][] = [
  ['high', 'High'],
  ['balanced', 'Balanced'],
  ['performance', 'Performance'],
];

export function PauseMenu() {
  const { closeOverlay, openOverlay, respawn, goTo, quality, setQuality, navMode, setNavMode, travelTo, vr, setVr } = useApp();
  const restored = useMission((s) => s.snapshot.status.restored);
  const openedAt = useRef(performance.now());
  const [glossaryOpen, setGlossaryOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // The Esc that released pointer lock can arrive just after this menu opens; ignore it.
      if (e.key !== 'Escape' || performance.now() - openedAt.current <= 400) return;
      if (document.querySelector('.a11y-panel')) return; // the settings panel closes itself first
      if (document.querySelector('.glossary')) setGlossaryOpen(false);
      else useApp.getState().closeOverlay();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const resume = () => {
    closeOverlay();
    requestPointerLock();
  };

  const resetMission = () => {
    const m = useMission.getState();
    m.restart();
    m.begin();
    respawn('start');
    resume();
  };

  const restartEnvironment = () => {
    respawn('start');
    resume();
  };

  return (
    <div className="overlay-center">
      <div className="pause surface ticked fade-in" role="dialog" aria-label="Pause menu">
        <p className="overline">Mission 01 · Paused</p>
        <div className="pause-actions">
          <button className="btn btn-primary" onClick={resume} autoFocus>Resume</button>
          <button className="btn btn-secondary" onClick={() => openOverlay('panel')}>Open power panel</button>
          <button className="btn btn-secondary" onClick={() => {
            if (navMode === 'click') { closeOverlay(); travelTo('pdu'); } else { respawn('pdu'); resume(); }
          }}>Go to power panel</button>
          <button className="btn btn-secondary" onClick={() => setGlossaryOpen(true)}>Glossary</button>
          <AccessibilityButton className="btn btn-secondary" />
          {restored && <button className="btn btn-secondary" onClick={submitWorkOrder}>Finish mission</button>}
        </div>

        <div className="pause-group">
          <p className="overline">Presenter controls</p>
          <div className="pause-actions two">
            <button className="btn btn-secondary btn-sm" onClick={resetMission}>Reset mission</button>
            <button className="btn btn-secondary btn-sm" onClick={restartEnvironment}>Back to start position</button>
          </div>
        </div>

        <div className="pause-group">
          <p className="overline">Navigation</p>
          <div className="segmented">
            {([['click', 'Click to move'], ['free', 'Free look (WASD)']] as [NavMode, string][]).map(([m, label]) => (
              <button key={m} className={navMode === m ? 'on' : ''} onClick={() => setNavMode(m)}>{label}</button>
            ))}
          </div>
        </div>

        <div className="pause-group">
          <p className="overline">Graphics</p>
          <div className="segmented">
            {QUALITIES.map(([q, label]) => (
              <button key={q} className={quality === q ? 'on' : ''} onClick={() => setQuality(q)}>{label}</button>
            ))}
          </div>
        </div>

        <div className="pause-group">
          <p className="overline">VR mode (optional)</p>
          <div className="segmented">
            <button className={!vr ? 'on' : ''} onClick={() => setVr(false)}>Off</button>
            <button className={vr ? 'on' : ''} onClick={() => setVr(true)}>On</button>
          </div>
          <p className="pause-note dim">Uses a VR headset if one is connected, or a built-in headset emulator if not.</p>
        </div>

        <button className="btn btn-ghost btn-sm pause-exit" onClick={() => goTo('control')}>Quit to Mission Control</button>
      </div>
      {glossaryOpen && <GlossaryPanel onClose={() => setGlossaryOpen(false)} />}
    </div>
  );
}
