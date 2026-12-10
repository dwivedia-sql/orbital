import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useApp } from '../state/appStore';
import { EYE_HEIGHT, resolveCollisions, SPAWNS, VIEWPOINTS, type Viewpoint } from '../scene/layout';
import { interactById } from '../scene/interaction/Interactable';
import { findPath, type Point } from './pathfinding';
import { motionReduced } from '../scene/a11y';
import { exitPointerLock } from './pointerLock';
import { playerPose } from './playerPose';

const WALK_SPEED = 2.4;
const SPRINT_SPEED = 4.0;
const MOUSE_SENSITIVITY = 0.0021;
const MAX_PITCH = Math.PI / 2 - 0.08;
/** How quickly the view catches up to the mouse. Higher is snappier; ~25 feels smooth without lag. */
const LOOK_SMOOTHING = 25;
/**
 * Chrome on macOS occasionally reports a single bogus mouse delta of
 * hundreds of pixels while pointer-locked, which reads as a jerk in the
 * view. Real hand movement never produces that in one event.
 */
const MAX_MOUSE_DELTA = 250;
/** Click-to-move walks slightly faster than WASD so trips feel snappy. */
const TRAVEL_SPEED = 2.8;
/** Drag-to-look in click mode is gentler than pointer-locked mouse look. */
const DRAG_SENSITIVITY = 0.0042;

/** Shortest signed angle from a to b, in radians. */
const angleTo = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

interface Trip {
  id: string;
  path: Point[];
  index: number;
  view: Viewpoint;
}

/**
 * First-person desktop input: pointer-locked mouse look plus WASD movement
 * with eased acceleration and wall sliding. This is the only module that
 * reads the keyboard and mouse for locomotion, so a WebXR session can
 * replace it without touching the scene or the simulation.
 */
export function DesktopControls() {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const keys = useRef(new Set<string>());
  // `aim` is where the mouse points; `pose` is where the camera looks, easing toward it.
  // Both start from the shared pose, so returning from VR (or rebuilding the
  // view for a graphics change) carries on from where the player stood.
  const aim = useRef({ yaw: playerPose.yaw, pitch: playerPose.pitch });
  const pose = useRef(playerPose);
  const velocity = useRef(new THREE.Vector2());
  // Reused every frame so the render loop allocates nothing (no garbage-collection hitches).
  const targetVelocity = useRef(new THREE.Vector2());
  const euler = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));
  const trip = useRef<Trip | null>(null);
  const dragging = useRef(false);
  const travel = useApp((s) => s.travel);
  const bob = useRef(0);
  const spawn = useApp((s) => s.spawn);

  useEffect(() => {
    if (spawn.token === playerPose.spawnToken) return;
    playerPose.spawnToken = spawn.token;
    const p = SPAWNS[spawn.at];
    Object.assign(playerPose, { x: p.x, z: p.z, yaw: p.yaw, pitch: -0.04 });
    aim.current = { yaw: p.yaw, pitch: -0.04 };
    velocity.current.set(0, 0);
    trip.current = null;
  }, [spawn]);

  // Click to move: plan a route to the object's viewpoint with A*.
  useEffect(() => {
    if (!travel.to) return;
    const view = VIEWPOINTS[travel.to];
    if (!view) {
      interactById(travel.to);
      return;
    }
    const { x, z } = pose.current;
    trip.current = { id: travel.to, path: findPath([x, z], [view.x, view.z]), index: 0, view };
  }, [travel]);

  // Any overlay (panel, inspect card, menu) needs a free cursor. Releasing the
  // lock here means no caller has to remember to do it.
  useEffect(
    () =>
      useApp.subscribe((state, prev) => {
        if (state.overlay !== null && prev.overlay === null) exitPointerLock();
      }),
    [],
  );

  useEffect(() => {
    const canvas = gl.domElement;
    const onMove = (e: MouseEvent) => {
      if (Math.abs(e.movementX) > MAX_MOUSE_DELTA || Math.abs(e.movementY) > MAX_MOUSE_DELTA) return;
      if (document.pointerLockElement === canvas) {
        const k = MOUSE_SENSITIVITY * useApp.getState().a11y.lookSpeed;
        aim.current.yaw -= e.movementX * k;
        aim.current.pitch = THREE.MathUtils.clamp(aim.current.pitch - e.movementY * k, -MAX_PITCH, MAX_PITCH);
      } else if (dragging.current) {
        // "Grab the world" dragging, like a street-view map: the scene follows the cursor.
        const k = DRAG_SENSITIVITY * useApp.getState().a11y.lookSpeed;
        aim.current.yaw += e.movementX * k;
        aim.current.pitch = THREE.MathUtils.clamp(aim.current.pitch + e.movementY * k, -MAX_PITCH, MAX_PITCH);
      }
    };
    const onDown = (e: MouseEvent) => {
      const app = useApp.getState();
      dragging.current = e.button === 0 && e.target === canvas && app.navMode === 'click' && app.overlay === null;
    };
    const onUp = () => {
      dragging.current = false;
    };
    const onKeyDown = (e: KeyboardEvent) => keys.current.add(e.code);
    // Capture phase, so this sees the state before any overlay's own Esc handler closes it.
    const onEscape = (e: KeyboardEvent) => {
      const app = useApp.getState();
      if (e.key === 'Escape' && app.navMode === 'click' && app.overlay === null && app.screen === 'station') {
        app.openOverlay('pause');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => keys.current.delete(e.code);
    const onBlur = () => keys.current.clear();
    const onLockChange = () => {
      const locked = document.pointerLockElement === canvas;
      const app = useApp.getState();
      // A lock request can resolve late (after a retry). If a menu opened in the
      // meantime, the cursor must stay free or the menu cannot be clicked.
      if (locked && (app.overlay !== null || app.navMode === 'click')) {
        exitPointerLock();
        return;
      }
      app.setPointerLocked(locked);
      // Esc released the mouse with nothing else open: show the pause menu.
      if (!locked && app.overlay === null && app.screen === 'station') app.openOverlay('pause');
      if (!locked) keys.current.clear();
    };

    document.addEventListener('mousemove', onMove);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('keydown', onEscape, true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('pointerlockchange', onLockChange);
    return () => {
      document.removeEventListener('mousemove', onMove);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('keydown', onEscape, true);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('pointerlockchange', onLockChange);
      exitPointerLock();
    };
  }, [gl]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const p = pose.current;
    const app = useApp.getState();
    const active = (app.pointerLocked || app.navMode === 'click') && app.overlay === null;

    // Ease the view toward the mouse. Frame-rate independent: the same
    // feel at 60 or 120 fps.
    const ease = 1 - Math.exp(-dt * LOOK_SMOOTHING);
    p.yaw += (aim.current.yaw - p.yaw) * ease;
    p.pitch += (aim.current.pitch - p.pitch) * ease;

    const k = keys.current;
    const forward = active ? Number(k.has('KeyW') || k.has('ArrowUp')) - Number(k.has('KeyS') || k.has('ArrowDown')) : 0;
    const strafe = active ? Number(k.has('KeyD') || k.has('ArrowRight')) - Number(k.has('KeyA') || k.has('ArrowLeft')) : 0;
    const speed = k.has('ShiftLeft') || k.has('ShiftRight') ? SPRINT_SPEED : WALK_SPEED;

    // Desired velocity in world space; yaw 0 faces −Z.
    const len = Math.hypot(forward, strafe) || 1;
    const sin = Math.sin(p.yaw);
    const cos = Math.cos(p.yaw);
    const fx = (-sin * forward + cos * strafe) / len;
    const fz = (-cos * forward - sin * strafe) / len;
    targetVelocity.current.set(fx * speed, fz * speed);

    // Any movement key takes back control from click-to-move.
    if (trip.current && (forward !== 0 || strafe !== 0)) trip.current = null;
    if (trip.current && active) {
      const t = trip.current;
      const [wx, wz] = t.path[t.index]!;
      const dx = wx - p.x;
      const dz = wz - p.z;
      const dist = Math.hypot(dx, dz);
      const last = t.index === t.path.length - 1;
      if (dist < (last ? 0.04 : 0.25)) {
        if (!last) t.index++;
      } else {
        // Ease in near the final stop instead of braking hard.
        const v = TRAVEL_SPEED * (last ? Math.min(1, dist / 0.7) + 0.08 : 1);
        targetVelocity.current.set((dx / dist) * v, (dz / dist) * v);
      }
      // Face the direction of travel, then turn toward the object on the final approach.
      const remaining = last ? dist : Infinity;
      const facing = remaining < 1.2 || dist < 0.04 ? t.view.yaw : Math.atan2(-dx, -dz);
      const turn = Math.min(1, dt * 5);
      aim.current.yaw += angleTo(aim.current.yaw, facing) * turn;
      aim.current.pitch += ((remaining < 1.2 ? t.view.pitch : -0.04) - aim.current.pitch) * turn;
      if (last && dist < 0.04) {
        targetVelocity.current.set(0, 0);
        if (Math.abs(angleTo(p.yaw, t.view.yaw)) < 0.04) {
          trip.current = null;
          velocity.current.set(0, 0);
          interactById(t.id);
        }
      }
    }
    velocity.current.lerp(targetVelocity.current, 1 - Math.exp(-dt * 9));

    const [nx, nz] = resolveCollisions(p.x + velocity.current.x * dt, p.z + velocity.current.y * dt);
    p.x = nx;
    p.z = nz;

    const moving = velocity.current.length();
    bob.current += moving * dt * 2.2;
    const bobY = motionReduced() ? 0 : Math.sin(bob.current * Math.PI) * 0.018 * Math.min(1, moving / WALK_SPEED);

    camera.position.set(p.x, EYE_HEIGHT + bobY, p.z);
    euler.current.set(p.pitch, p.yaw, 0);
    camera.quaternion.setFromEuler(euler.current);
  });

  return null;
}
