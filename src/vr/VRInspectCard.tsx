import { useApp } from '../state/appStore';
import { useCard } from '../ui/hud/inspectCards';
import { Button, C, Card, Label, Overline, Rect, useFacingPlacement } from './ui';

const W = 0.62;
const PAD = 0.04;
const TONE_COLOR = { ok: C.ok, caution: C.amber, alarm: C.red } as const;

/** The "Look closer" card, floating in front of the player. Same words as the desktop card. */
export function VRInspectCard() {
  const inspectId = useApp((s) => s.inspectId);
  const card = useCard(inspectId);
  const { position, yaw } = useFacingPlacement(0.9);
  if (!card) return null;

  const close = () => useApp.getState().closeOverlay();
  // Rough height: title, about 6 words per line of body, then rows.
  const bodyLines = Math.ceil(card.body.length / 52);
  const rows = card.readouts ?? card.inventory?.map(([k, v]) => [k, v] as [string, string]) ?? [];
  const bodyTop = 0.13;
  const rowsTop = bodyTop + bodyLines * 0.034 + 0.03;
  const footTop = rowsTop + rows.length * 0.05 + (rows.length ? 0.02 : 0);
  const H = footTop + 0.1;

  return (
    <Card w={W} h={H} position={position} rotation={[0, yaw, 0]} accent={card.locked ? C.line : C.amber}>
      <Overline x={PAD} y={PAD}>{card.overline}</Overline>
      <Label x={PAD} y={PAD + 0.032} size={0.046} font="cond">{card.title}</Label>
      <Label x={PAD} y={bodyTop} size={0.026} color={C.text1} maxWidth={W - PAD * 2}>{card.body}</Label>
      {rows.map(([k, v, tone], i) => (
        <group key={k}>
          <Rect x={PAD} y={rowsTop + i * 0.05} w={W - PAD * 2} h={0.042} color={C.bg2} />
          <Overline x={PAD + 0.016} y={rowsTop + i * 0.05 + 0.012}>{k}</Overline>
          <Label
            x={W - PAD - 0.016}
            y={rowsTop + i * 0.05 + 0.008}
            size={0.024}
            font="mono"
            anchorX="right"
            maxWidth={W * 0.6}
            color={tone ? TONE_COLOR[tone] : C.text0}
          >
            {v}
          </Label>
        </group>
      ))}
      <Button label="Close" x={W - PAD - 0.18} y={footTop} w={0.18} h={0.06} onPress={close} />
    </Card>
  );
}
