import { XRSpace, useXRInputSourceState } from '@react-three/xr';
import { useEffect, useState } from 'react';
import { LOAD_STATE_LABEL } from '../missions/engine/simulate';
import { useApp } from '../state/appStore';
import { SAFE_CABIN_C } from '../missions/engine/cabin';
import { CO2, useMission } from '../state/missionStore';
import { nextStep } from '../ui/common/nextStep';
import { loadTone, panelLoads } from '../ui/panel/ElectricalPanel';
import { useObjectives } from '../ui/panel/MissionLog';
import { useTour } from '../ui/walkthrough/tours';
import { Button, C, Card, Label, lineCount, Overline, Rect } from './ui';

/**
 * The wrist computer: a small screen above the left controller that answers
 * "what now?" without opening anything. It shows the next step (or the
 * walkthrough step), a hint when one is asked for, and the station's vital
 * signs, plus a one-press trip to the power panel.
 *
 * It rides on the left controller, so it moves with the hand: raise it to
 * read, lower it to get it out of the way. While the power panel, menu or a
 * card is open, those show the same things, so the wrist steps aside.
 */
export function VRWrist() {
  const left = useXRInputSourceState('controller', 'left');
  const overlay = useApp((s) => s.overlay);
  // The pointing pose: -Z is where the controller points, +Y is its top.
  const space = left?.inputSource.targetRaySpace;
  if (!space || overlay !== null) return null;
  return (
    <XRSpace space={space}>
      {/* Just above the controller, tipped back toward the eyes, about 18 cm wide. */}
      <group position={[0, 0.06, 0.03]} rotation={[-0.5, 0, 0]} scale={0.72}>
        <WristCard />
      </group>
    </XRSpace>
  );
}

const W = 0.25;
const PAD = 0.012;
const TONE_COLOR = { ok: C.ok, caution: C.amber, alarm: C.red, muted: C.text2 } as const;

/** Hints stay on the wrist for 12 seconds, as on the desktop HUD. */
function useFreshHint() {
  const hint = useMission((s) => s.currentHint);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!hint) return;
    setShown(true);
    const id = window.setTimeout(() => setShown(false), 12000);
    return () => window.clearTimeout(id);
  }, [hint]);
  return shown ? hint : null;
}

function WristCard() {
  const objectives = useObjectives();
  const status = useMission((s) => s.snapshot.status);
  const breakerOn = status.energized;
  const station = useMission((s) => s.def.station);
  const co2 = useMission((s) => s.co2ppm);
  const tempC = useMission((s) => s.cabinTempC);
  const sensors = station.sensors ?? [];
  const tourStep = useMission((s) => s.walkthroughStep);
  const TOUR = useTour();
  const hint = useFreshHint();
  const panelHow = useMission((s) => s.def.panelHow);
  const step = nextStep(objectives, { how: panelHow, where: 'room', navMode: 'click', breakerOn, vr: true });
  const touring = tourStep !== null && TOUR[tourStep] !== undefined;
  const inner = W - PAD * 2;

  let y = PAD;
  const heading = touring ? `Walkthrough · step ${tourStep + 1} of ${TOUR.length}` : `Next step · ${step.number} of ${step.total}`;
  const what = touring ? TOUR[tourStep]!.title : step.what;
  const body = hint ? hint.text : touring ? 'Follow the walkthrough card.' : step.how;
  const whatY = y + 0.02;
  // A hint gets its own small heading above it.
  const bodyY = whatY + lineCount(what, 0.017, inner) * 0.017 * 1.3 + (hint ? 0.026 : 0.008);
  const bodyLines = lineCount(body, 0.0125, inner - (hint ? 0.012 : 0));
  y = bodyY + bodyLines * 0.0125 * 1.3 + 0.012;
  const statusY = y;
  y += 0.05;
  const buttonsY = y;
  y += 0.038;
  const footerY = y;
  const h = footerY + 0.02 + PAD;

  return (
    <Card w={W} h={h} accent={hint ? C.amber : C.line} name="vr-wrist">
      <Overline x={PAD} y={PAD} size={0.0115} color={C.amber}>{heading}</Overline>
      <Label x={PAD} y={whatY} size={0.017} font="bold" maxWidth={inner}>{what}</Label>
      {hint ? (
        <>
          <Rect x={PAD} y={bodyY - 0.004} w={0.004} h={bodyLines * 0.0125 * 1.3 + 0.006} color={C.amber} />
          <Overline x={PAD + 0.012} y={bodyY - 0.017} size={0.0095} color={C.amber}>Hint · −2</Overline>
          <Label x={PAD + 0.012} y={bodyY} size={0.0125} color={C.amber} maxWidth={inner - 0.012}>{hint.text}</Label>
        </>
      ) : (
        <Label x={PAD} y={bodyY} size={0.0125} color={C.text1} maxWidth={inner}>{body}</Label>
      )}

      {/* Vital signs: main bus, cabin CO2 and each piece of equipment. */}
      <Rect x={PAD} y={statusY} w={inner} h={0.042} color={C.bg2} />
      <Label x={PAD + 0.008} y={statusY + 0.006} size={0.0105} font="mono" color={C.text1}>{`BUS ${status.busVolts.toFixed(1)} V`}</Label>
      {sensors.length > 0 ? (
        <Label x={PAD + 0.008} y={statusY + 0.023} size={0.0105} font="mono" color={tempC > SAFE_CABIN_C.max || tempC < SAFE_CABIN_C.min ? C.red : C.text1}>
          {`ROOM ${tempC.toFixed(1)} C`}
        </Label>
      ) : (
        <Label x={PAD + 0.008} y={statusY + 0.023} size={0.0105} font="mono" color={co2 >= CO2.alarm ? C.red : co2 > 4000 ? C.amber : C.text1}>
          {`CO2 ${Math.round(co2)} ppm`}
        </Label>
      )}
      {/* What each sensor reads, beside the room thermometer: the comparison Mission 02 is about. */}
      {sensors.map((sensor, i) => {
        const value = status.sensors[sensor.id]?.value;
        const x = PAD + 0.085 + (station.loadIds.length + i) * 0.052;
        return (
          <group key={sensor.id}>
            <Rect x={x} y={statusY + 0.008} w={0.004} h={0.026} color={C.amber} />
            <Label x={x + 0.008} y={statusY + 0.007} size={0.0095} font="bold">{sensor.label}</Label>
            <Label x={x + 0.008} y={statusY + 0.023} size={0.0085} font="mono" color={value === null ? C.red : C.text1}>
              {value === null || value === undefined ? 'FAULT' : `${value.toFixed(1)} C`}
            </Label>
          </group>
        );
      })}
      {panelLoads(station).map(([id, name], i) => {
        const tone = TONE_COLOR[loadTone(status.loads[id]!.state, breakerOn)];
        const x = PAD + 0.085 + i * 0.052;
        return (
          <group key={id}>
            <Rect x={x} y={statusY + 0.008} w={0.004} h={0.026} color={tone} />
            <Label x={x + 0.008} y={statusY + 0.007} size={0.0095} font="bold">{name}</Label>
            <Label x={x + 0.008} y={statusY + 0.023} size={0.0085} font="cond" color={tone}>{LOAD_STATE_LABEL[status.loads[id]!.state].toUpperCase()}</Label>
          </group>
        );
      })}

      <Button
        label="Take me there"
        id="wrist:goto"
        tour="goto-pdu"
        x={PAD}
        y={buttonsY}
        w={0.13}
        h={0.03}
        size={0.012}
        tone="primary"
        onPress={() => useApp.getState().respawn('pdu')}
      />
      <Button label="Hint" id="wrist:hint" x={PAD + 0.138} y={buttonsY} w={0.086} h={0.03} size={0.012} onPress={() => useMission.getState().requestHint()} />
      <Label x={PAD} y={footerY} size={0.0098} font="mono" color={C.text2}>A Next   B Hint   Y Menu</Label>
    </Card>
  );
}
