import { SPAWNS } from '../scene/layout';

/**
 * Where the player is standing and facing, shared by every way of moving:
 * desktop controls write it each frame, and VR reads it when a session
 * starts and writes it back while you walk around in the headset. That is
 * how leaving VR puts you back on the desktop exactly where you were.
 */
export const playerPose = {
  x: SPAWNS.start.x,
  z: SPAWNS.start.z,
  /** Radians; 0 faces −Z (the window). */
  yaw: SPAWNS.start.yaw,
  pitch: -0.04,
  /**
   * The last respawn request already applied. A control scheme that mounts
   * later (after VR, or after a graphics change rebuilds the 3D view) only
   * moves the player when a newer request arrives.
   */
  spawnToken: -1,
};
