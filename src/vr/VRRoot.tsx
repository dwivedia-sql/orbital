import { Billboard } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { IfInSessionMode, XR, XROrigin, useXR, useXRStore } from '@react-three/xr';
import { Suspense, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { playerPose } from '../controls/playerPose';
import { exitPointerLock } from '../controls/pointerLock';
import { SPAWNS } from '../scene/layout';
import { xrPointerHit } from '../scene/interaction/Interactable';
import { useApp } from '../state/appStore';
import { useMission } from '../state/missionStore';
import { currentTour } from '../ui/walkthrough/tours';
import { buzz } from './haptics';
import { headInRoom, placeHead, SNAP_DEGREES, turnAround, walk, type LocalHead, type Rig } from './locomotion';
import { C, Label } from './ui';
import { VRInspectCard } from './VRInspectCard';
import { VRMenu } from './VRMenu';
import { VRPowerPanel } from './VRPowerPanel';
import { VRResults } from './VRResults';
import { RoomTourCard, TourTargetProvider } from './VRTour';
import { VRWrist } from './VRWrist';
import { getXRStore } from './xrStore';

const headQuat = new THREE.Quaternion();
/** Development only: where the right controller's ray starts, relative to the rig. */
const devRayStart = new THREE.Vector3();
const headEuler = new THREE.Euler(0, 0, 0, 'YXZ');

/**
 * Reads the headset pose for this frame, relative to the rig (the XR
 * origin). Asking WebXR directly is unambiguous; three.js's camera object
 * only gets the pose after rendering, and is re-parented when a session
 * starts.
 */
function readLocalHead(frame: XRFrame | undefined, space: XRReferenceSpace | undefined): LocalHead | null {
  const viewer = frame && space ? frame.getViewerPose(space) : undefined;
  if (!viewer) return null;
  const { position: p, orientation: q } = viewer.transform;
  headEuler.setFromQuaternion(headQuat.set(q.x, q.y, q.z, q.w));
  return { x: p.x, y: p.y, z: p.z, yaw: headEuler.y };
}

function controller(store: ReturnType<typeof useXRStore>, hand: 'left' | 'right') {
  const state = store.getState().inputSourceStates.find((s) => s.type === 'controller' && s.inputSource.handedness === hand);
  return state?.type === 'controller' ? state : undefined;
}

function thumbstick(store: ReturnType<typeof useXRStore>, hand: 'left' | 'right') {
  const stick = controller(store, hand)?.gamepad['xr-standard-thumbstick'];
  return { x: stick?.xAxis ?? 0, y: stick?.yAxis ?? 0 };
}

const isPressed = (store: ReturnType<typeof useXRStore>, hand: 'left' | 'right', button: string) =>
  controller(store, hand)?.gamepad[button]?.state === 'pressed';

/**
 * The face buttons, the VR versions of the desktop's keys:
 * A moves the walkthrough on (Enter), B asks for a hint (H) and Y opens or
 * closes the menu (Esc). Each acts once per press.
 */
const BUTTONS: { hand: 'left' | 'right'; ids: string[]; act: () => void }[] = [
  {
    hand: 'right',
    ids: ['a-button'],
    act: () => {
      const m = useMission.getState();
      const step = m.walkthroughStep;
      if (step === null || !currentTour()[step]?.next || useApp.getState().overlay === 'pause') return;
      m.setWalkthroughStep(step + 1);
      buzz();
    },
  },
  {
    hand: 'right',
    ids: ['b-button'],
    act: () => {
      if (useMission.getState().phase !== 'active') return;
      useMission.getState().requestHint();
      buzz();
    },
  },
  {
    hand: 'left',
    ids: ['y-button', 'menu'],
    act: () => {
      if (useMission.getState().phase !== 'active') return;
      const app = useApp.getState();
      if (app.overlay === 'pause') app.closeOverlay();
      else app.openOverlay('pause');
      buzz('left');
    },
  },
];

/**
 * Everything that only exists while the headset is on: the rig that
 * carries the player, thumbstick walking and snap turning, and the 3D
 * versions of the cards and panel that are web pages on the desktop.
 */
function VRSession() {
  const origin = useRef<THREE.Group>(null);
  const store = useXRStore();
  // The rig starts where the desktop player stood, so the view carries over.
  const rig = useRef<Rig>({ x: playerPose.x, z: playerPose.z, yaw: playerPose.yaw });
  const local = useRef<LocalHead>({ x: 0, y: 1.6, z: 0, yaw: 0 });
  const canTurn = useRef(true);
  const held = useRef(new Set<string>());
  const overlay = useApp((s) => s.overlay);
  const complete = useMission((s) => s.phase === 'complete');
  const touring = useMission((s) => s.walkthroughStep !== null);

  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    origin.current!.position.set(rig.current.x, 0, rig.current.z);
    origin.current!.rotation.y = rig.current.yaw;
    // Development builds expose the rig and scene so end-to-end tests can aim at things.
    if (import.meta.env.DEV) Object.assign(window, { __orbitalVR: { origin: origin.current, rig, scene, THREE, rayStart: devRayStart, store } });
  }, [scene, store]);

  useEffect(() => {
    const app = useApp.getState();
    exitPointerLock();
    app.setFocus(null);
    // Menus that only exist on the desktop make no sense in the headset.
    if (app.overlay === 'pause') app.closeOverlay();
    // "Back to start position" works in VR too.
    return useApp.subscribe((s, prev) => {
      if (s.spawn.token === prev.spawn.token) return;
      playerPose.spawnToken = s.spawn.token;
      const h = headInRoom(rig.current, local.current);
      rig.current = placeHead(rig.current, h, h.yaw, SPAWNS[s.spawn.at]);
    });
  }, []);

  useFrame((_, rawDt, frame?: XRFrame) => {
    const o = origin.current;
    const space = store.getState().originReferenceSpace;
    const seen = readLocalHead(frame, space);
    if (!o || !seen) return;
    if (import.meta.env.DEV && frame && space) {
      const right = [...frame.session.inputSources].find((s) => s.handedness === 'right');
      const ray = right && frame.getPose(right.targetRaySpace, space);
      if (ray) devRayStart.set(ray.transform.position.x, ray.transform.position.y, ray.transform.position.z);
    }
    local.current = seen;
    for (const b of BUTTONS) {
      const key = `${b.hand}:${b.ids[0]}`;
      const down = b.ids.some((id) => isPressed(store, b.hand, id));
      if (down && !held.current.has(key)) b.act();
      if (down) held.current.add(key);
      else held.current.delete(key);
    }
    // Clamp long frames (a hitch, or the headset waking up) so one step never jumps far.
    const dt = Math.min(rawDt, 0.1);
    const h = headInRoom(rig.current, seen);
    // While a card or the panel is open, the sticks stay still so a nudge
    // while reading does not walk the player away from it.
    if (useApp.getState().overlay === null && useMission.getState().phase === 'active') {
      const move = thumbstick(store, 'left');
      rig.current = walk(rig.current, h, h.yaw, move.x, move.y, dt);
      const turn = thumbstick(store, 'right');
      if (Math.abs(turn.x) < 0.4) canTurn.current = true;
      else if (canTurn.current) {
        canTurn.current = false;
        rig.current = turnAround(rig.current, h, (turn.x > 0 ? -1 : 1) * THREE.MathUtils.degToRad(SNAP_DEGREES));
      }
    }
    o.position.set(rig.current.x, 0, rig.current.z);
    o.rotation.y = rig.current.yaw;
    // Keep the shared pose current, so leaving VR resumes on the desktop right here.
    const after = headInRoom(rig.current, seen);
    playerPose.x = after.x;
    playerPose.z = after.z;
    playerPose.yaw = after.yaw;
    playerPose.pitch = -0.04;
  });

  return (
    <>
      {/* Text loads its font the first time it appears. Its own boundary keeps
          that from blanking the whole station for a moment. */}
      <TourTargetProvider>
        <XROrigin ref={origin}>
          <Suspense fallback={null}>{!complete && <VRWrist />}</Suspense>
        </XROrigin>
        <Suspense fallback={null}>
          {complete ? (
            <VRResults />
          ) : (
            <>
              {overlay === null && <FocusLabel />}
              {overlay === null && touring && <RoomTourCard />}
              {overlay === 'inspect' && <VRInspectCard />}
              {overlay === 'panel' && <VRPowerPanel />}
              {overlay === 'pause' && <VRMenu />}
            </>
          )}
        </Suspense>
      </TourTargetProvider>
    </>
  );
}

/** Names what the controller ray is touching, floating just in front of it. */
function FocusLabel() {
  const focus = useApp((s) => s.focus);
  const group = useRef<THREE.Group>(null);
  const camera = useThree((s) => s.camera);
  const toward = useRef(new THREE.Vector3());
  useFrame(() => {
    if (!group.current) return;
    // Pull the label 15 cm toward the eye so it never sinks into the object.
    camera.getWorldPosition(toward.current);
    toward.current.sub(xrPointerHit).setLength(0.15);
    group.current.position.copy(xrPointerHit).add(toward.current).add({ x: 0, y: 0.08, z: 0 } as THREE.Vector3);
  });
  if (!focus) return null;
  return (
    <group ref={group}>
      <Billboard>
        <Label size={0.045} anchorX="center" anchorY="bottom" outlineWidth={0.004} outlineColor="#000">{focus.label}</Label>
        <Label y={0.012} size={0.03} color={C.amber} anchorX="center" anchorY="top" outlineWidth={0.003} outlineColor="#000">{`Trigger: ${focus.verb}`}</Label>
      </Billboard>
    </group>
  );
}

/** Renders its children only while no VR session is running. */
function OutsideVR({ children }: { children: ReactNode }) {
  const inSession = useXR((s) => s.session != null);
  return inSession ? null : <>{children}</>;
}

/**
 * Optional VR mode. Wraps the station in a WebXR session manager; outside a
 * session the desktop controls and post-processing run exactly as before,
 * and inside one they are switched off (post-processing cannot render to a
 * headset, and the head, not the mouse, now aims the view).
 */
export default function VRRoot({ children, desktop }: { children: ReactNode; desktop: ReactNode }) {
  const store = getXRStore();
  return (
    <XR store={store}>
      {children}
      <OutsideVR>{desktop}</OutsideVR>
      <IfInSessionMode allow="immersive-vr">
        <VRSession />
      </IfInSessionMode>
    </XR>
  );
}
