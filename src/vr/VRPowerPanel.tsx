import { useApp } from '../state/appStore';
import { Button, C, Card, Label, Overline, useFacingPlacement } from './ui';

/** Placeholder until the VR power panel is built. */
export function VRPowerPanel() {
  const { position, yaw } = useFacingPlacement(1.0);
  return (
    <Card w={0.7} h={0.3} position={position} rotation={[0, yaw, 0]} accent={C.amber}>
      <Overline x={0.04} y={0.04}>Power panel</Overline>
      <Label x={0.04} y={0.08} size={0.03} maxWidth={0.62}>The VR power panel is being built.</Label>
      <Button label="Close" x={0.48} y={0.2} w={0.18} onPress={() => useApp.getState().closeOverlay()} />
    </Card>
  );
}
