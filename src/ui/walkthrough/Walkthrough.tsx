import { useEffect, useRef, useState } from 'react';
import { useApp } from '../../state/appStore';
import { useMission } from '../../state/missionStore';
import { linkTerms } from '../common/Glossary';
import { speak, stopSpeaking } from '../../lib/speech';
import { vrWords } from '../../lib/vrWords';
import type { UnderstandingCheck } from '../../missions/types';
import type { TourContext } from './steps';
import { useTour } from './tours';
import './walkthrough.css';

export function useTourContext(): TourContext {
  const screen = useApp((s) => s.screen);
  const overlay = useApp((s) => s.overlay);
  const navMode = useApp((s) => s.navMode);
  const pointerLocked = useApp((s) => s.pointerLocked);
  const meterMode = useMission((s) => s.meter.mode);
  const selected = useMission((s) => s.selected);
  const serviceTarget = useMission((s) => s.serviceTarget);
  const config = useMission((s) => s.snapshot.config);
  const restored = useMission((s) => s.snapshot.status.restored);
  const measurements = useMission((s) => s.measurements);
  const restoredSinceMs = useMission((s) => s.restoredSinceMs);
  const checksPassed = useMission((s) => s.checksPassed);
  const sensors = useMission((s) => s.snapshot.status.sensors);
  const vr = useApp((s) => s.xrActive);
  return { screen, overlay, navMode, pointerLocked, meterMode, selected, serviceTarget, config, restored, measurements, restoredSinceMs, checksPassed, sensors, vr };
}

/**
 * Pulsing outline around the element the judge should click. It follows
 * the element every frame, so it stays put while panels resize or scroll.
 */
function Spotlight({ target }: { target: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const el = document.querySelector(`[data-tour="${target}"]`);
      const b = box.current;
      if (b) {
        const r = el?.getBoundingClientRect();
        if (r && r.width > 0) {
          const pad = 6;
          b.style.display = 'block';
          b.style.left = `${r.left - pad}px`;
          b.style.top = `${r.top - pad}px`;
          b.style.width = `${r.width + pad * 2}px`;
          b.style.height = `${r.height + pad * 2}px`;
        } else {
          b.style.display = 'none';
        }
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [target]);
  // A target below the fold of a scrolling column (a short screen, a big text size) is brought into view once.
  // Only the nearest scrolling column moves; scrollIntoView would also shift hidden-overflow layers like the room view.
  useEffect(() => {
    const id = window.setTimeout(() => {
      const el = document.querySelector(`[data-tour="${target}"]`);
      let column = el?.parentElement;
      while (column && !/(auto|scroll)/.test(getComputedStyle(column).overflowY)) column = column.parentElement;
      if (!el || !column) return;
      const r = el.getBoundingClientRect();
      const c = column.getBoundingClientRect();
      if (r.bottom > c.bottom) column.scrollTop += r.bottom - c.bottom + 12;
      else if (r.top < c.top) column.scrollTop -= c.top - r.top + 12;
    }, 60);
    return () => window.clearTimeout(id);
  }, [target]);
  return <div ref={box} className="tour-spot" data-target={target} aria-hidden="true" />;
}

/**
 * What keeps the walkthrough going: moves on when a step is done, places the
 * 3D marker and reads instructions aloud. It runs on the desktop and in VR,
 * where the cards are drawn in 3D instead (see src/vr/VRTour.tsx).
 */
export function WalkthroughDriver() {
  const step = useMission((s) => s.walkthroughStep);
  const setStep = useMission((s) => s.setWalkthroughStep);
  const setTourBeacon = useApp((s) => s.setTourBeacon);
  const ctx = useTourContext();
  const TOUR = useTour();
  const current = step !== null ? TOUR[step] : undefined;

  // Move on as soon as the current step is done. Re-runs on every state
  // change, so several already-finished steps are skipped in a row.
  useEffect(() => {
    if (step === null || !current?.done?.(ctx)) return;
    setStep(step + 1 < TOUR.length ? step + 1 : null);
  });

  const beacon = current?.beacon?.(ctx) ?? null;
  useEffect(() => {
    setTourBeacon(beacon);
    return () => setTourBeacon(null);
  }, [beacon, setTourBeacon]);

  // Read aloud: speak each new instruction (and what the last step showed) if the player asked for it.
  const readAloud = useApp((s) => s.a11y.readAloud);
  const interruptedNow = ctx.overlay === 'inspect' || ctx.overlay === 'pause';
  const choices = current?.check ? ` Choose: ${current.check.options.map((o) => o.label).join(', or ')}.` : '';
  const said = current && !interruptedNow ? `${(step ?? 0) > 0 ? TOUR[(step ?? 0) - 1]?.result ?? '' : ''} ${current.title}. ${current.text(ctx)}${choices}` : '';
  const spokenText = ctx.vr ? vrWords(said) : said;
  const lastSpoken = useRef('');
  useEffect(() => {
    if (!readAloud || !spokenText || spokenText === lastSpoken.current) return;
    if (ctx.screen !== 'station' || ctx.overlay === 'briefing') return;
    lastSpoken.current = spokenText;
    speak(spokenText, { interrupt: true });
  }, [readAloud, spokenText, ctx.screen, ctx.overlay]);
  useEffect(() => () => stopSpeaking(), []);

  // Steps with a Next button also accept Enter, for when the mouse is captured.
  useEffect(() => {
    if (step === null || !current?.next) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && useApp.getState().overlay !== 'pause') setStep(step + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, current, setStep]);

  return null;
}

/** The desktop walkthrough: the instruction card and the outline around what to click. */
export function Walkthrough() {
  const step = useMission((s) => s.walkthroughStep);
  const ctx = useTourContext();
  const TOUR = useTour();
  const current = step !== null ? TOUR[step] : undefined;
  if (step === null || !current || ctx.overlay === 'briefing' || ctx.screen !== 'station') return null;

  const interrupted = ctx.overlay === 'inspect' || ctx.overlay === 'pause';
  const target = interrupted ? null : current.target?.(ctx) ?? null;

  return (
    <>
      {target && <Spotlight target={target} />}
      {/* In the power panel the card is part of the panel's own layout (see ElectricalPanel), so it covers nothing.
          The pause menu is tall enough to reach under the card, and Resume already says how to carry on. */}
      {ctx.overlay !== 'panel' && ctx.overlay !== 'pause' && <TourCard />}
    </>
  );
}

/**
 * The instruction card. In the room it floats at the top of the screen. In
 * the power panel it is drawn inline, in the panel's top row, so it never
 * covers the diagram, the explanations or the measurements.
 */
export function TourCard({ inline = false }: { inline?: boolean }) {
  const step = useMission((s) => s.walkthroughStep);
  const setStep = useMission((s) => s.setWalkthroughStep);
  const skip = useMission((s) => s.skipWalkthrough);
  const ctx = useTourContext();
  const TOUR = useTour();
  const current = step !== null ? TOUR[step] : undefined;
  if (step === null || !current) return null;

  const interrupted = ctx.overlay === 'inspect' || ctx.overlay === 'pause';
  const previous = step > 0 ? TOUR[step - 1]?.result : undefined;

  return (
    <>
      <div className={`tour ${inline ? 'tour-inline' : 'tour-station'}`} role="status" aria-live="polite">
        <div className="tour-head">
          <span className="overline">Walkthrough · step {step + 1} of {TOUR.length}</span>
          <button className="btn btn-ghost btn-sm" onClick={skip}>Skip</button>
        </div>
        {interrupted ? (
          <p className="tour-text">Close this window to continue the walkthrough.</p>
        ) : (
          <>
            {previous && <p className="tour-result">✓ {previous}</p>}
            <h3 className="tour-title">{current.title}</h3>
            <p className="tour-text">{linkTerms(current.text(ctx))}</p>
            {current.check && <CheckOptions key={current.check.id} check={current.check} />}
            {current.next && (
              <button className="btn btn-primary btn-sm tour-next" onClick={() => setStep(step + 1)}>
                {current.next} <span className="key">Enter</span>
              </button>
            )}
          </>
        )}
        <div className="tour-dots" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${TOUR.length}, 1fr)` }}>
          {TOUR.map((s, i) => <i key={s.id} className={i < step ? 'done' : i === step ? 'now' : ''} />)}
        </div>
      </div>
    </>
  );
}

/** After Skip, one click brings the walkthrough back to the first step still left to do. */
export function ResumeWalkthrough() {
  const skipped = useMission((s) => s.skippedWalkthroughStep !== null);
  const resume = useMission((s) => s.resumeWalkthrough);
  if (!skipped) return null;
  return (
    <button className="btn btn-secondary btn-sm resume-tour" onClick={resume}>
      Turn the walkthrough back on
    </button>
  );
}

/**
 * Answer buttons for an understanding check. A wrong pick explains why and is
 * crossed out, so the player can try again; only the first pick is scored.
 */
function CheckOptions({ check }: { check: UnderstandingCheck }) {
  const answerCheck = useMission((s) => s.answerCheck);
  const [tried, setTried] = useState<number[]>([]);
  const lastWrong = tried.length > 0 ? check.options[tried[tried.length - 1]!] : undefined;
  return (
    <>
      <div className="tour-options" role="group" aria-label={check.prompt}>
        {check.options.map((o, i) => (
          <button
            key={o.label}
            className="btn btn-secondary btn-sm tour-option"
            disabled={tried.includes(i)}
            onClick={() => {
              answerCheck(check.id, o.correct);
              if (!o.correct) setTried((t) => [...t, i]);
            }}
          >
            {o.label}
          </button>
        ))}
      </div>
      {lastWrong && (
        <p className="tour-feedback" role="alert">
          Not quite. {lastWrong.why} Try again.
        </p>
      )}
    </>
  );
}
