/**
 * Pointer lock must be requested from a user gesture (click or key press).
 * Browsers also refuse a re-lock for about a second after the user presses
 * Esc, so every request is allowed to fail quietly; the HUD then shows a
 * "click to resume" prompt instead.
 */
export function requestPointerLock(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('.station-canvas canvas');
  if (!canvas || document.pointerLockElement === canvas) return;
  try {
    const result = canvas.requestPointerLock() as unknown;
    if (result instanceof Promise) result.catch(() => undefined);
  } catch {
    // ignored: see comment above
  }
}

export function exitPointerLock(): void {
  if (document.pointerLockElement) document.exitPointerLock();
}
