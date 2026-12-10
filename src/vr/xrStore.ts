import { createXRStore, type XRStore } from '@react-three/xr';
import { useApp } from '../state/appStore';
import { installEmulatorIfNeeded } from './emulator';

let store: XRStore | null = null;

/**
 * The WebXR session manager, created the first time VR mode is switched on.
 *
 * With a real headset (or a browser that can drive one) the session runs on
 * the headset. Without one, the emulator in ./emulator.ts stands in for it,
 * so the same build serves both.
 */
export function getXRStore(): XRStore {
  if (store) return store;
  store = createXRStore({
    // The library's own emulator skips Chrome, which reports a WebXR runtime
    // even with no headset; ./emulator.ts handles that case instead.
    emulate: false,
    // Never pop the browser's own "enter VR" prompt; the HUD button does that.
    offerSession: false,
    // The left thumbstick walks, so the teleport arc stays off. A trigger
    // pull normally counts as a click only if released within 0.3 s; slow,
    // deliberate presses are common for new VR users, so allow 1.5 s.
    controller: { teleportPointer: false, rayPointer: { clickThresholdMs: 1500 } },
    hand: { teleportPointer: false, rayPointer: { clickThresholdMs: 1500 } },
    frameRate: 'high',
    // Controller and hand models ship with the app (public/xr-profiles), so
    // VR works offline and never contacts a third-party server. Controllers
    // without their own model there get the Quest 3 Touch Plus model.
    baseAssetPath: new URL(`${import.meta.env.BASE_URL}xr-profiles/`, window.location.href).href,
    defaultControllerProfileId: 'meta-quest-touch-plus',
  });
  store.subscribe((s, prev) => {
    if ((s.session != null) !== (prev.session != null)) useApp.getState().setXrActive(s.session != null);
  });
  const app = useApp.getState();
  // WebXR, real or emulated, only runs on https pages and localhost.
  if (!window.isSecureContext) app.setXrAvailability('unsupported');
  else {
    void installEmulatorIfNeeded().then(async (emulated) => {
      const supported = (await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false)) ?? false;
      app.setXrAvailability(supported ? (emulated ? 'emulator' : 'headset') : 'unsupported');
    });
  }
  return store;
}

/** Starts an immersive VR session on the headset or the emulator. */
export function enterVR(): void {
  void getXRStore().enterVR().catch((e) => console.error('Could not start VR', e));
}

/** Ends the VR session and returns to the desktop view. */
export function exitVR(): void {
  void getXRStore().getState().session?.end();
}
