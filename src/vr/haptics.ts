import { getXRStore } from './xrStore';

/**
 * A short buzz in one controller, so a press is felt as well as seen.
 * Does nothing on controllers (or browsers) without vibration.
 */
export function buzz(hand: XRHandedness = 'right', strength = 0.35, ms = 25) {
  const session = getXRStore().getState().session;
  if (!session) return;
  for (const source of session.inputSources) {
    if (source.handedness !== hand) continue;
    const actuator = (source.gamepad as (Gamepad & { hapticActuators?: { pulse?: (v: number, d: number) => Promise<boolean> }[] }) | undefined)
      ?.hapticActuators?.[0];
    actuator?.pulse?.(strength, ms)?.catch(() => {});
  }
}
