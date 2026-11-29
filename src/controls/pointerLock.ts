import { useApp } from '../state/appStore';

/**
 * Pointer lock must be requested from a user gesture (click or key press).
 * Browsers also refuse a re-lock for about a second after the user presses
 * Esc, so every request is allowed to fail quietly; the HUD then shows a
 * "click to resume" prompt instead.
 */
/** In click-to-move mode the cursor stays free, so this does nothing. */
export function requestPointerLock(): void {
  if (useApp.getState().navMode === 'click') return;
  const canvas = document.querySelector<HTMLCanvasElement>('.station-canvas canvas');
  if (!canvas || document.pointerLockElement === canvas) return;
  try {
    // Raw input bypasses the OS mouse acceleration curve, so the same hand
    // movement always turns the view by the same amount. Browsers without
    // it reject the option; fall back to a normal lock.
    const result = canvas.requestPointerLock({ unadjustedMovement: true }) as unknown;
    if (result instanceof Promise) {
      result.catch(() => {
        const retry = canvas.requestPointerLock() as unknown;
        if (retry instanceof Promise) retry.catch(() => undefined);
      });
    }
  } catch {
    // ignored: see comment above
  }
}

export function exitPointerLock(): void {
  if (document.pointerLockElement) document.exitPointerLock();
}
