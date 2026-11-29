import { requestPointerLock } from '../../controls/pointerLock';
import { useApp } from '../../state/appStore';
import { useMission } from '../../state/missionStore';
import { Icon } from '../common/Brand';
import { linkTerms } from '../common/Glossary';

export function Briefing() {
  const mode = useMission((s) => s.mode);
  const seed = useMission((s) => s.seed);

  const begin = () => {
    useMission.getState().begin();
    useApp.getState().closeOverlay();
    requestPointerLock();
  };

  return (
    <div className="overlay-center">
      <div className="briefing surface ticked fade-in" role="dialog" aria-label="Mission briefing">
        <div className="briefing-head">
          <div>
            <p className="overline briefing-code">Mission 01 · Briefing</p>
            <h2>Power Failure</h2>
          </div>
          <span className="chip chip-plain mono">{mode === 'presentation' ? 'Presentation scenario' : `Training · seed ${seed}`}</span>
        </div>

        <p className="briefing-story">
          {linkTerms(
            'Shackleton-1, Habitat Module B. A power anomaly has darkened the cabin and stalled the CO₂ scrubber. Communications are still up, so the main bus is alive. Find the fault, repair it safely, and prove the repair with measurements.',
          )}
        </p>

        <div className="briefing-grid">
          <div>
            <p className="overline">Method</p>
            <ol className="briefing-steps">
              <li>Go to the power distribution unit on the left wall.</li>
              <li>{linkTerms('Measure. A healthy conductor drops almost no voltage.')}</li>
              <li>Open CB-1 before you replace anything.</li>
              <li>Re-energize, verify with a reading, submit.</li>
            </ol>
          </div>
          <div>
            <p className="overline">Controls</p>
            <dl className="briefing-keys">
              <dt><span className="key">W</span><span className="key">A</span><span className="key">S</span><span className="key">D</span></dt><dd>Move</dd>
              <dt><span className="key">Mouse</span></dt><dd>Look around</dd>
              <dt><span className="key">E</span> / click</dt><dd>Interact with what the crosshair is on</dd>
              <dt><span className="key">Esc</span></dt><dd>Release mouse · menu</dd>
              <dt><span className="key">H</span></dt><dd>Hint (costs 2 points)</dd>
            </dl>
          </div>
        </div>

        <div className="briefing-foot">
          <span className="dim">Hover any underlined term for a definition. Every reading is computed live; nothing is scripted.</span>
          <button className="btn btn-primary" onClick={begin} autoFocus>
            Begin mission <Icon.Chevron />
          </button>
        </div>
      </div>
    </div>
  );
}
