/**
 * The VR headset emulator, for computers with no headset.
 *
 * IWER (Meta's Immersive Web Emulation Runtime) stands in for the browser's
 * WebXR support: it pretends to be a Meta Quest 3 with two controllers, and
 * its DevUI adds on-screen controls for moving the headset, aiming the
 * controllers and pressing their buttons. Our code cannot tell the
 * difference, so everything tested here runs the same on a real headset.
 *
 * Chrome reports a WebXR runtime even with no headset plugged in, so the
 * emulator is forced over it, but only after asking that runtime whether it
 * can actually run immersive VR. A real headset is never overridden.
 */

let installed: Promise<boolean> | null = null;

/** Installs the emulator unless a real headset is available. Resolves true if it did. */
export function installEmulatorIfNeeded(): Promise<boolean> {
  installed ??= (async () => {
    const real = (await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false)) ?? false;
    if (real) return false;
    const [{ XRDevice, metaQuest3 }, { DevUI }] = await Promise.all([import('iwer'), import('@iwer/devui')]);
    // One eye's view fills the laptop screen; a side-by-side stereo pair would be half as wide.
    const device = new XRDevice(metaQuest3, { stereoEnabled: false });
    device.ipd = 0;
    device.primaryInputMode = 'controller';
    // Start the hands low, as if resting, so the wrist screen sits at the
    // bottom of the view instead of in front of the panel.
    device.controllers.left?.position.set(-0.22, 1.37, -0.42);
    device.controllers.right?.position.set(0.22, 1.32, -0.38);
    device.installRuntime({ forceInstall: true });
    let devUI: InstanceType<typeof DevUI> | null = null;
    device.installDevUI(
      class extends DevUI {
        constructor(d: ConstructorParameters<typeof DevUI>[0]) {
          super(d);
          devUI = this;
        }
      },
    );
    // Development builds expose the virtual headset and its on-screen
    // controls, so end-to-end tests can press buttons and turn the controller
    // gizmos exactly as a person using the emulator would.
    if (import.meta.env.DEV) Object.assign(window, { __orbitalXR: device, __orbitalXRDevUI: devUI });
    return true;
  })().catch((e) => {
    console.error('Could not start the VR emulator', e);
    return false;
  });
  return installed;
}
