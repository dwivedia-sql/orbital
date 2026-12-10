import { resolveCollisions } from '../scene/layout';

/**
 * Thumbstick movement for VR, as plain math so it can be unit tested.
 *
 * In WebXR the headset moves inside a "rig" (the XR origin) that the app
 * places in the room. Walking with the stick moves the rig; turning rotates
 * it. Collisions are checked against the head, because that is where the
 * player actually is: someone who has stepped a metre to the side in their
 * real room is a metre away from the rig's centre.
 */

export const WALK_SPEED = 1.8;
export const SNAP_DEGREES = 30;
export const DEAD_ZONE = 0.15;

export interface Point2 {
  x: number;
  z: number;
}

export interface Rig extends Point2 {
  /** Radians; 0 faces −Z, matching the desktop controls. */
  yaw: number;
}

/**
 * Where the rig moves to when the stick is pushed. Forward is the way the
 * head faces, so players walk where they look, and the head slides along
 * walls and furniture instead of passing through them.
 */
export function walk(rig: Rig, head: Point2, headYaw: number, stickX: number, stickY: number, dt: number): Rig {
  if (Math.hypot(stickX, stickY) < DEAD_ZONE) return rig;
  // Pushing the stick away from you reads as a negative y.
  const forward = -stickY;
  const strafe = stickX;
  const sin = Math.sin(headYaw);
  const cos = Math.cos(headYaw);
  const vx = (-sin * forward + cos * strafe) * WALK_SPEED;
  const vz = (-cos * forward - sin * strafe) * WALK_SPEED;
  const [hx, hz] = resolveCollisions(head.x + vx * dt, head.z + vz * dt);
  return { x: rig.x + (hx - head.x), z: rig.z + (hz - head.z), yaw: rig.yaw };
}

/**
 * Turns the rig by `angle` around the player's head rather than the rig's
 * centre, so the view pivots in place instead of swinging the player
 * sideways. Snap turns (fixed jumps) are used because smooth turning is the
 * most common cause of VR motion sickness.
 */
export function turnAround(rig: Rig, head: Point2, angle: number): Rig {
  const dx = rig.x - head.x;
  const dz = rig.z - head.z;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: head.x + dx * c + dz * s, z: head.z - dx * s + dz * c, yaw: rig.yaw + angle };
}

/** The head's pose inside the rig, as WebXR reports it each frame. */
export interface LocalHead {
  x: number;
  y: number;
  z: number;
  /** Radians, relative to the rig. */
  yaw: number;
}

/** Where a head at `local` inside the rig is in the room, and which way it faces. */
export function headInRoom(rig: Rig, local: LocalHead): Rig {
  const c = Math.cos(rig.yaw);
  const s = Math.sin(rig.yaw);
  return { x: rig.x + local.x * c + local.z * s, z: rig.z - local.x * s + local.z * c, yaw: rig.yaw + local.yaw };
}

/** Moves and turns the rig so the head ends up at `to`, facing `to.yaw`. */
export function placeHead(rig: Rig, head: Point2, headYaw: number, to: Rig): Rig {
  const turned = turnAround(rig, head, to.yaw - headYaw);
  return { x: turned.x + (to.x - head.x), z: turned.z + (to.z - head.z), yaw: turned.yaw };
}
