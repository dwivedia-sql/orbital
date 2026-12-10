import { useState } from 'react';
import { requestPointerLock } from '../../controls/pointerLock';
import { useApp } from '../../state/appStore';
import { useMission } from '../../state/missionStore';
import { Icon } from '../common/Brand';
import { linkTerms } from '../common/Glossary';
import { AccessibilityButton } from '../common/AccessibilityPanel';
import { modeName } from '../common/modeName';

export function Briefing() {
  const mode = useMission((s) => s.mode);
  const seed = useMission((s) => s.seed);
  const scenarioId = useMission((s) => s.scenario.id);
  const presentationScenarioId = useMission((s) => s.def.presentationScenarioId);
  // The walkthrough is Learn mode only. Practice promises no step-by-step help, even when
  // its random pick happens to be the same fault the walkthrough is written for.
  const canGuide = mode === 'presentation' && scenarioId === presentationScenarioId;
  const [guided, setGuided] = useState(canGuide);
  const navMode = useApp((s) => s.navMode);
  const setNavMode = useApp((s) => s.setNavMode);

  const begin = () => {
    useMission.getState().begin();
    useApp.getState().closeOverlay();
    if (guided && canGuide) {
      // The first step has a button to click, so leave the mouse free.
      useMission.getState().setWalkthroughStep(0);
    } else {
      requestPointerLock();
    }
  };

  return (
    <div className="overlay-center">
      <div className="briefing surface ticked fade-in" role="dialog" aria-label="Mission briefing">
        <div className="briefing-head">
          <div>
            <p className="overline briefing-code">Mission 01 · Briefing</p>
            <h2>Power Failure</h2>
          </div>
          <span className="chip chip-plain mono">{modeName(mode)}{mode === 'training' ? ` · seed ${seed}` : ''}</span>
        </div>

        <p className="briefing-story">
          {linkTerms(
            'Habitat B is losing power. The lights are out and the CO₂ scrubber has stopped. Comms still work, so the battery is fine. Find the broken part, replace it, and prove it works.',
          )}
        </p>

        <div className="briefing-grid">
          <div>
            <p className="overline">Steps</p>
            <ol className="briefing-steps">
              <li>Go to the power panel on the left wall.</li>
              <li>{linkTerms('Measure voltage across each part. A good part shows almost 0 V; the broken one shows a lot.')}</li>
              <li>Turn off the main breaker before you replace anything.</li>
              <li>Turn the main breaker back on, measure Point 7, and click Finish mission.</li>
            </ol>
          </div>
          <div>
            <p className="overline">How do you want to move?</p>
            <div className="briefing-nav" role="radiogroup" aria-label="Navigation">
              <button role="radio" aria-checked={navMode === 'click'} className={navMode === 'click' ? 'on' : ''} onClick={() => setNavMode('click')}>
                <strong>Click to move</strong>
                <span>Click something to walk to it. Drag to look around. Easiest option.</span>
              </button>
              <button role="radio" aria-checked={navMode === 'free'} className={navMode === 'free' ? 'on' : ''} onClick={() => setNavMode('free')}>
                <strong>Free look</strong>
                <span>WASD to walk, mouse to look. Like a video game.</span>
              </button>
            </div>
            <dl className="briefing-keys">
              {navMode === 'free' && (
                <>
                  <dt><span className="key">W</span><span className="key">A</span><span className="key">S</span><span className="key">D</span></dt><dd>Move</dd>
                  <dt><span className="key">E</span> / click</dt><dd>Interact with what the crosshair is on</dd>
                </>
              )}
              <dt><span className="key">Esc</span></dt><dd>Menu</dd>
              <dt><span className="key">H</span></dt><dd>Hint (costs 2 points)</dd>
            </dl>
          </div>
        </div>

        {canGuide && (
          <label className="briefing-guide">
            <input type="checkbox" checked={guided} onChange={(e) => setGuided(e.target.checked)} />
            <span>
              <strong>Guided walkthrough</strong>
              <span className="dim">Step-by-step help that shows you exactly what to click. Recommended the first time.</span>
            </span>
          </label>
        )}

        <div className="briefing-foot">
          <span className="briefing-foot-left">
            <AccessibilityButton className="btn btn-secondary btn-sm" />
            <span className="dim">Hover over underlined words to see what they mean.</span>
          </span>
          <button className="btn btn-primary" onClick={begin} autoFocus>
            Start mission <Icon.Chevron />
          </button>
        </div>
      </div>
    </div>
  );
}
