import { useEffect } from 'react';
import { requestPointerLock } from '../../controls/pointerLock';
import { useApp } from '../../state/appStore';
import { Icon } from '../common/Brand';
import { useCard } from './inspectCards';

export function InspectCard() {
  const inspectId = useApp((s) => s.inspectId);
  const card = useCard(inspectId);

  const close = () => {
    useApp.getState().closeOverlay();
    requestPointerLock();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && useApp.getState().closeOverlay();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!card) return null;
  return (
    <div className="overlay-center" onClick={close}>
      <div className={`inspect surface ticked fade-in ${card.locked ? 'locked' : ''}`} role="dialog" aria-label={card.title} onClick={(e) => e.stopPropagation()}>
        <div className="inspect-head">
          <p className="overline">{card.locked && <Icon.Lock width={11} height={11} />} {card.overline}</p>
          <button className="btn btn-ghost btn-sm" onClick={close} aria-label="Close"><Icon.Close /></button>
        </div>
        <h2>{card.title}</h2>
        <div className="inspect-body">
          <p>{card.body}</p>
          {card.inventory && (
            <ul className="inspect-inventory">
              {card.inventory.map(([kind, specs]) => (
                <li key={kind}><span className="overline">{kind}</span><span className="mono">{specs}</span></li>
              ))}
            </ul>
          )}
        </div>
        {card.readouts && (
          <dl className="inspect-readouts">
            {card.readouts.map(([k, v, t]) => (
              <div key={k}>
                <dt className="overline">{k}</dt>
                <dd className={`mono ${t ?? ''}`}>{v}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="inspect-foot">
          <button className="btn btn-secondary btn-sm" onClick={close}>Close <span className="key">Esc</span></button>
        </div>
      </div>
    </div>
  );
}
