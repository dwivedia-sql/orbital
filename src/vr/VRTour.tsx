import { useFrame, useThree } from '@react-three/fiber';
import { useRef, useState, type ComponentProps, type ReactNode } from 'react';
import * as THREE from 'three';
import type { UnderstandingCheck } from '../missions/powerFailure/checks';
import { useMission } from '../state/missionStore';
import { useTour } from '../ui/walkthrough/tours';
import { useTourContext } from '../ui/walkthrough/Walkthrough';
import { TourTargetContext } from './tourTarget';
import { Button, C, Card, Label, lineCount, Overline, Rect } from './ui';

/**
 * The guided walkthrough in VR. The steps, their wording and the
 * understanding checks are the desktop's (src/ui/walkthrough/steps.ts); only
 * the drawing differs. The walkthrough's progress is driven by
 * WalkthroughDriver, which keeps running while the headset is on.
 */

const PAD = 0.03;
const LINE = 1.3;

/** Shares the walkthrough's current target with every VR button and the diagram. */
export function TourTargetProvider({ children }: { children: ReactNode }) {
  const step = useMission((s) => s.walkthroughStep);
  const ctx = useTourContext();
  const TOUR = useTour();
  const current = step !== null ? TOUR[step] : undefined;
  const interrupted = ctx.overlay === 'inspect' || ctx.overlay === 'pause';
  const target = current && !interrupted ? current.target?.(ctx) ?? null : null;
  return <TourTargetContext.Provider value={target}>{children}</TourTargetContext.Provider>;
}

/**
 * The walkthrough card. `align="top"` hangs it from its top edge, so it can
 * line up with the top of the power panel whatever its height.
 */
export function VRTourCard({ w, align = 'center', ...group }: { w: number; align?: 'top' | 'center' } & ComponentProps<'group'>) {
  const step = useMission((s) => s.walkthroughStep);
  const setStep = useMission((s) => s.setWalkthroughStep);
  const skip = useMission((s) => s.skipWalkthrough);
  const ctx = useTourContext();
  const TOUR = useTour();
  const current = step !== null ? TOUR[step] : undefined;
  if (step === null || !current) return null;

  const inner = w - PAD * 2;
  const interrupted = ctx.overlay === 'inspect' || ctx.overlay === 'pause';
  const previous = step > 0 ? TOUR[step - 1]?.result : undefined;
  const text = current.text(ctx);

  // Stack the pieces top to bottom, estimating how far each one wraps.
  const items: ReactNode[] = [];
  let y = PAD + 0.052;
  if (interrupted) {
    items.push(<Label key="wait" x={PAD} y={y} size={0.023} color={C.text1} maxWidth={inner}>Close this window to continue the walkthrough.</Label>);
    y += lineCount('Close this window to continue the walkthrough.', 0.023, inner) * 0.023 * LINE + 0.02;
  } else {
    if (previous) {
      items.push(<Rect key="prev-bar" x={PAD} y={y - 0.004} w={0.005} h={lineCount(previous, 0.019, inner - 0.02) * 0.019 * LINE + 0.006} color={C.ok} />);
      items.push(<Label key="prev" x={PAD + 0.016} y={y} size={0.019} color={C.ok} maxWidth={inner - 0.02}>{previous}</Label>);
      y += lineCount(previous, 0.019, inner - 0.02) * 0.019 * LINE + 0.022;
    }
    items.push(<Label key="title" x={PAD} y={y} size={0.032} font="bold" maxWidth={inner}>{current.title}</Label>);
    y += lineCount(current.title, 0.032, inner) * 0.032 * LINE + 0.012;
    items.push(<Label key="text" x={PAD} y={y} size={0.023} color={C.text1} maxWidth={inner}>{text}</Label>);
    y += lineCount(text, 0.023, inner) * 0.023 * LINE + 0.022;
    if (current.check) {
      const height = checkHeight(current.check, inner);
      items.push(<CheckOptions key={current.check.id} check={current.check} x={PAD} y={y} w={inner} />);
      y += height;
    }
    if (current.next) {
      items.push(
        <Button key="next" id="tour-next" label={`${current.next}   ·   A`} x={PAD} y={y} w={0.3} h={0.06} size={0.022} tone="primary" onPress={() => setStep(step + 1)} />,
      );
      y += 0.078;
    }
  }
  const dotW = inner / TOUR.length;
  items.push(
    <group key="dots">
      {TOUR.map((s, i) => (
        <Rect key={s.id} x={PAD + i * dotW} y={y} w={dotW - 0.004} h={0.008} color={i < step ? C.ok : i === step ? C.amber : C.bg4} />
      ))}
    </group>,
  );
  const h = y + 0.008 + PAD;

  return (
    <group {...group}>
      <Card w={w} h={h} accent={C.amber} position={[0, align === 'top' ? -h / 2 : 0, 0]} name="vr-tour">
        <Overline x={PAD} y={PAD} color={C.amber}>{`Walkthrough · step ${step + 1} of ${TOUR.length}`}</Overline>
        <Button label="Skip" id="tour-skip" x={w - PAD - 0.11} y={PAD - 0.01} w={0.11} h={0.044} size={0.019} onPress={skip} />
        {items}
      </Card>
    </group>
  );
}

const OPTION_H = 0.058;
const feedbackFor = (check: UnderstandingCheck, i: number) => `Not quite. ${check.options[i]!.why} Try again.`;

/** Room for the answers, plus the longest "not quite" explanation, so the card does not jump. */
function checkHeight(check: UnderstandingCheck, w: number): number {
  const longest = Math.max(...check.options.map((o, i) => (o.correct ? 0 : lineCount(feedbackFor(check, i), 0.019, w))));
  return check.options.length * (OPTION_H + 0.01) + 0.01 + longest * 0.019 * LINE + 0.022;
}

/**
 * The answers to an understanding check. As on the desktop, a wrong pick is
 * explained and crossed out so the player can try again; only the first
 * pick counts toward the score.
 */
function CheckOptions({ check, x, y, w }: { check: UnderstandingCheck; x: number; y: number; w: number }) {
  const answerCheck = useMission((s) => s.answerCheck);
  const [tried, setTried] = useState<number[]>([]);
  const last = tried.length > 0 ? tried[tried.length - 1]! : null;
  return (
    <group>
      {check.options.map((o, i) => (
        <Button
          key={o.label}
          id={`check:${check.id}:${i}`}
          label={o.label}
          x={x}
          y={y + i * (OPTION_H + 0.01)}
          w={w}
          h={OPTION_H}
          size={0.021}
          disabled={tried.includes(i)}
          onPress={() => {
            answerCheck(check.id, o.correct);
            if (!o.correct) setTried((t) => [...t, i]);
          }}
        />
      ))}
      {last !== null && (
        <Label x={x} y={y + check.options.length * (OPTION_H + 0.01) + 0.01} size={0.019} color={C.amber} maxWidth={w}>
          {feedbackFor(check, last)}
        </Label>
      )}
    </group>
  );
}

const head = new THREE.Vector3();
const look = new THREE.Vector3();
const goal = new THREE.Vector3();

/**
 * The walkthrough card while walking around the room. It sits a little
 * below eye level and follows lazily: it stays put while the player looks
 * around, and only glides back in front once they have turned or walked well
 * away from it, which is far more comfortable than a card stuck to the face.
 */
export function RoomTourCard() {
  const group = useRef<THREE.Group>(null);
  const camera = useThree((s) => s.camera);
  const state = useRef({ placed: false, following: false, yaw: 0 });
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    camera.getWorldPosition(head);
    camera.getWorldDirection(look);
    const yaw = Math.atan2(-look.x, -look.z);
    goal.set(head.x - Math.sin(yaw) * 1.05, head.y - 0.14, head.z - Math.cos(yaw) * 1.05);
    const s = state.current;
    const turn = Math.atan2(Math.sin(yaw - s.yaw), Math.cos(yaw - s.yaw));
    if (!s.placed) {
      g.position.copy(goal);
      s.yaw = yaw;
      s.placed = true;
    } else {
      const away = g.position.distanceTo(goal);
      if (Math.abs(turn) > 0.6 || away > 0.6) s.following = true;
      if (s.following) {
        const k = 1 - Math.exp(-Math.min(dt, 0.1) * 4);
        g.position.lerp(goal, k);
        s.yaw += turn * k;
        if (away < 0.03 && Math.abs(turn) < 0.03) s.following = false;
      }
    }
    g.rotation.set(-0.2, s.yaw, 0, 'YXZ');
  });
  return (
    <group ref={group}>
      <VRTourCard w={0.62} align="top" />
    </group>
  );
}
