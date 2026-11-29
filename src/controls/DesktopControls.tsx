import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useApp } from '../state/appStore';
import { EYE_HEIGHT, resolveCollisions, SPAWNS } from '../scene/layout';
import { exitPointerLock } from './pointerLock';

const WALK_SPEED = 2.4;
const SPRINT_SPEED = 4.0;
const MOUSE_SENSITIVITY = 0.0021;
const MAX_PITCH = Math.PI / 2 - 0.08;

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
  const pose = useRef({ x: SPAWNS.start.x, z: SPAWNS.start.z, yaw: SPAWNS.start.yaw, pitch: -0.04 });
  const velocity = useRef(new THREE.Vector2());
  const bob = useRef(0);
  const spawn = useApp((s) => s.spawn);

  useEffect(() => {
    const p = SPAWNS[spawn.at];
    pose.current = { x: p.x, z: p.z, yaw: p.yaw, pitch: -0.04 };
    velocity.current.set(0, 0);
  }, [spawn]);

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
      if (document.pointerLockElement !== canvas) return;
      pose.current.yaw -= e.movementX * MOUSE_SENSITIVITY;
      pose.current.pitch = THREE.MathUtils.clamp(pose.current.pitch - e.movementY * MOUSE_SENSITIVITY, -MAX_PITCH, MAX_PITCH);
    };
    const onKeyDown = (e: KeyboardEvent) => keys.current.add(e.code);
    const onKeyUp = (e: KeyboardEvent) => keys.current.delete(e.code);
    const onBlur = () => keys.current.clear();
    const onLockChange = () => {
      const locked = document.pointerLockElement === canvas;
      const app = useApp.getState();
      app.setPointerLocked(locked);
      // Esc released the mouse with nothing else open: show the pause menu.
      if (!locked && app.overlay === null && app.screen === 'station') app.openOverlay('pause');
      if (!locked) keys.current.clear();
    };

    document.addEventListener('mousemove', onMove);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('pointerlockchange', onLockChange);
    return () => {
      document.removeEventListener('mousemove', onMove);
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
    const active = useApp.getState().pointerLocked && useApp.getState().overlay === null;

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
    const target = new THREE.Vector2(fx * speed, fz * speed);
    velocity.current.lerp(target, 1 - Math.exp(-dt * 9));

    const [nx, nz] = resolveCollisions(p.x + velocity.current.x * dt, p.z + velocity.current.y * dt);
    p.x = nx;
    p.z = nz;

    const moving = velocity.current.length();
    bob.current += moving * dt * 2.2;
    const bobY = Math.sin(bob.current * Math.PI) * 0.018 * Math.min(1, moving / WALK_SPEED);

    camera.position.set(p.x, EYE_HEIGHT + bobY, p.z);
    camera.quaternion.setFromEuler(new THREE.Euler(p.pitch, p.yaw, 0, 'YXZ'));
  });

  return null;
}
