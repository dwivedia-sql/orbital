import { useEffect } from 'react';
import { formatDuration } from '../lib/format';
import { SLOTS } from '../missions/powerFailure/station';
import { useApp } from '../state/appStore';
import { useMission } from '../state/missionStore';
import { buzz } from './haptics';
import { Button, C, Card, Label, lineCount, Overline, Rect, useFacingPlacement } from './ui';
import { exitVR } from './xrStore';

const W = 0.98;
const PAD = 0.045;

/**
 * The score, shown in the headset the moment the mission ends, with the
 * lights back on around the player. The full results page (concepts, the
 * repair explained, the transfer questions) is a web page, so "See full
 * results" leaves VR for it.
 */
export function VRResults() {
  const { position, yaw } = useFacingPlacement(1.1, 0.2);
  const report = useMission((s) => s.report);
  const scenario = useMission((s) => s.scenario);
  const guided = useMission((s) => s.guided);
  const checks = useMission((s) => s.checkFirstTry);
  const startedAt = useMission((s) => s.startedAt);
  const completedAt = useMission((s) => s.completedAt);
  // A celebratory double buzz in both hands.
  useEffect(() => {
    buzz('left', 0.6, 80);
    buzz('right', 0.6, 80);
  }, []);
  if (!report) return null;

  const asked = Object.keys(checks).length;
  const right = Object.values(checks).filter(Boolean).length;
  const lede = `The lights, CO₂ scrubber and comms all work again. The problem was a ${scenario.title.toLowerCase()} (${SLOTS[scenario.slot].tag}).`;
  const guidedNote = guided
    ? `${asked > 0 ? `Understanding checks: ${right} of ${asked} right the first time. ` : ''}Walkthrough runs don’t count toward your rank.`
    : null;
  const inner = W - PAD * 2;
  const textW = inner - 0.3;

  let y = PAD + 0.04;
  const titleY = y;
  y += 0.07;
  const ledeY = y;
  y += lineCount(lede, 0.023, textW) * 0.023 * 1.3 + 0.025;
  const linesY = Math.max(y, 0.26);
  const rowH = 0.066;
  y = linesY + report.lines.length * rowH + 0.01;
  const noteY = y;
  if (guidedNote) y += lineCount(guidedNote, 0.019, inner) * 0.019 * 1.3 + 0.02;
  const buttonsY = y;
  const h = buttonsY + 0.07 + PAD;

  const playAgain = () => {
    const m = useMission.getState();
    const wasGuided = m.guided;
    m.start(m.mode);
    m.begin();
    if (wasGuided) m.setWalkthroughStep(1);
    useApp.getState().respawn('start');
  };

  return (
    <Card w={W} h={h} accent={C.ok} position={position} rotation={[0, yaw, 0]} name="vr-results">
      <Overline x={PAD} y={PAD} color={C.ok}>{`Power restored · ${formatDuration((completedAt ?? Date.now()) - startedAt)}`}</Overline>
      <Label x={PAD} y={titleY} size={0.056} font="bold">Mission complete</Label>
      <Label x={PAD} y={ledeY} size={0.023} color={C.text1} maxWidth={textW}>{lede}</Label>

      {/* The score, big, top right. */}
      <Label x={W - PAD - 0.08} y={PAD + 0.03} size={0.12} font="mono" color={C.amber} anchorX="right">{String(report.total)}</Label>
      <Label x={W - PAD - 0.075} y={PAD + 0.1} size={0.03} font="mono" color={C.text2}>/100</Label>
      <Label x={W - PAD} y={PAD + 0.165} size={0.024} font="bold" color={C.amber} anchorX="right">{report.rating}</Label>

      {report.lines.map((line, i) => {
        const ry = linesY + i * rowH;
        const full = line.earned === line.max;
        return (
          <group key={line.id}>
            <Rect x={PAD} y={ry} w={inner} h={rowH - 0.008} color={C.bg2} />
            <Rect x={PAD} y={ry} w={0.006} h={rowH - 0.008} color={full ? C.ok : line.earned > 0 ? C.amber : C.red} />
            <Label x={PAD + 0.02} y={ry + 0.01} size={0.022} font="bold">{line.label}</Label>
            <Label x={PAD + 0.02} y={ry + 0.036} size={0.016} color={C.text1} maxWidth={inner - 0.16}>{line.detail}</Label>
            <Label x={W - PAD - 0.016} y={ry + 0.016} size={0.026} font="mono" anchorX="right" color={full ? C.ok : C.text0}>{`${line.earned}/${line.max}`}</Label>
          </group>
        );
      })}
      {guidedNote && <Label x={PAD} y={noteY} size={0.019} color={C.text1} maxWidth={inner}>{guidedNote}</Label>}

      <Button label="See full results" x={PAD} y={buttonsY} w={0.32} h={0.064} size={0.023} tone="primary" onPress={() => exitVR()} />
      <Button label="Play again" x={PAD + 0.335} y={buttonsY} w={0.22} h={0.064} size={0.023} onPress={playAgain} />
    </Card>
  );
}
