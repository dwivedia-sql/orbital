import { useEffect, useRef, useState } from 'react';
import { speak, speechAvailable } from '../../lib/speech';
import { useApp, type A11ySettings, type TextSize } from '../../state/appStore';
import { Icon } from './Brand';

const TEXT_SIZES: [TextSize, string][] = [
  ['normal', 'Normal'],
  ['large', 'Large'],
  ['xl', 'Extra large'],
];

const TOGGLES: { key: keyof A11ySettings; label: string; help: string }[] = [
  { key: 'highContrast', label: 'High contrast', help: 'Brighter text and stronger outlines.' },
  { key: 'readableFont', label: 'Easy-read font', help: 'A font designed so similar letters are easy to tell apart.' },
  { key: 'colorSafe', label: 'Color-blind friendly colors', help: 'Blue, orange and purple instead of green, amber and red.' },
  { key: 'reduceMotion', label: 'Reduce motion and flashing', help: 'Stops flickering lights, blinking and bobbing.' },
  { key: 'readAloud', label: 'Read instructions aloud', help: 'Speaks walkthrough steps, hints and explanations.' },
];

/** Accessibility settings. Opened from the landing page, Mission Control, the briefing and the pause menu. */
export function AccessibilityPanel({ onClose }: { onClose: () => void }) {
  const a11y = useApp((s) => s.a11y);
  const setA11y = useApp((s) => s.setA11y);
  const canSpeak = speechAvailable();
  const dialog = useRef<HTMLDivElement>(null);

  // Move keyboard and screen-reader focus into the dialog when it opens.
  useEffect(() => dialog.current?.focus(), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="glossary-backdrop" onClick={onClose}>
      <div ref={dialog} tabIndex={-1} className="a11y-panel surface ticked" role="dialog" aria-modal="true" aria-label="Accessibility settings" onClick={(e) => e.stopPropagation()}>
        <div className="section-title">
          <span className="overline a11y-title"><Icon.Access width={14} height={14} /> Accessibility</span>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close accessibility settings"><Icon.Close /></button>
        </div>

        <div className="a11y-body">
          <div className="a11y-row">
            <span className="a11y-label" id="a11y-text-size">Text size</span>
            <div className="segmented" role="radiogroup" aria-labelledby="a11y-text-size">
              {TEXT_SIZES.map(([size, label]) => (
                <button key={size} role="radio" aria-checked={a11y.textSize === size} className={a11y.textSize === size ? 'on' : ''} onClick={() => setA11y({ textSize: size })}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          {TOGGLES.map((t) => {
            const disabled = t.key === 'readAloud' && !canSpeak;
            const on = Boolean(a11y[t.key]);
            return (
              <div key={t.key} className="a11y-row">
                <span>
                  <span className="a11y-label">{t.label}</span>
                  <span className="a11y-help">{disabled ? 'Not available in this browser.' : t.help}</span>
                </span>
                <button
                  role="switch"
                  aria-checked={on}
                  aria-label={t.label}
                  disabled={disabled}
                  className={`a11y-switch ${on ? 'on' : ''}`}
                  onClick={() => {
                    setA11y({ [t.key]: !on });
                    if (t.key === 'readAloud' && !on) speak('Reading aloud is on.', { interrupt: true });
                  }}
                >
                  <i />
                </button>
              </div>
            );
          })}

          <LookSpeed value={a11y.lookSpeed} onChange={(lookSpeed) => setA11y({ lookSpeed })} />

          <div className="a11y-notes">
            <p><strong>Keyboard:</strong> Tab moves between controls and Enter presses them. Choose <em>Click to move</em> in the briefing to play without aiming the mouse.</p>
            <p><strong>Screen readers:</strong> every measurement and important event is announced automatically.</p>
          </div>
        </div>

        <div className="a11y-foot">
          <span className="dim">Saved on this computer.</span>
          <button className="btn btn-primary btn-sm" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}

function LookSpeed({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [draft, setDraft] = useState(value);
  return (
    <div className="a11y-row">
      <label className="a11y-label" htmlFor="a11y-look">Look speed</label>
      <span className="a11y-slider">
        <input
          id="a11y-look"
          type="range"
          min={0.4}
          max={2}
          step={0.1}
          value={draft}
          onChange={(e) => setDraft(Number(e.target.value))}
          onPointerUp={() => onChange(draft)}
          onKeyUp={() => onChange(draft)}
          onBlur={() => onChange(draft)}
        />
        <span className="mono">{draft.toFixed(1)}×</span>
      </span>
    </div>
  );
}

/** The button that opens the panel; each screen keeps its own open/closed state. */
export function AccessibilityButton({ className = 'btn btn-ghost btn-sm' }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={className} onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Icon.Access width={15} height={15} /> Accessibility
      </button>
      {open && <AccessibilityPanel onClose={() => setOpen(false)} />}
    </>
  );
}
