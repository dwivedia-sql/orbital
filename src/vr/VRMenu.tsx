import { useApp } from '../state/appStore';
import { useMission } from '../state/missionStore';
import { scoreWorkOrder } from '../ui/panel/ElectricalPanel';
import { Button, C, Card, Label, Overline, useFacingPlacement } from './ui';
import { exitVR } from './xrStore';

/**
 * The pause menu in VR, opened and closed with the Y button. The same
 * choices as the desktop menu, minus the settings a headset does not need.
 */
export function VRMenu() {
  const { position, yaw } = useFacingPlacement(0.85, 0.18);
  const restored = useMission((s) => s.snapshot.status.restored);
  const skipped = useMission((s) => s.skippedWalkthroughStep !== null);
  const number = useMission((s) => s.def.number);
  const app = useApp.getState;
  const close = () => app().closeOverlay();
  const W = 0.52;
  const PAD = 0.035;
  const bw = W - PAD * 2;
  const half = (bw - 0.012) / 2;
  const rows: [string, () => void, 'primary' | 'secondary'][] = [
    ['Resume', close, 'primary'],
    ['Open power panel', () => app().openOverlay('panel'), 'secondary'],
    ['Get a hint', () => { useMission.getState().requestHint(); close(); }, 'secondary'],
    ...(skipped ? [['Turn the walkthrough back on', () => { useMission.getState().resumeWalkthrough(); close(); }, 'secondary'] as [string, () => void, 'secondary']] : []),
    ...(restored ? [['Finish mission', () => { if (scoreWorkOrder()) close(); }, 'secondary'] as [string, () => void, 'secondary']] : []),
  ];
  let y = 0.085;
  const buttons = rows.map(([label, onPress, tone]) => {
    const b = <Button key={label} label={label} x={PAD} y={y} w={bw} h={0.062} size={0.022} tone={tone} onPress={onPress} />;
    y += 0.072;
    return b;
  });
  const presenterY = y + 0.02;
  const exitY = presenterY + 0.035 + 0.06;
  const h = exitY + 0.062 + 0.05 + PAD;

  return (
    <Card w={W} h={h} accent={C.amber} position={position} rotation={[0, yaw, 0]} name="vr-menu">
      <Overline x={PAD} y={PAD}>{`Mission ${number} · Paused`}</Overline>
      {buttons}
      <Overline x={PAD} y={presenterY} size={0.017}>Presenter controls</Overline>
      <Button
        label="Reset mission"
        x={PAD}
        y={presenterY + 0.03}
        w={half}
        h={0.05}
        size={0.018}
        onPress={() => {
          const m = useMission.getState();
          m.restart();
          m.begin();
          app().respawn('start');
          close();
        }}
      />
      <Button label="Back to start position" x={PAD + half + 0.012} y={presenterY + 0.03} w={half} h={0.05} size={0.018} onPress={() => { app().respawn('start'); close(); }} />
      <Button label="Exit VR" x={PAD} y={exitY} w={bw} h={0.062} size={0.022} tone="danger" onPress={() => exitVR()} />
      <Label x={PAD} y={exitY + 0.078} size={0.016} color={C.text2}>Press Y to open or close this menu.</Label>
    </Card>
  );
}
